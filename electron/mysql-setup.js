const { execFileSync } = require("child_process");
const { execFile } = require("child_process");
const path = require("path");
const fs = require("fs");
const os = require("os");

const MYSQL_SERVICE_NAME = "AirDeskMySQL";
const MYSQL_PORT = 3306;
const MYSQL_VERSION = "8.4.13";

const MYSQL_INSTALL_LOG = path.join(
  process.env.ProgramData || "C:\\ProgramData",
  "AirDesk POS",
  "mysql-install.log",
);

const MYSQL_INSTALL_DIR = path.join(
  process.env.ProgramFiles || "C:\\Program Files",
  "AirDesk POS",
  "MySQL",
);

const MYSQL_DATA_DIR = path.join(
  process.env.ProgramData || "C:\\ProgramData",
  "AirDesk POS",
  "MySQL",
);

// The installer runs elevated in its own window, so its console output is not
// visible here. Its log file is the only record of what went wrong.
function readInstallLogTail(lineCount = 15) {
  try {
    const text = fs.readFileSync(MYSQL_INSTALL_LOG, "utf8").trim();
    return text.split(/\r?\n/).slice(-lineCount).join("\n");
  } catch {
    return "";
  }
}

function checkWindows() {
  if (process.platform !== "win32") {
    throw new Error(
      "Automatic MySQL installation is available only on Windows.",
    );
  }
}

function runCommand(command, args = [], timeout = 30000) {
  return new Promise((resolve, reject) => {
    execFile(
      command,
      args,
      {
        windowsHide: true,
        timeout,
        maxBuffer: 5 * 1024 * 1024,
        encoding: "utf8",
      },
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(stderr?.trim() || stdout?.trim() || error.message));
          return;
        }

        resolve(stdout.trim());
      },
    );
  });
}

async function getCurrentWindowsUser() {
  checkWindows();

  const user = await runCommand("whoami.exe");

  if (!user) {
    throw new Error("Could not identify the current Windows user.");
  }

  return user;
}

async function detectMySQLServices() {
  checkWindows();

  const script = `
    $items = @(
      Get-CimInstance Win32_Service |
      Where-Object {
        $_.Name -match "mysql" -or
        $_.DisplayName -match "mysql"
      } |
      Select-Object Name, DisplayName, State, PathName
    )

    ConvertTo-Json -InputObject $items -Compress -Depth 3
  `;

  const output = await runCommand("powershell.exe", [
    "-NoProfile",
    "-NonInteractive",
    "-Command",
    script,
  ]);

  if (!output || output === "null") {
    return [];
  }

  const parsed = JSON.parse(output);

  return Array.isArray(parsed) ? parsed : [parsed];
}

