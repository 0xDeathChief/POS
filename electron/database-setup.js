const { app, safeStorage } = require("electron");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const DATABASE_NAME = "hvac";
const EXPECTED_TABLES = 30;

function generatePassword() {
  return crypto.randomBytes(32).toString("hex");
}

function escapeSql(value) {
  return "'" + value.replace(/\\/g, "\\\\").replace(/'/g, "''") + "'";
}

function getMySQLDriver() {
  const mysqlPath = app.isPackaged
    ? path.join(
        process.resourcesPath,
        "standalone",
        "node_modules",
        "mysql2",
        "promise.js",
      )
    : path.join(app.getAppPath(), "node_modules", "mysql2", "promise.js");

  if (!fs.existsSync(mysqlPath)) {
    throw new Error(`MySQL driver not found: ${mysqlPath}`);
  }

  return require(mysqlPath);
}

function getConfigurationDirectory() {
  const directory = path.join(app.getPath("appData"), "AirDesk POS");
  fs.mkdirSync(directory, { recursive: true });
  return directory;
}

function getRootPasswordFile() {
  return path.join(getConfigurationDirectory(), "mysql-admin.encrypted");
}

function getTemporaryRootPassword(logPath) {
  if (!fs.existsSync(logPath)) {
    throw new Error("MySQL initialization log was not found.");
  }

  const log = fs.readFileSync(logPath, "utf8");

  const match = log.match(
    /A temporary password is generated for root@localhost:\s*(\S+)/i,
  );

  if (!match) {
    throw new Error("Could not find the temporary MySQL root password.");
  }

  return match[1];
}

function saveEncryptedRootPassword(password) {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error(
      "Windows secure credential storage is unavailable. Database setup cannot continue safely.",
    );
  }

  const encrypted = safeStorage.encryptString(password);
  const passwordFile = getRootPasswordFile();

  fs.writeFileSync(passwordFile, encrypted);

  if (process.platform === "win32") {
    const currentUser = execFileSync("whoami.exe", [], {
      encoding: "utf8",
      windowsHide: true,
    }).trim();

    execFileSync(
      "icacls.exe",
      [
        passwordFile,
        "/inheritance:r",
        "/grant:r",
        `${currentUser}:(R,W)`,
        "SYSTEM:(F)",
        "Administrators:(F)",
      ],
      { windowsHide: true },
    );
  }
}

function readEncryptedRootPassword() {
  const file = getRootPasswordFile();

  if (!fs.existsSync(file)) {
    return null;
  }

  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error("Windows secure credential storage is unavailable.");
  }

  return safeStorage.decryptString(fs.readFileSync(file));
}

function removeEncryptedRootPassword() {
  const file = getRootPasswordFile();

  if (fs.existsSync(file)) {
    fs.unlinkSync(file);
  }
}

function saveDatabaseConfiguration(databasePassword) {
  const directory = getConfigurationDirectory();
  const envPath = path.join(directory, ".env");

  const databaseUrl =
    `mysql://airdesk_app:${databasePassword}` + "@127.0.0.1:3306/hvac";

  fs.writeFileSync(envPath, `DATABASE_URL=${databaseUrl}\n`, {
    encoding: "utf8",
    mode: 0o600,
  });

  if (process.platform === "win32") {
    const currentUser = execFileSync("whoami.exe", [], {
      encoding: "utf8",
      windowsHide: true,
    }).trim();

    execFileSync(
      "icacls.exe",
      [
        envPath,
        "/inheritance:r",
        "/grant:r",
        `${currentUser}:(R,W)`,
        "SYSTEM:(F)",
        "Administrators:(F)",
      ],
      { windowsHide: true },
    );
  }

  return envPath;
}

function removeInitializationLog(logPath) {
  if (logPath && fs.existsSync(logPath)) {
    try {
      fs.unlinkSync(logPath);
    } catch (error) {
      console.warn("Could not remove MySQL initialization log:", error.message);
    }
  }
}

// Errors that just mean "MySQL is still starting up".
const RETRYABLE_ERRORS = new Set([
  "ECONNREFUSED",
  "ETIMEDOUT",
  "ECONNRESET",
  "EPIPE",
  "PROTOCOL_CONNECTION_LOST",
]);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// The Windows service reports "Running" before MySQL accepts connections,
// especially on the very first start. Retry for up to 90 seconds.
async function connectAsRoot(mysql, password, waitMs = 90000) {
  const deadline = Date.now() + waitMs;

  for (;;) {
    try {
      return await mysql.createConnection({
        host: "127.0.0.1",
        port: 3306,
        user: "root",
        password,
        multipleStatements: true,
        connectTimeout: 15000,
        // MySQL marks the generated temporary root password as expired.
        // mysql2 does NOT announce expired-password support by default, so the
        // server would reject the login (error 1862) without this flag.
        flags: ["+CAN_HANDLE_EXPIRED_PASSWORDS"],
      });
    } catch (error) {
      if (!RETRYABLE_ERRORS.has(error.code) || Date.now() > deadline) {
        throw error;
      }

      await sleep(2000);
    }
  }
}

