const { app } = require('electron');
const { registerIpcHandlers } = require('./src/main/ipcHandlers');
const {
  createBubbleWindow,
  getBubbleWindow,
  cancelSnapAnimation,
} = require('./src/main/bubbleWindow');
const { createTray } = require('./src/main/tray');
const { stopShellIconWorker } = require('./src/main/shellIconWorker');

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
  });

  // Keep running in the system tray if all windows are closed unexpectedly
  app.on('window-all-closed', (event) => {
    event.preventDefault();
  });

  app.on('will-quit', () => {
    cancelSnapAnimation();
    stopShellIconWorker();
  });
}
