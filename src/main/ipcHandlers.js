const { ipcMain, shell, dialog, BrowserWindow } = require('electron');
const { execFile } = require('child_process');
const path = require('path');
const { ARC_LIMITS, MAX_TOTAL_ITEMS, DEFAULT_APPS } = require('./constants');
const {
  readConfig,
  updateConfig,
  isDirectoryPath,
  normalizeArcEntries,
  normalizeAppearance,
} = require('./configStore');
const { getFileIconDataUrl, getAppsWithIcons } = require('./shellIconWorker');
const { discoverWindowsApps, discoverFrequentFolders } = require('./windowsDiscovery');
const bubbleWin = require('./bubbleWindow');
const settingsWin = require('./settingsWindow');
const toolWin = require('./toolWindow');
const toolsStore = require('./toolsStore');
const systemTools = require('./systemTools');

function notifyAppsUpdated() {
  const mainWindow = bubbleWin.getBubbleWindow();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('apps:updated');
  }
}

function notifyAppearanceUpdated(appearance) {
  const mainWindow = bubbleWin.getBubbleWindow();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('appearance:updated', appearance);
  }
  toolWin.sendToToolWindow('appearance:updated', appearance);
  settingsWin.sendToSettings('appearance:updated', appearance);
}

function getDialogParent() {
  const settingsWindow = settingsWin.getSettingsWindow();
  if (settingsWindow && !settingsWindow.isDestroyed()) return settingsWindow;
  return bubbleWin.getBubbleWindow();
}

