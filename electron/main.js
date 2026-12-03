const { app, BrowserWindow, dialog } = require("electron");
const { spawn, execFileSync } = require("child_process");
const path = require("path");
const fs = require("fs");
const http = require("http");
const net = require("net");

const {
  createSetupWindow,
  updateSetupStatus,
  closeSetupWindow,
} = require("./setup-window");

const { inspectMySQL, installMySQL } = require("./mysql-setup");
const { bootstrapDatabase } = require("./database-setup");

let mainWindow = null;
let nextServer = null;
let serverExit = null;
let serverLogPath = null;

const HOST = "127.0.0.1";
const PREFERRED_PORT = 3000;
let PORT = PREFERRED_PORT;
const MYSQL_SERVICE_NAME = "AirDeskMySQL";
const MYSQL_PORT = 3306;
const EXPECTED_DATABASE = "hvac";
const EXPECTED_TABLES = 30;
const EXPECTED_APP_USER = "airdesk_app";

// Get the application configuration directory.
function getAppDataDirectory() {
  const directory = path.join(app.getPath("appData"), "AirDesk POS");

  fs.mkdirSync(directory, { recursive: true });

  return directory;
}

// Get the database configuration file.
function getDatabaseEnvPath() {
  if (app.isPackaged) {
    return path.join(getAppDataDirectory(), ".env");
  }

  return path.join(app.getAppPath(), ".env");
}

// Check whether a real database configuration exists.
function hasDatabaseConfiguration() {
  const envPath = getDatabaseEnvPath();

  if (!fs.existsSync(envPath)) {
    return false;
  }

  const content = fs.readFileSync(envPath, "utf8");

  if (content.includes("mysql://USER:PASSWORD@127.0.0.1:3306/hvac")) {
    fs.unlinkSync(envPath);
    return false;
  }

  return true;
}

// Minimal KEY=VALUE parser for the generated AirDesk .env file.
function parseEnvFile(content) {
  const values = {};

  for (const rawLine of content.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const line = rawLine.trim();

    if (!line || line.startsWith("#")) continue;

    const separator = line.indexOf("=");

    if (separator === -1) continue;

    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();

    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }

    values[key] = value;
  }

  return values;
}

// Load database configuration.
function loadDatabaseConfig() {
  const envPath = getDatabaseEnvPath();

  if (!fs.existsSync(envPath)) {
    throw new Error("Database configuration was not found:\n\n" + envPath);
  }

  if (app.isPackaged) {
    // The packaged app does not need (or ship) the dotenv package.
    Object.assign(process.env, parseEnvFile(fs.readFileSync(envPath, "utf8")));
  } else {
    // Development keeps full dotenv behaviour for the project .env file.
    const result = require("dotenv").config({
      path: envPath,
      override: true,
    });

    if (result.error) {
      throw new Error(
        `Could not load database configuration: ${result.error.message}`,
      );
    }
  }

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is missing from the database configuration.");
  }
}

// Read MySQL connection information.
function getDatabaseConfig() {
  let databaseUrl;

  try {
    databaseUrl = new URL(process.env.DATABASE_URL);
  } catch {
    throw new Error("DATABASE_URL is not a valid MySQL connection URL.");
  }

  if (databaseUrl.protocol !== "mysql:") {
    throw new Error("DATABASE_URL must use the mysql:// protocol.");
  }

  const databaseName = decodeURIComponent(
    databaseUrl.pathname.replace(/^\/+/, ""),
  );

  if (!/^[a-zA-Z0-9_]+$/.test(databaseName)) {
    throw new Error("Invalid database name in DATABASE_URL.");
  }

  const port = Number(databaseUrl.port || MYSQL_PORT);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Invalid MySQL port in DATABASE_URL.");
  }

  return {
    host: databaseUrl.hostname || HOST,
    port,
    user: decodeURIComponent(databaseUrl.username),
    password: decodeURIComponent(databaseUrl.password),
    databaseName,
    multipleStatements: true,
    connectTimeout: 10000,
  };
}

