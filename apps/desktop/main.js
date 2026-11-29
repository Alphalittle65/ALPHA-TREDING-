// ALPHA TRADING Desktop (Electron) main process. Powered by Sasith.
const { app, BrowserWindow, Menu, shell } = require("electron");
const path = require("path");

// In production the web build is served by the bundled server; in dev we load the Vite URL.
const DEV_SERVER_URL = process.env.ALPHA_WEB_URL || "http://localhost:5173";
const PROD_WEB_URL = process.env.ALPHA_WEB_URL || "http://localhost:4000";

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    backgroundColor: "#0b0d12",
    title: "ALPHA TRADING — Powered by Sasith",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  Menu.setApplicationMenu(null);

  // Allow external links to open in the system browser, not inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http")) { shell.openExternal(url); return { action: "deny" }; }
    return { action: "allow" };
  });

  const target = app.isPackaged ? PROD_WEB_URL : DEV_SERVER_URL;
  win.loadURL(target);
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });