const { app, globalShortcut } = require('electron');
const { registerIpcHandlers } = require('./src/main/ipcHandlers');
const {
  isMenuExpanded,
  createBubbleWindow,
  getBubbleWindow,
  cancelSnapAnimation,
} = require('./src/main/bubbleWindow');
const { createTray } = require('./src/main/tray');
const { prewarmToolWindow, destroyToolWindow } = require('./src/main/toolWindow');
const { ensureShellIconWorker, stopShellIconWorker } = require('./src/main/shellIconWorker');
const { prewarmAudioWorker, stopAudioWorker } = require('./src/main/systemTools');
const { stopClipboardWatcher } = require('./src/main/toolsStore');

const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const win = getBubbleWindow();
    if (win && !win.isDestroyed()) {
      if (!win.isVisible()) win.show();
      win.focus();
    }
  });

  app.whenReady().then(() => {
    registerIpcHandlers();
    createBubbleWindow();
    createTray();

    // Pre-warm hidden tool window & background workers for zero-lag first interaction
    prewarmToolWindow();
    ensureShellIconWorker();
    prewarmAudioWorker();

    const toggleBubbleMenu = () => {
      const win = getBubbleWindow();
      if (!win || win.isDestroyed()) return;
      if (!win.isVisible()) win.show();
      win.webContents.send(isMenuExpanded() ? 'menu:force-collapse' : 'menu:force-expand');
    };

    if (!globalShortcut.register('CommandOrControl+Shift+D', toggleBubbleMenu)) {
      globalShortcut.register('Alt+Shift+O', toggleBubbleMenu);
    }

    if (process.argv.includes('--open-settings')) {
      const { openSettingsWindow } = require('./src/main/settingsWindow');
      openSettingsWindow();
    }
  });

  // Keep running in the system tray if all windows are closed unexpectedly
  app.on('window-all-closed', (event) => {
    event.preventDefault();
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    cancelSnapAnimation();
    stopClipboardWatcher();
    stopShellIconWorker();
    stopAudioWorker();
    destroyToolWindow();
  });
}