// Restrict the packaged application to its own local database.
function validatePackagedDatabaseConfig(config) {
  const allowedHosts = ["127.0.0.1", "localhost"];

  if (!allowedHosts.includes(config.host.toLowerCase())) {
    throw new Error(
      "Unsafe database configuration.\n\n" +
        "The packaged AirDesk application can only connect to its own local MySQL server.",
    );
  }

  if (config.port !== MYSQL_PORT) {
    throw new Error(
      `AirDesk requires its local MySQL server on port ${MYSQL_PORT}.`,
    );
  }

  if (config.databaseName !== EXPECTED_DATABASE) {
    throw new Error(
      `AirDesk can only use its own "${EXPECTED_DATABASE}" database.`,
    );
  }

  if (config.user !== EXPECTED_APP_USER) {
    throw new Error(
      "The saved database account is not the expected AirDesk application account.",
    );
  }

  if (!config.password) {
    throw new Error("The database password is missing.");
  }
}

// Get the MySQL driver and schema paths.
function getDatabasePaths() {
  const mysqlPath = app.isPackaged
    ? path.join(
        process.resourcesPath,
        "standalone",
        "node_modules",
        "mysql2",
        "promise.js",
      )
    : path.join(app.getAppPath(), "node_modules", "mysql2", "promise.js");

  const schemaPath = app.isPackaged
    ? path.join(process.resourcesPath, "database", "schema.sql")
    : path.join(app.getAppPath(), "database", "schema.sql");

  if (!fs.existsSync(mysqlPath)) {
    throw new Error(`MySQL driver not found: ${mysqlPath}`);
  }

  if (!fs.existsSync(schemaPath)) {
    throw new Error(`Database schema not found: ${schemaPath}`);
  }

  return { mysqlPath, schemaPath };
}

// Initialize or verify the database.
async function initializeDatabase({
  allowSchemaInitialization = !app.isPackaged,
} = {}) {
  const { mysqlPath, schemaPath } = getDatabasePaths();

  const mysql = require(mysqlPath);
  const config = getDatabaseConfig();

  if (app.isPackaged) {
    validatePackagedDatabaseConfig(config);
  }

  const { databaseName, ...connectionConfig } = config;

  const connection = await mysql.createConnection(connectionConfig);

  try {
    const [databaseRows] = await connection.query(
      `SELECT SCHEMA_NAME
       FROM information_schema.SCHEMATA
       WHERE SCHEMA_NAME = ?`,
      [databaseName],
    );

    const databaseExists = databaseRows.length > 0;

    let existingTables = 0;

    if (databaseExists) {
      const [tableRows] = await connection.query(
        `SELECT COUNT(*) AS total
         FROM information_schema.tables
         WHERE table_schema = ?`,
        [databaseName],
      );

      existingTables = Number(tableRows[0].total);
    }

    if (existingTables === EXPECTED_TABLES) {
      console.log(`Database already initialized (${existingTables} tables).`);
      return;
    }

    if (existingTables > 0) {
      throw new Error(
        `The ${databaseName} database contains ${existingTables} tables.\n\n` +
          "Automatic initialization stopped to protect existing data.",
      );
    }

    if (!allowSchemaInitialization) {
      throw new Error(
        `The ${databaseName} database is empty or missing.\n\n` +
          "Automatic schema creation is disabled for an existing packaged installation. " +
          "Your database has not been modified.",
      );
    }

    console.log(`Initializing database ${databaseName}...`);

    let schema = fs.readFileSync(schemaPath, "utf8");

    schema = schema.replace(
      /CREATE DATABASE IF NOT EXISTS\s+`?hvac`?/i,
      `CREATE DATABASE IF NOT EXISTS \`${databaseName}\``,
    );

    schema = schema.replace(/USE\s+`?hvac`?/i, `USE \`${databaseName}\``);

    await connection.query(schema);

    const [checkRows] = await connection.query(
      `SELECT COUNT(*) AS total
       FROM information_schema.tables
       WHERE table_schema = ?`,
      [databaseName],
    );

    const createdTables = Number(checkRows[0].total);

    if (createdTables !== EXPECTED_TABLES) {
      throw new Error(
        `Database initialization was incomplete. ` +
          `Expected ${EXPECTED_TABLES} tables, found ${createdTables}.`,
      );
    }

    console.log(`${databaseName} initialized successfully.`);
  } finally {
    await connection.end();
  }
}

