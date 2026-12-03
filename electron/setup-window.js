const { BrowserWindow } = require("electron");

let setupWindow = null;

function createSetupWindow() {
  setupWindow = new BrowserWindow({
    width: 620,
    height: 520,
    resizable: false,
    minimizable: false,
    maximizable: false,
    title: "AirDesk POS Setup",
    autoHideMenuBar: true,
    backgroundColor: "#0b1120",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>AirDesk POS Setup</title>
      <style>
        * { box-sizing: border-box; }

        body {
          margin: 0;
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #0b1120;
          color: #f8fafc;
          font-family: Arial, sans-serif;
        }

        .container {
          width: 100%;
          padding: 45px;
          text-align: center;
        }

        .logo {
          width: 65px;
          height: 65px;
          margin: 0 auto 22px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 18px;
          background: #123c78;
          color: #60a5fa;
          font-size: 28px;
          font-weight: bold;
        }

        h1 {
          margin: 0;
          font-size: 30px;
          letter-spacing: -1px;
        }

        .subtitle {
          margin-top: 12px;
          color: #94a3b8;
          font-size: 14px;
        }

        .loader {
          width: 42px;
          height: 42px;
          margin: 38px auto 25px;
          border: 4px solid #1e293b;
          border-top-color: #3b82f6;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        #status {
          min-height: 24px;
          font-size: 15px;
          font-weight: 600;
          color: #e2e8f0;
        }

        #detail {
          min-height: 20px;
          margin-top: 10px;
          color: #64748b;
          font-size: 12px;
        }

        .progress {
          width: 100%;
          height: 6px;
          margin-top: 35px;
          overflow: hidden;
          border-radius: 20px;
          background: #1e293b;
        }

        .progress-bar {
          width: 5%;
          height: 100%;
          border-radius: 20px;
          background: #3b82f6;
          transition: width 0.4s ease;
        }

        .footer {
          margin-top: 35px;
          color: #475569;
          font-size: 11px;
        }
      </style>
    </head>

    <body>
      <main class="container">
        <div class="logo">A</div>

        <h1>AirDesk POS</h1>

        <p class="subtitle">
          Preparing your desktop environment
        </p>

        <div class="loader" id="loader"></div>

        <div id="status">Preparing installation...</div>
        <div id="detail">Please wait while we prepare your system.</div>

        <div class="progress">
          <div class="progress-bar" id="progress"></div>
        </div>

        <div class="footer">
          AIRDESK POS · FIRST-TIME SETUP
        </div>
      </main>
    </body>
    </html>
  `;

  setupWindow.loadURL(
    "data:text/html;charset=UTF-8," + encodeURIComponent(html),
  );

  setupWindow.on("closed", () => {
    setupWindow = null;
  });

  return setupWindow;
}

function updateSetupStatus(status, detail = "", progress = 5) {
  if (!setupWindow || setupWindow.isDestroyed()) return;

  const safeStatus = JSON.stringify(status);
  const safeDetail = JSON.stringify(detail);
  const safeProgress = Math.max(0, Math.min(100, Number(progress) || 0));

  setupWindow.webContents.executeJavaScript(`
    document.getElementById("status").textContent = ${safeStatus};
    document.getElementById("detail").textContent = ${safeDetail};
    document.getElementById("progress").style.width = "${safeProgress}%";
  `);
}

function closeSetupWindow() {
  if (setupWindow && !setupWindow.isDestroyed()) {
    setupWindow.close();
  }

  setupWindow = null;
}

module.exports = {
  createSetupWindow,
  updateSetupStatus,
  closeSetupWindow,
};
