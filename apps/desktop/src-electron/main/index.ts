import { app, BrowserWindow, ipcMain, Notification, clipboard, Tray, Menu, nativeImage, shell } from "electron";
import fs from "node:fs";
import path from "node:path";

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuiting = false;

const isDev = !app.isPackaged;

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on("second-instance", (_event, argv) => {
    const deeplink = argv.find((a) => a.startsWith("aliveok://"));
    if (deeplink && mainWindow) {
      mainWindow.show();
      mainWindow.webContents.send("deeplink", deeplink);
    }
  });
}

app.setAsDefaultProtocolClient("aliveok");


const SETTINGS_PATH = path.join(app.getPath("userData"), "settings.json");
const TRAY_ICON_PATH = path.join(app.getPath("userData"), "tray.png");

type Settings = {
  minimizeToTray: boolean;
};

function readSettings(): Settings {
  try {
    return JSON.parse(fs.readFileSync(SETTINGS_PATH, "utf-8"));
  } catch {
    return { minimizeToTray: true };
  }
}
function writeSettings(s: Settings) {
  fs.writeFileSync(SETTINGS_PATH, JSON.stringify(s, null, 2), "utf-8");
}

function ensureTrayIcon(): string {
  if (!fs.existsSync(TRAY_ICON_PATH)) {
    const b64 = "iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAADKElEQVR4nO2bsU7jQBCGJ8dJoSN1xBOQyqSKXKEg6rkyVZq0vAkVEhISBeIJbksQtIAQUkrzAE6RLmmiSG7+K+6cYGPsXe/G3lz2kyI5492Z2T+za8fZEDkcDodjd2lUHI8V2ooN5ZCgCgHYgA9hwEcmmxKAN+SXyLAYpgXgogYAfhe1aTQavyRiCYk2hZgUgLOMMgMuIkcQoe1b18E/OG0wMfA03wghtHzqdKaKBp7GpBA/NPLgtKGKwefE4TK+ylZAIlhVA88ioxqESv8yFcCf39Q5+G/is0p/nSlQ++BjdPJQFYBNBN0EqXxYtp+KANJOLYFlGskKkHBm26cfU2Y9UF4DbB18jGp+MgJwuVSsgfNOKlWA7Z9+jEqeWpfB/4EiATg+UFH19vaWut0u9Xo96na7dHd3tzrXarVWx2EYkud5NJ1OpROWpexlMQ3HL0hyf38P3/cxm80AALPZDL7v4/HxEQBwcHAAAFgul/B9H6+vr7Kulfmcf2UC9Pt9vLy8JGzPz884PT0FsBZgOBzi5ubG3GgzkBEgbwqUUu3j44M8z0vYjo+PKQiC1fvLy0va39+n0WhUJkRZOMsotQhCc/UHQI3G3y+eURTR1dXVRuZ9RtzCvI1fBY6Ojmg8Hids4/GYOp0OERHt7e3R+/s7LRYLur6+Nh3eKEyK8x8AHh4e4Ps+5vM5gPUi+PT0BGC9BoRhiHa7jSAIDM76r1DBOvDTtGpnZ2c0mUzo5OSEms0mRVFE5+fn1O/3E+0ODw/p4uKCBoMBvb29UbPZNJ2KFHlPhDg+wJbcAWaRemIk0ufdnWDdCdSNE6DuBOpGSgDJ3+qsQybvPAGEuVSsQGQZ3RSoO4G6KRJAxAfbtg4U3QDFuApQabwtVaCSp4wAonwqViDyTipPAdurQDU/WQGETpCqKLNXQKUCCp1ZhpBppDoFVk5tqwLZy14arcugLSLo5FFGAGEquAl09wjpbJPjtKHKR2emtsrpTIEvwaqqBpP7BN1OUZ3OKTjLaEKIbdgrHMNFDWQE2dbd4p/hDfklsvz/AlmwAR/CgI9Mdv4/Qw6Hw7HT/AEiJs3/NSF9bwAAAABJRU5ErkJggg==";
    if (b64) {
      fs.writeFileSync(TRAY_ICON_PATH, Buffer.from(b64, "base64"));
    }
  }
  return TRAY_ICON_PATH;
}

function createTray() {
  if (tray) return;
  const iconFile = ensureTrayIcon();
  const img = fs.existsSync(iconFile) ? nativeImage.createFromPath(iconFile) : nativeImage.createEmpty();
  tray = new Tray(img);
  const menu = Menu.buildFromTemplate([
    { label: "Show", click: () => mainWindow?.show() },
    { label: "Quit", click: () => app.quit() }
  ]);
  tray.setToolTip("Alive OK");
  tray.setContextMenu(menu);
  tray.on("double-click", () => mainWindow?.show());
}

async function createWindow() {
  const win = new BrowserWindow({
    width: 420,
    height: 820,
    show: false,
    backgroundColor: "#ffffff",
    title: "Alive OK",
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.on("ready-to-show", () => win.show());

  const settings = readSettings();
  if (settings.minimizeToTray) createTray();

  win.on("close", (e) => {
    const s = readSettings();
    if (!isQuiting && s.minimizeToTray) {
      e.preventDefault();
      win.hide();
    }
  });

  if (isDev) {
    await win.loadURL(process.env.ELECTRON_RENDERER_URL!);
  } else {
    await win.loadFile(path.join(__dirname, "../../dist/index.html"));
  }

  mainWindow = win;
}

app.whenReady().then(createWindow);

app.on("before-quit", () => {
  isQuiting = true;
});

ipcMain.handle("external:open", async (_e, { url }) => {
  try {
    await shell.openExternal(String(url ?? ""));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

ipcMain.handle("notify", async (_e, { title, body }) => {
  try {
    new Notification({ title, body }).show();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

ipcMain.handle("copy", async (_e, { text }) => {
  clipboard.writeText(String(text ?? ""));
  return { ok: true };
});

ipcMain.handle("runAtLogin:set", async (_e, { enabled }) => {
  app.setLoginItemSettings({ openAtLogin: Boolean(enabled) });
  return { ok: true };
});

ipcMain.handle("runAtLogin:get", async () => {
  return app.getLoginItemSettings().openAtLogin;
});

ipcMain.handle("tray:minimizeToTray", async (_e, { enabled }) => {
  const s = readSettings();
  s.minimizeToTray = Boolean(enabled);
  writeSettings(s);
  if (s.minimizeToTray) createTray();
  return { ok: true };
});

ipcMain.handle("tray:getMinimizeToTray", async () => {
  return readSettings().minimizeToTray;
});
