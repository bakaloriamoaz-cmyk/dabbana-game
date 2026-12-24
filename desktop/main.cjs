// Electron shell for "Flappy Anything". Loads the bundled game from ./game/index.html,
// so the app needs no internet connection at all.
const { app, BrowserWindow, Menu, shell } = require("electron");
const path = require("path");

// The scores stay where the game kept them under its first name.
app.setPath("userData", path.join(app.getPath("appData"), "Flying Dabbana"));

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 560,
    height: 840,
    minWidth: 360,
    minHeight: 560,
    title: "Flappy Anything",
    backgroundColor: "#4ec0ca",
    autoHideMenuBar: true,
    show: false,
    icon: path.join(__dirname, "build", "icon.png"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: !app.isPackaged,
    },
  });

  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, "game", "index.html"));
  win.once("ready-to-show", () => win.show());

  // F11 toggles fullscreen (the game also supports the F key).
  win.webContents.on("before-input-event", (event, input) => {
    if (input.type === "keyDown" && input.key === "F11") {
      win.setFullScreen(!win.isFullScreen());
      event.preventDefault();
    }
  });

  // The game is fully local: never navigate away or open new windows.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event) => event.preventDefault());

  win.on("closed", () => {
    win = null;
  });
}

// Only the first copy opens a window; starting the game again just focuses it.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  app.on("window-all-closed", () => app.quit());
  app.whenReady().then(createWindow);
}
