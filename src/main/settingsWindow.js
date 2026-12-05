const { app, BrowserWindow } = require('electron');
const path = require('path');
const { APP_NAME, PRELOAD_PATH, RENDERER_DIR } = require('./constants');
const { discoverWindowsApps } = require('./windowsDiscovery');
const { ensureShellIconWorker } = require('./shellIconWorker');

let settingsWindow = null;

function getLoginItemOptions() {
  return app.isPackaged ? {} : { path: process.execPath, args: [app.getAppPath()] };
}

function getLaunchOnStartup() {
  try {
    return Boolean(app.getLoginItemSettings(getLoginItemOptions()).openAtLogin);
  } catch (err) {
    console.warn('Failed to read login item settings:', err.message);
    return false;
  }
}

function setLaunchOnStartup(enabled) {
  app.setLoginItemSettings({
    openAtLogin: Boolean(enabled),
    ...getLoginItemOptions(),
  });
  return getLaunchOnStartup();
}

function openSettingsWindow(icon) {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    if (settingsWindow.isMinimized()) settingsWindow.restore();
    settingsWindow.focus();
    return settingsWindow;
  }

  settingsWindow = new BrowserWindow({
    title: `${APP_NAME} — Settings`,
    width: 560,
    height: 592,
    useContentSize: true,
    resizable: false,
    maximizable: false,
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#0f172a',
      symbolColor: '#f8fafc',
      height: 32,
    },
    icon: icon || undefined,
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Pre-warm Windows application discovery and shell icon worker while loading
  discoverWindowsApps();
  ensureShellIconWorker();

  settingsWindow.loadFile(path.join(RENDERER_DIR, 'settings.html'));
  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });

  return settingsWindow;
}

function sendToSettings(channel, payload) {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.webContents.send(channel, payload);
  }
}

function getSettingsWindow() {
  return settingsWindow;
}

module.exports = {
  openSettingsWindow,
  getSettingsWindow,
  sendToSettings,
  getLaunchOnStartup,
  setLaunchOnStartup,
};
