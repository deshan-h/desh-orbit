const { app } = require('electron');
const { registerIpcHandlers } = require('./src/main/ipcHandlers');
const { createBubbleWindow, cancelSnapAnimation } = require('./src/main/bubbleWindow');
const { createTray } = require('./src/main/tray');
const { stopShellIconWorker } = require('./src/main/shellIconWorker');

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