function checkMySQLPort() {
  try {
    const output = execFileSync("netstat.exe", ["-ano", "-p", "tcp"], {
      encoding: "utf8",
      windowsHide: true,
    });

    const lines = output.split(/\r?\n/);

    for (const line of lines) {
      const match = line.match(
        /^\s*TCP\s+(\S+)\s+(\S+)\s+LISTENING\s+(\d+)\s*$/i,
      );

      if (!match) continue;

      const localEndpoint = match[1];
      const separator = localEndpoint.lastIndexOf(":");

      if (separator === -1) continue;

      const localAddress = localEndpoint
        .slice(0, separator)
        .replace(/^\[/, "")
        .replace(/\]$/, "");

      const localPort = Number(localEndpoint.slice(separator + 1));

      if (localPort !== MYSQL_PORT) continue;

      return {
        LocalAddress: localAddress,
        LocalPort: localPort,
        OwningProcess: Number(match[3]),
      };
    }

    return null;
  } catch (error) {
    throw new Error(
      `Unable to inspect MySQL port ${MYSQL_PORT}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

function checkAirDeskInstallation() {
  return {
    serverExists: fs.existsSync(
      path.join(MYSQL_INSTALL_DIR, "bin", "mysqld.exe"),
    ),

    dataDirectoryExists: fs.existsSync(MYSQL_DATA_DIR),

    installDirectory: MYSQL_INSTALL_DIR,
    dataDirectory: MYSQL_DATA_DIR,
  };
}

async function inspectMySQL() {
  checkWindows();

  const [services, port] = await Promise.all([
    detectMySQLServices(),
    checkMySQLPort(),
  ]);

  const installation = checkAirDeskInstallation();

  const dedicatedServiceExists = services.some(
    (service) => service.Name === MYSQL_SERVICE_NAME,
  );

  return {
    services,
    port,
    installation,
    dedicatedServiceExists,
  };
}

function getInstallerScriptPath() {
  checkWindows();

  const packagedPath = process.resourcesPath
    ? path.join(process.resourcesPath, "install-mysql.ps1")
    : null;

  if (packagedPath && fs.existsSync(packagedPath)) {
    return packagedPath;
  }

  const developmentPath = path.join(__dirname, "install-mysql.ps1");

  if (fs.existsSync(developmentPath)) {
    return developmentPath;
  }

  throw new Error(
    "MySQL installer script was not found. Please check the Electron packaging configuration.",
  );
}

async function installMySQL({ onProgress = () => {} } = {}) {
  checkWindows();

  const inspection = await inspectMySQL();

  if (inspection.dedicatedServiceExists) {
    throw new Error(
      "AirDesk MySQL service already exists. Installation was not repeated.",
    );
  }

  if (inspection.services.length > 0) {
    throw new Error(
      "Another MySQL Windows service was detected. AirDesk will not modify it.",
    );
  }

  if (inspection.port) {
    throw new Error(
      `Port ${MYSQL_PORT} is already occupied. AirDesk will not change the existing application.`,
    );
  }

  if (
    inspection.installation.serverExists ||
    inspection.installation.dataDirectoryExists
  ) {
    throw new Error(
      "An existing or incomplete AirDesk MySQL installation was detected. Automatic installation stopped to protect its files.",
    );
  }

  const sourceScript = getInstallerScriptPath();

  const temporaryDirectory = path.join(os.tmpdir(), "AirDesk POS Setup");

  fs.mkdirSync(temporaryDirectory, {
    recursive: true,
  });

  const temporaryScript = path.join(temporaryDirectory, "install-mysql.ps1");

  fs.copyFileSync(sourceScript, temporaryScript);

  const currentUser = await getCurrentWindowsUser();

  const powershellPath = path.join(
    process.env.SystemRoot || "C:\\Windows",
    "System32",
    "WindowsPowerShell",
    "v1.0",
    "powershell.exe",
  );

  onProgress(
    "Installing MySQL Server...",
    "Windows may ask for administrator permission. Please approve it.",
  );

  try {
    await runCommand(
      powershellPath,
      [
        "-NoProfile",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        temporaryScript,
        "-CallerUser",
        currentUser,
      ],
      15 * 60 * 1000,
    );
  } catch (error) {
    const tail = readInstallLogTail();

    throw new Error(
      "MySQL installation failed.\n\n" +
        error.message +
        (tail ? `\n\nLast lines of ${MYSQL_INSTALL_LOG}:\n\n${tail}` : ""),
    );
  }

  onProgress(
    "MySQL installation completed.",
    "Checking the new local database server.",
  );

  const finalInspection = await inspectMySQL();

  if (!finalInspection.dedicatedServiceExists) {
    throw new Error(
      "MySQL installation finished, but the AirDesk MySQL service was not found.",
    );
  }

  const service = finalInspection.services.find(
    (item) => item.Name === MYSQL_SERVICE_NAME,
  );

  if (service?.State !== "Running") {
    throw new Error("AirDesk MySQL service was installed but is not running.");
  }

  return {
    success: true,
    serviceName: MYSQL_SERVICE_NAME,
    port: MYSQL_PORT,
    version: MYSQL_VERSION,
  };
}

module.exports = {
  MYSQL_SERVICE_NAME,
  MYSQL_PORT,
  MYSQL_VERSION,
  detectMySQLServices,
  checkMySQLPort,
  checkAirDeskInstallation,
  inspectMySQL,
  installMySQL,
};