// Verify that the dedicated service points to AirDesk's own MySQL executable.
function verifyAirDeskMySQLServiceInstallation(inspection) {
  const service = inspection.services.find(
    (item) => item.Name === MYSQL_SERVICE_NAME,
  );

  if (!service) {
    throw new Error(
      "The AirDesk MySQL Windows service could not be identified.",
    );
  }

  if (
    !inspection.installation ||
    !inspection.installation.serverExists ||
    !inspection.installation.dataDirectoryExists ||
    !inspection.installation.installDirectory
  ) {
    throw new Error(
      "The AirDesk MySQL installation is incomplete.\n\n" +
        "The server or its data directory could not be verified.",
    );
  }

  const expectedServerPath = path.join(
    inspection.installation.installDirectory,
    "bin",
    "mysqld.exe",
  );

  const actualServicePath = String(service.PathName || "");

  if (
    !fs.existsSync(expectedServerPath) ||
    !actualServicePath.toLowerCase().includes(expectedServerPath.toLowerCase())
  ) {
    throw new Error(
      "MySQL service verification failed.\n\n" +
        "The AirDeskMySQL service does not point to AirDesk's own MySQL server executable.\n\n" +
        "Expected:\n" +
        expectedServerPath +
        "\n\nActual service path:\n" +
        (actualServicePath || "Not available") +
        "\n\nAirDesk will not start or connect to this service.",
    );
  }
}

// Start an already-installed AirDesk MySQL service.
function startExistingAirDeskMySQL() {
  // Only a stopped service needs Start-Service. A normal user cannot start
  // services, but the service is Automatic, so it is usually already running
  // or starting after boot; in that case just wait for it.
  const script = `
    $service = Get-Service -Name "${MYSQL_SERVICE_NAME}" -ErrorAction Stop

    if ($service.Status -eq "Stopped") {
      try {
        Start-Service -Name "${MYSQL_SERVICE_NAME}" -ErrorAction Stop
      }
      catch {
        throw "The AirDeskMySQL Windows service is stopped and could not be started by this user. Restart Windows, or start the AirDeskMySQL service as an administrator. Details: $($_.Exception.Message)"
      }
    }

    $deadline = (Get-Date).AddSeconds(60)

    do {
      Start-Sleep -Seconds 1
      $service = Get-Service -Name "${MYSQL_SERVICE_NAME}"
    } until (
      $service.Status -eq "Running" -or
      (Get-Date) -gt $deadline
    )

    if ($service.Status -ne "Running") {
      throw "AirDesk MySQL service did not start."
    }
  `;

  try {
    execFileSync(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", script],
      {
        windowsHide: true,
        timeout: 75000,
        stdio: "pipe",
      },
    );
  } catch (error) {
    throw new Error(
      "Could not start the existing AirDesk MySQL service.\n\n" +
        (error.stderr?.toString() || error.message),
    );
  }
}

