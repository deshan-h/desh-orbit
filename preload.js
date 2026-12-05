const { contextBridge, ipcRenderer } = require('electron');

// Expose a minimal, safe API to the renderer process
contextBridge.exposeInMainWorld('deshOrbit', {
  // Dragging the bubble window
  startDrag: () => ipcRenderer.send('drag:start'),
  moveDrag: () => ipcRenderer.send('drag:move'),
  endDrag: () => ipcRenderer.send('drag:end'),

  // Expanding and collapsing the radial menu window
  expandMenu: () => ipcRenderer.invoke('menu:expand'),
  collapseBounds: () => ipcRenderer.invoke('menu:collapse-bounds'),

  // App list, icons, and launching
  getApps: () => ipcRenderer.invoke('apps:get'),
  launchApp: (appPath) => ipcRenderer.invoke('app:launch', appPath),
  openExternal: (url) => ipcRenderer.invoke('app:open-external', url),

  // Settings management
  getSettingsState: () => ipcRenderer.invoke('settings:get-state'),
  getWindowsApps: (forceRefresh) => ipcRenderer.invoke('settings:get-windows-apps', forceRefresh),
  getFrequentFolders: () => ipcRenderer.invoke('settings:get-frequent-folders'),
  getAppIcons: (paths) => ipcRenderer.invoke('settings:get-app-icons', paths),
  browseAppFile: () => ipcRenderer.invoke('settings:browse-app'),
  browseFolder: () => ipcRenderer.invoke('settings:browse-folder'),
  addApp: (appEntry) => ipcRenderer.invoke('settings:add-app', appEntry),
  deleteApp: (index) => ipcRenderer.invoke('settings:delete-app', index),
  setPositionPreset: (corner) => ipcRenderer.invoke('settings:set-position-preset', corner),
  setPositionCoords: (coords) => ipcRenderer.invoke('settings:set-position-coords', coords),
  setLaunchOnStartup: (enabled) => ipcRenderer.invoke('settings:set-launch-on-startup', enabled),

  // Events from the main process
  onForceCollapse: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('menu:force-collapse', handler);
    return () => ipcRenderer.removeListener('menu:force-collapse', handler);
  },
  onResetMenu: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('menu:reset', handler);
    return () => ipcRenderer.removeListener('menu:reset', handler);
  },
  onAppsUpdated: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('apps:updated', handler);
    return () => ipcRenderer.removeListener('apps:updated', handler);
  },
  onPositionUpdated: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('position:updated', handler);
    return () => ipcRenderer.removeListener('position:updated', handler);
  },
});