function registerIpcHandlers() {
  let blurCheckTimer = null;

  function scheduleOutsideBlurCheck() {
    if (blurCheckTimer) clearTimeout(blurCheckTimer);
    blurCheckTimer = setTimeout(async () => {
      blurCheckTimer = null;
      const mainWin = bubbleWin.getBubbleWindow();
      const mainFocused = Boolean(mainWin && !mainWin.isDestroyed() && mainWin.isFocused());
      const toolFocused = toolWin.isToolWindowFocused();
      if (mainFocused || toolFocused) return;

      // Neither the bubble overlay nor the tool box is focused -> close both
      await toolWin.saveAndCloseToolWindow();
      if (bubbleWin.isMenuExpanded() && mainWin && !mainWin.isDestroyed()) {
        mainWin.webContents.send('menu:force-collapse');
      }
    }, 90);
  }

  bubbleWin.setPositionChangeListener((posState) => {
    settingsWin.sendToSettings('position:updated', posState);
  });
  bubbleWin.setBlurListener(scheduleOutsideBlurCheck);
  toolWin.setBlurListener(scheduleOutsideBlurCheck);

  toolsStore.startClipboardWatcher((history) => {
    toolWin.sendToToolWindow('clipboard:updated', history);
  });

  ipcMain.on('drag:start', () => bubbleWin.startDrag());
  ipcMain.on('drag:move', () => bubbleWin.moveDrag());
  ipcMain.on('drag:end', () => bubbleWin.endDrag());

  ipcMain.handle('menu:expand', () => {
    const layout = bubbleWin.expandMenu();
    if (layout) {
      toolWin.openToolWindow('clipboard', { layout, focus: false });
    }
    return layout;
  });

  ipcMain.on('menu:start-collapse', () => {
    toolWin.saveAndCloseToolWindow();
  });

  ipcMain.handle('menu:collapse-bounds', async () => {
    await toolWin.saveAndCloseToolWindow();
    bubbleWin.collapseMenuBounds();
  });

  ipcMain.handle('apps:get', () => getAppsWithIcons());
  ipcMain.handle('appearance:get', () => readConfig().appearance);

  ipcMain.handle('app:launch', async (_event, appPath) => {
    if (!appPath || typeof appPath !== 'string') {
      return 'Invalid application path';
    }
    const errorMsg = await shell.openPath(appPath);
    if (errorMsg) {
      if (/^shell:/i.test(appPath)) {
        execFile('explorer.exe', [appPath], { windowsHide: true }, (err) => {
          if (err) console.error(`Failed to launch "${appPath}":`, err);
        });
        return '';
      }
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
    appearance: readConfig().appearance,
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
      title: 'Select Folder',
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
      throw new Error(`Maximum limit of ${MAX_TOTAL_ITEMS} items reached (3 + 4 + 6).`);
    }

    const counts = { 0: 0, 1: 0, 2: 0 };
    apps.forEach((item) => {
      counts[item.arc] += 1;
    });

    const requestedArc = Number(entry && entry.arc);
    const hasRequested = entry && entry.arc !== null && entry.arc !== undefined && entry.arc !== '';
    const targetArc =
      hasRequested && [0, 1, 2].includes(requestedArc)
        ? requestedArc
        : [1, 2, 0].find((a) => counts[a] < ARC_LIMITS[a]);

    if (targetArc === undefined || counts[targetArc] >= ARC_LIMITS[targetArc]) {
      throw new Error(`Arc is full (max ${ARC_LIMITS[targetArc] || 0}).`);
    }

    const type = entry.type === 'folder' || isDirectoryPath(appPath) ? 'folder' : 'app';
    apps.push({ name, path: appPath, arc: targetArc, type });

    updateConfig((existing) => ({ ...existing, apps, innerInitialized: true }));
    notifyAppsUpdated();
    return getAppsWithIcons();
  });

  ipcMain.handle('settings:delete-app', async (_event, index) => {
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0) {
      return getAppsWithIcons();
    }

    const seedBase = readConfig().apps;
    updateConfig((existing) => {
      const apps = normalizeArcEntries(seedBase);
      if (index < apps.length) {
        apps.splice(index, 1);
      }
      return { ...existing, apps, innerInitialized: true };
    });

    notifyAppsUpdated();
    return getAppsWithIcons();
  });

  ipcMain.handle('settings:reorder-apps', async (_event, nextApps) => {
    if (!Array.isArray(nextApps)) {
      return getAppsWithIcons();
    }

    const normalized = normalizeArcEntries(nextApps);
    updateConfig((existing) => ({
      ...existing,
      apps: normalized,
      innerInitialized: true,
    }));

    notifyAppsUpdated();
    return getAppsWithIcons();
  });

  ipcMain.handle('settings:reset-apps', async () => {
    const apps = DEFAULT_APPS.map((entry) => ({ ...entry }));
    updateConfig((existing) => ({
      ...existing,
      apps,
      innerInitialized: true,
    }));

    notifyAppsUpdated();
    return getAppsWithIcons();
  });

  ipcMain.handle('settings:set-position-preset', (_event, corner) => {
    return bubbleWin.setPositionPreset(corner);
  });

  ipcMain.handle('settings:set-launch-on-startup', (_event, enabled) => {
    return settingsWin.setLaunchOnStartup(Boolean(enabled));
  });

  ipcMain.handle('settings:set-appearance', (_event, patch) => {
    const prev = readConfig().appearance;
    let nextAppearance = prev;
    updateConfig((existing) => {
      const current = normalizeAppearance(existing && existing.appearance);
      nextAppearance = normalizeAppearance({
        ...current,
        ...(patch && typeof patch === 'object' ? patch : {}),
      });
      return { ...existing, appearance: nextAppearance };
    });
    notifyAppearanceUpdated(nextAppearance);
    if (nextAppearance.edgeMargin !== prev.edgeMargin || nextAppearance.bubbleSize !== prev.bubbleSize) {
      bubbleWin.reapplyCornerDistance();
    }
    return nextAppearance;
  });

  ipcMain.handle('settings:minimize', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win && !win.isDestroyed()) win.minimize();
  });

  ipcMain.handle('settings:close', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win && !win.isDestroyed()) win.close();
  });

  async function collapseAllForExternalAction() {
    await toolWin.saveAndCloseToolWindow();
    const mainWin = bubbleWin.getBubbleWindow();
    if (bubbleWin.isMenuExpanded() && mainWin && !mainWin.isDestroyed()) {
      mainWin.webContents.send('menu:force-collapse');
    }
  }

  async function launchAfterCollapse(launcher) {
    await collapseAllForExternalAction();
    setTimeout(launcher, 40);
    return true;
  }

  const QUICK_LAUNCH_TARGETS = {
    snip: { type: 'external', target: 'ms-screenclip:', label: 'Snipping Tool' },
    calc: { type: 'path', target: 'C:\\Windows\\System32\\calc.exe', label: 'Calculator' },
    'control-panel': {
      type: 'path',
      target: 'C:\\Windows\\System32\\control.exe',
      label: 'Control Panel',
    },
    programs: {
      type: 'exec',
      command: 'control.exe',
      args: ['appwiz.cpl'],
      label: 'Programs and Features',
    },
  };

  // Quick tools: popover window, system toggles, and Windows utility launchers
  ipcMain.handle('tools:open', (_event, tab) => toolWin.openToolWindow(tab, { focus: true }));
  ipcMain.handle('tools:close', () => toolWin.closeToolWindow());
  ipcMain.handle('tools:launch', (_event, toolId) => {
    const spec = QUICK_LAUNCH_TARGETS[toolId];
    if (!spec) return false;
    return launchAfterCollapse(() => {
      if (spec.type === 'external') {
        shell.openExternal(spec.target).catch((err) => {
          console.error(`Failed to launch ${spec.label}:`, err);
        });
      } else if (spec.type === 'path') {
        shell.openPath(spec.target).then((errMsg) => {
          if (errMsg) console.error(`Failed to launch ${spec.label}:`, errMsg);
        });
      } else if (spec.type === 'exec') {
        execFile(spec.command, spec.args, { windowsHide: true }, (err) => {
          if (err) console.error(`Failed to launch ${spec.label}:`, err);
        });
      }
    });
  });

  ipcMain.handle('system:audio-get-mute', () => systemTools.getAudioMuteState());
  ipcMain.handle('system:audio-toggle-mute', () => systemTools.toggleAudioMute());
  ipcMain.handle('system:dnd-get', () => systemTools.getDoNotDisturbState());
  ipcMain.handle('system:dnd-toggle', () => systemTools.toggleDoNotDisturb());
  ipcMain.handle('system:network-list', () => systemTools.getNetworkAdapters());
  ipcMain.handle('system:network-toggle', (_event, payload) => {
    const name = payload && typeof payload.name === 'string' ? payload.name : '';
    const enable = Boolean(payload && payload.enable);
    return systemTools.setNetworkAdapterEnabled(name, enable);
  });

  ipcMain.handle('clipboard:get', () => toolsStore.getClipboardHistory());
  ipcMain.handle('clipboard:copy', (_event, text) => toolsStore.copyClipboardItem(text));
  ipcMain.handle('clipboard:delete', (_event, id) => toolsStore.deleteClipboardItem(id));
  ipcMain.handle('clipboard:clear', () => toolsStore.clearClipboardHistory());
}

module.exports = {
  registerIpcHandlers,
};