// Confirm that AirDesk's own MySQL process owns port 3306.
function verifyAirDeskMySQLPort() {
  // MySQL can take a while to start listening, especially right after
  // installation or Windows startup, so wait instead of failing immediately.
  // A mismatch between the service process and the listener is retried too:
  // the process id can change briefly while the service finishes starting.
  const script = `
    $deadline = (Get-Date).AddSeconds(90)

    do {
      $service = Get-CimInstance Win32_Service -Filter "Name='${MYSQL_SERVICE_NAME}'"

      $listeners = @(
        Get-NetTCPConnection -LocalPort ${MYSQL_PORT} -State Listen -ErrorAction SilentlyContinue
      )

      $foreign = @()

      if ($service -and $service.State -eq "Running") {
        $foreign = @(
          $listeners | Where-Object { [int]$_.OwningProcess -ne [int]$service.ProcessId }
        )
      }

      if (
        $service -and
        $service.State -eq "Running" -and
        $listeners.Count -gt 0 -and
        $foreign.Count -eq 0
      ) {
        break
      }

      Start-Sleep -Seconds 1
    } while ((Get-Date) -lt $deadline)

    if (-not $service -or $service.State -ne "Running") {
      throw "AirDesk MySQL service is not running."
    }

    if ($listeners.Count -eq 0) {
      throw "Nothing is listening on MySQL port ${MYSQL_PORT} after waiting 90 seconds."
    }

    if ($foreign.Count -gt 0) {
      $details = ($listeners | ForEach-Object {
        $owner = (Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue).ProcessName
        "$($_.LocalAddress):$($_.LocalPort) owned by PID $($_.OwningProcess) ($owner)"
      }) -join "; "

      throw "Port ${MYSQL_PORT} belongs to another process. AirDesk will not connect to it. Listeners: $details. AirDeskMySQL service PID: $($service.ProcessId)."
    }
  `;

  try {
    execFileSync(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", script],
      {
        windowsHide: true,
        timeout: 120000,
        stdio: "pipe",
      },
    );
  } catch (error) {
    throw new Error(
      "AirDesk could not verify ownership of MySQL port 3306.\n\n" +
        (error.stderr?.toString() || error.message),
    );
  }
}

// Safely check and start the dedicated AirDesk MySQL service.
async function ensureAirDeskMySQLReady(inspection) {
  if (!inspection.dedicatedServiceExists) {
    throw new Error(
      "The dedicated AirDesk MySQL service was not found.\n\n" +
        "AirDesk will not connect to another MySQL installation.",
    );
  }

  // Verify the service executable before starting it.
  verifyAirDeskMySQLServiceInstallation(inspection);

  const otherMySQLServices = inspection.services.filter(
    (service) => service.Name !== MYSQL_SERVICE_NAME,
  );

  if (otherMySQLServices.length > 0) {
    throw new Error(
      "Another MySQL Windows service was detected.\n\n" +
        "AirDesk will not stop, modify, or connect to another MySQL installation.",
    );
  }

  updateSetupStatus(
    "Starting AirDesk MySQL...",
    "Checking the dedicated local database service.",
    35,
  );

  startExistingAirDeskMySQL();

  updateSetupStatus(
    "Verifying MySQL server...",
    "Confirming that AirDesk owns port 3306.",
    45,
  );

  verifyAirDeskMySQLPort();
}

// Set up MySQL on a new packaged installation.
async function setupPackagedDatabase() {
  const { schemaPath } = getDatabasePaths();

  const initializationLogPath = path.join(
    process.env.ProgramData || "C:\\ProgramData",
    "AirDesk POS",
    "mysql-initialize.log",
  );

  updateSetupStatus(
    "Checking local MySQL installation...",
    "Looking for an existing AirDesk database server.",
    15,
  );

  let inspection = await inspectMySQL();

  if (inspection.dedicatedServiceExists) {
    await ensureAirDeskMySQLReady(inspection);
  } else {
    if (inspection.services.length > 0) {
      throw new Error(
        "Another MySQL Windows service was detected.\n\n" +
          "AirDesk will not overwrite, stop, or modify an existing MySQL installation.",
      );
    }

    if (inspection.port) {
      throw new Error(
        "Port 3306 is already being used by another application.\n\n" +
          "AirDesk cannot safely install its own MySQL server on this port. " +
          "The existing application was not changed.",
      );
    }

    if (
      inspection.installation.serverExists ||
      inspection.installation.dataDirectoryExists
    ) {
      throw new Error(
        "An incomplete or previous AirDesk MySQL installation was detected.\n\n" +
          "Automatic installation has stopped to protect existing files.",
      );
    }

    updateSetupStatus(
      "Preparing MySQL installation...",
      "A new local MySQL server is required.",
      25,
    );

    await installMySQL({
      onProgress: (status, detail) => {
        updateSetupStatus(status, detail, 40);
      },
    });

    inspection = await inspectMySQL();

    await ensureAirDeskMySQLReady(inspection);
  }

  updateSetupStatus(
    "Setting up AirDesk database...",
    "Creating the HVAC database and application account.",
    55,
  );

  await bootstrapDatabase({
    schemaPath,
    initializationLogPath,
    onProgress: (status, detail) => {
      updateSetupStatus(status, detail, 65);
    },
  });

  loadDatabaseConfig();

  const config = getDatabaseConfig();
  validatePackagedDatabaseConfig(config);

  updateSetupStatus(
    "Verifying database...",
    "Checking all 30 database tables.",
    80,
  );

  await initializeDatabase({
    allowSchemaInitialization: false,
  });
}

