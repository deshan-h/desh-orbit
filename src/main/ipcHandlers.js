const { ipcMain, shell, dialog } = require('electron');
const path = require('path');
const { ARC_LIMITS, MAX_TOTAL_ITEMS } = require('./constants');
const {
  readConfig,
  updateConfig,
  isDirectoryPath,
  normalizeArcEntries,
} = require('./configStore');
const { getFileIconDataUrl, getAppsWithIcons } = require('./shellIconWorker');
const { discoverWindowsApps, discoverFrequentFolders } = require('./windowsDiscovery');
const bubbleWin = require('./bubbleWindow');
const settingsWin = require('./settingsWindow');

function notifyAppsUpdated() {
  const mainWindow = bubbleWin.getBubbleWindow();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('apps:updated');
  }
}

function getDialogParent() {
  const settingsWindow = settingsWin.getSettingsWindow();
  if (settingsWindow && !settingsWindow.isDestroyed()) return settingsWindow;
  return bubbleWin.getBubbleWindow();
}

function registerIpcHandlers() {
  bubbleWin.setPositionChangeListener((posState) => {
    settingsWin.sendToSettings('position:updated', posState);
  });

  ipcMain.on('drag:start', () => bubbleWin.startDrag());
  ipcMain.on('drag:move', () => bubbleWin.moveDrag());
  ipcMain.on('drag:end', () => bubbleWin.endDrag());

  ipcMain.handle('menu:expand', () => bubbleWin.expandMenu());
  ipcMain.handle('menu:collapse-bounds', () => bubbleWin.collapseMenuBounds());

  ipcMain.handle('apps:get', () => getAppsWithIcons());

  ipcMain.handle('app:launch', async (_event, appPath) => {
    if (!appPath || typeof appPath !== 'string') {
      return 'Invalid application path';
    }
    const errorMsg = await shell.openPath(appPath);
    if (errorMsg) {
      console.error(`Failed to launch "${appPath}":`, errorMsg);
    }
    return errorMsg;
  });

  ipcMain.handle('app:open-external', async (_event, url) => {
    if (typeof url !== 'string' || !/^(https:\/\/|mailto:)/i.test(url)) {
      return false;
    }
    await shell.openExternal(url);
    return true;
  });

  ipcMain.handle('settings:get-state', async () => ({
    apps: await getAppsWithIcons(),
    position: bubbleWin.getPositionState(),
    limits: { arcs: ARC_LIMITS, maxTotal: MAX_TOTAL_ITEMS },
    launchOnStartup: settingsWin.getLaunchOnStartup(),
  }));

  ipcMain.handle('settings:get-windows-apps', (_event, forceRefresh) => {
    return discoverWindowsApps(Boolean(forceRefresh));
  });

  ipcMain.handle('settings:get-frequent-folders', () => discoverFrequentFolders());

  ipcMain.handle('settings:get-app-icons', async (_event, paths) => {
    if (!Array.isArray(paths)) return {};
    const entries = await Promise.all(
      paths.map(async (appPath) => [appPath, await getFileIconDataUrl(appPath)])
    );
    return Object.fromEntries(entries);
  });

  ipcMain.handle('settings:browse-app', async () => {
    const result = await dialog.showOpenDialog(getDialogParent(), {
      title: 'Select Application',
      properties: ['openFile'],
      filters: [
        { name: 'Applications', extensions: ['exe', 'lnk', 'bat', 'cmd'] },
        { name: 'All Files', extensions: ['*'] },
      ],
    });
    if (result.canceled || !result.filePaths.length) return null;
    const filePath = result.filePaths[0];
    return { name: path.basename(filePath, path.extname(filePath)), path: filePath };
  });

  ipcMain.handle('settings:browse-folder', async () => {
    const result = await dialog.showOpenDialog(getDialogParent(), {
      title: 'Select Folder for 3rd Arc',
      properties: ['openDirectory'],
    });
    if (result.canceled || !result.filePaths.length) return null;
    const folderPath = result.filePaths[0];
    return { name: path.basename(folderPath) || folderPath, path: folderPath };
  });

  ipcMain.handle('settings:add-app', async (_event, entry) => {
    const name = entry && typeof entry.name === 'string' ? entry.name.trim() : '';
    const appPath = entry && typeof entry.path === 'string' ? entry.path.trim() : '';
    if (!name || !appPath) {
      throw new Error('Both name and path are required.');
    }

    const config = readConfig();
    const apps = normalizeArcEntries(config.apps);
    if (apps.length >= MAX_TOTAL_ITEMS) {
      throw new Error(`Maximum limit of ${MAX_TOTAL_ITEMS} items reached (5 + 7 + 9).`);
    }

    const counts = { 1: 0, 2: 0, 3: 0 };
    apps.forEach((item) => {
      counts[item.arc] += 1;
    });

    const requestedArc = Number(entry && entry.arc);
    const targetArc = [1, 2, 3].includes(requestedArc)
      ? requestedArc
      : [1, 2, 3].find((a) => counts[a] < ARC_LIMITS[a]);

    if (!targetArc || counts[targetArc] >= ARC_LIMITS[targetArc]) {
      throw new Error(`Arc ${targetArc || ''} is full (max ${ARC_LIMITS[targetArc] || 0}).`);
    }

    const type = entry.type === 'folder' || isDirectoryPath(appPath) ? 'folder' : 'app';
    apps.push({ name, path: appPath, arc: targetArc, type });

    updateConfig((existing) => ({ ...existing, apps }));
    notifyAppsUpdated();
    return getAppsWithIcons();
  });

  ipcMain.handle('settings:delete-app', async (_event, index) => {
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0) {
      return getAppsWithIcons();
    }

    updateConfig((existing) => {
      const apps = normalizeArcEntries(Array.isArray(existing.apps) ? existing.apps : []);
      if (index < apps.length) {
        apps.splice(index, 1);
      }
      return { ...existing, apps };
    });

    notifyAppsUpdated();
    return getAppsWithIcons();
  });

  ipcMain.handle('settings:set-position-preset', (_event, corner) => {
    return bubbleWin.setPositionPreset(corner);
  });

  ipcMain.handle('settings:set-position-coords', (_event, coords) => {
    const x = Number(coords && coords.x);
    const y = Number(coords && coords.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return bubbleWin.getPositionState();
    }
    return bubbleWin.applyBubblePosition(x, y);
  });

  ipcMain.handle('settings:set-launch-on-startup', (_event, enabled) => {
    return settingsWin.setLaunchOnStartup(Boolean(enabled));
  });
}

module.exports = {
  registerIpcHandlers,
};