async function bootstrapDatabase({
  schemaPath,
  initializationLogPath,
  onProgress = () => {},
}) {
  if (!fs.existsSync(schemaPath)) {
    throw new Error(`Database schema not found: ${schemaPath}`);
  }

  const mysql = getMySQLDriver();

  onProgress(
    "Preparing secure database setup...",
    "Checking saved administrator credentials.",
  );

  let permanentRootPassword = null;
  let connection = null;

  try {
    const savedPassword = readEncryptedRootPassword();

    if (savedPassword) {
      try {
        connection = await connectAsRoot(mysql, savedPassword);
        permanentRootPassword = savedPassword;
      } catch (error) {
        // "Server not ready" is not a wrong password: do not fall through.
        if (RETRYABLE_ERRORS.has(error.code)) {
          throw error;
        }

        connection = null;
      }
    }

    if (!connection) {
      const temporaryRootPassword = getTemporaryRootPassword(
        initializationLogPath,
      );

      onProgress(
        "Securing MySQL administrator account...",
        "Configuring a permanent password.",
      );

      connection = await connectAsRoot(mysql, temporaryRootPassword);

      permanentRootPassword = savedPassword || generatePassword();

      saveEncryptedRootPassword(permanentRootPassword);

      await connection.query(
        `ALTER USER 'root'@'localhost' IDENTIFIED BY ${escapeSql(permanentRootPassword)}`,
      );

      await connection.end();
      connection = null;

      connection = await connectAsRoot(mysql, permanentRootPassword);
    }

    onProgress(
      "Checking AirDesk database...",
      "Protecting any existing database information.",
    );

    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${DATABASE_NAME}\`
       CHARACTER SET utf8mb4
       COLLATE utf8mb4_0900_ai_ci`,
    );

    const [databaseRows] = await connection.query(
      `SELECT COUNT(*) AS total
       FROM information_schema.tables
       WHERE table_schema = ?`,
      [DATABASE_NAME],
    );

    const existingTables = Number(databaseRows[0].total);

    if (existingTables > 0 && existingTables < EXPECTED_TABLES) {
      throw new Error(
        `The ${DATABASE_NAME} database contains ${existingTables} tables. ` +
          "Automatic setup stopped to protect existing data.",
      );
    }

    let createdTables = existingTables;

    if (existingTables === 0) {
      onProgress(
        "Importing AirDesk database schema...",
        "Creating the required database tables.",
      );

      const schema = fs.readFileSync(schemaPath, "utf8");

      // The connection has no default database; make sure the schema's
      // tables are created inside it even if the file has no USE statement.
      await connection.query(`USE \`${DATABASE_NAME}\``);

      await connection.query(schema);

      const [tableRows] = await connection.query(
        `SELECT COUNT(*) AS total
         FROM information_schema.tables
         WHERE table_schema = ?`,
        [DATABASE_NAME],
      );

      createdTables = Number(tableRows[0].total);

      if (createdTables !== EXPECTED_TABLES) {
        throw new Error(
          `Database setup incomplete. Expected ${EXPECTED_TABLES} tables, found ${createdTables}.`,
        );
      }
    }

    if (createdTables !== EXPECTED_TABLES) {
      throw new Error(`Unexpected database table count: ${createdTables}.`);
    }

    onProgress(
      "Configuring AirDesk database account...",
      "Creating the application login.",
    );

    const applicationPassword = generatePassword();

    // MySQL on Windows may see a 127.0.0.1 connection as "localhost",
    // so the account is created for both host names.
    for (const host of ["127.0.0.1", "localhost"]) {
      await connection.query(
        `CREATE USER IF NOT EXISTS 'airdesk_app'@'${host}'
         IDENTIFIED BY ${escapeSql(applicationPassword)}`,
      );

      await connection.query(
        `ALTER USER 'airdesk_app'@'${host}'
         IDENTIFIED BY ${escapeSql(applicationPassword)}`,
      );

      await connection.query(
        `GRANT ALL PRIVILEGES ON \`hvac\`.* TO 'airdesk_app'@'${host}'`,
      );
    }

    onProgress(
      "Saving database configuration...",
      "Securing the AirDesk application connection.",
    );

    const configPath = saveDatabaseConfiguration(applicationPassword);

    removeEncryptedRootPassword();
    removeInitializationLog(initializationLogPath);

    return {
      success: true,
      databaseName: DATABASE_NAME,
      tables: createdTables,
      configPath,
    };
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

module.exports = {
  bootstrapDatabase,
};