// Check Next.js server.
function checkServer() {
  return new Promise((resolve, reject) => {
    const req = http.get(`http://${HOST}:${PORT}`, (res) => {
      res.resume();
      resolve();
    });

    req.on("error", reject);

    req.setTimeout(1000, () => {
      req.destroy(new Error("Server timeout"));
    });
  });
}

// Last lines of the server log, for error messages.
function readServerLogTail(lineCount = 20) {
  try {
    const text = fs.readFileSync(serverLogPath, "utf8").trim();
    return text.split(/\r?\n/).slice(-lineCount).join("\n");
  } catch {
    return "";
  }
}

// Wait for Next.js server.
async function waitForServer() {
  for (let i = 0; i < 90; i++) {
    if (serverExit) {
      const tail = readServerLogTail();

      throw new Error(
        "The AirDesk POS server stopped during startup" +
          (serverExit.error
            ? `: ${serverExit.error.message}`
            : ` (exit code ${serverExit.code}).`) +
          (tail ? `\n\n${tail}` : "") +
          (serverLogPath ? `\n\nFull log: ${serverLogPath}` : ""),
      );
    }

    try {
      await checkServer();
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  throw new Error(
    "AirDesk POS server did not start." +
      (serverLogPath ? `\n\nSee the log: ${serverLogPath}` : ""),
  );
}

// Use port 3000 when free; otherwise another free port, so we never
// "connect" to some other program that already uses port 3000.
function isPortFree(port) {
  return new Promise((resolve) => {
    const tester = net.createServer();

    tester.once("error", () => resolve(false));
    tester.once("listening", () => tester.close(() => resolve(true)));
    tester.listen(port, HOST);
  });
}

async function chooseServerPort() {
  if (await isPortFree(PREFERRED_PORT)) {
    return PREFERRED_PORT;
  }

  return new Promise((resolve, reject) => {
    const finder = net.createServer();

    finder.once("error", reject);
    finder.listen(0, HOST, () => {
      const { port } = finder.address();
      finder.close(() => resolve(port));
    });
  });
}

// Start Next.js server.
function startNextServer() {
  let serverFile;
  let serverArgs;

  if (app.isPackaged) {
    const appDirectory = path.join(process.resourcesPath, "standalone");

    serverFile = path.join(appDirectory, "server.js");

    serverArgs = [serverFile];
  } else {
    serverFile = path.join(
      app.getAppPath(),
      "node_modules",
      "next",
      "dist",
      "bin",
      "next",
    );

    serverArgs = [serverFile, "dev", "--hostname", HOST];
  }

  if (!fs.existsSync(serverFile)) {
    throw new Error(`Next.js server not found: ${serverFile}`);
  }

  const workingDirectory = app.isPackaged
    ? path.join(process.resourcesPath, "standalone")
    : app.getAppPath();

  const dataDirectory = getAppDataDirectory();

  // A packaged Windows GUI app has no console, so "inherit" can fail or hide
  // errors. Write the server output to a log file instead.
  const logDirectory = path.join(dataDirectory, "logs");
  fs.mkdirSync(logDirectory, { recursive: true });

  serverLogPath = path.join(logDirectory, "server.log");
  serverExit = null;

  const logStream = fs.createWriteStream(serverLogPath, { flags: "w" });

  nextServer = spawn(process.execPath, serverArgs, {
    cwd: workingDirectory,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      NODE_ENV: app.isPackaged ? "production" : "development",
      HOSTNAME: HOST,
      PORT: String(PORT),
      AIRDESK_DATA_DIR: dataDirectory,
    },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });

  nextServer.stdout.pipe(logStream, { end: false });
  nextServer.stderr.pipe(logStream, { end: false });

  if (!app.isPackaged) {
    nextServer.stdout.pipe(process.stdout);
    nextServer.stderr.pipe(process.stderr);
  }

  nextServer.on("error", (error) => {
    serverExit = { error };
    logStream.write(`\nNext.js startup error: ${error.message}\n`);
    console.error("Next.js startup error:", error);
  });

  nextServer.on("exit", (code) => {
    serverExit = { code };
    logStream.write(`\nNext.js server stopped (exit code ${code}).\n`);
    console.log("Next.js server stopped:", code);
  });
}

// Create the main POS window.
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    title: "AirDesk POS",
    backgroundColor: "#0b1120",
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  mainWindow.loadURL(`http://${HOST}:${PORT}`);

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  closeSetupWindow();
}

// Only one copy may run: a second copy would fight over MySQL and the port.
const hasInstanceLock = app.requestSingleInstanceLock();

if (!hasInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

// Start application.
app.whenReady().then(async () => {
  if (!hasInstanceLock) return;

  try {
    const setupWindow = createSetupWindow();

    await new Promise((resolve, reject) => {
      setupWindow.webContents.once("did-finish-load", resolve);

      setupWindow.webContents.once(
        "did-fail-load",
        (_event, code, description) => {
          reject(
            new Error(`Setup window failed to load: ${description} (${code})`),
          );
        },
      );
    });

    if (app.isPackaged) {
      if (hasDatabaseConfiguration()) {
        updateSetupStatus(
          "Checking database configuration...",
          "Using the saved AirDesk database connection.",
          20,
        );

        const inspection = await inspectMySQL();

        await ensureAirDeskMySQLReady(inspection);

        loadDatabaseConfig();

        const config = getDatabaseConfig();
        validatePackagedDatabaseConfig(config);

        updateSetupStatus(
          "Verifying database...",
          "Checking the local database and tables.",
          65,
        );

        await initializeDatabase({
          allowSchemaInitialization: false,
        });
      } else {
        await setupPackagedDatabase();
      }
    } else {
      updateSetupStatus(
        "Checking development database...",
        "Using your existing project .env file.",
        30,
      );

      loadDatabaseConfig();

      updateSetupStatus(
        "Verifying database...",
        "Checking your development database.",
        55,
      );

      await initializeDatabase({
        allowSchemaInitialization: true,
      });
    }

    updateSetupStatus(
      "Starting AirDesk POS...",
      "Preparing the application server.",
      85,
    );

    PORT = await chooseServerPort();

    startNextServer();

    updateSetupStatus(
      "Launching application...",
      "Almost ready. Please wait.",
      95,
    );

    await waitForServer();

    updateSetupStatus("Setup completed!", "Opening AirDesk POS.", 100);

    createWindow();
  } catch (error) {
    console.error("AirDesk POS startup error:", error);

    closeSetupWindow();

    dialog.showErrorBox(
      "AirDesk POS Startup Error",
      error.message || String(error),
    );

    app.quit();
  }
});

// Stop Next.js when Electron closes.
app.on("before-quit", () => {
  if (nextServer) {
    nextServer.kill();
    nextServer = null;
  }
});

// Close application when all windows are closed.
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
