const { contextBridge, ipcRenderer } = require('electron');

// Expose a minimal, safe API to the renderer process
contextBridge.exposeInMainWorld('deshOrbit', {
  // Dragging the bubble window
  startDrag: () => ipcRenderer.send('drag:start'),
  moveDrag: () => ipcRenderer.send('drag:move'),
  endDrag: () => ipcRenderer.send('drag:end'),

  // Expanding and collapsing the radial menu window
  expandMenu: () => ipcRenderer.invoke('menu:expand'),
  notifyStartCollapse: () => ipcRenderer.send('menu:start-collapse'),
  collapseBounds: () => ipcRenderer.invoke('menu:collapse-bounds'),

  // App list, icons, and launching
  getApps: () => ipcRenderer.invoke('apps:get'),
  getAppearance: () => ipcRenderer.invoke('appearance:get'),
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
  reorderApps: (apps) => ipcRenderer.invoke('settings:reorder-apps', apps),
  resetApps: () => ipcRenderer.invoke('settings:reset-apps'),
  setPositionPreset: (corner) => ipcRenderer.invoke('settings:set-position-preset', corner),
  setLaunchOnStartup: (enabled) => ipcRenderer.invoke('settings:set-launch-on-startup', enabled),
  setAppearance: (patch) => ipcRenderer.invoke('settings:set-appearance', patch),
  minimizeSettings: () => ipcRenderer.invoke('settings:minimize'),
  closeSettings: () => ipcRenderer.invoke('settings:close'),

  // Quick tools
  openToolWindow: (tab) => ipcRenderer.invoke('tools:open', tab),
  closeToolWindow: () => ipcRenderer.invoke('tools:close'),
  launchSnippingTool: () => ipcRenderer.invoke('tools:launch-snip'),
  launchCalculator: () => ipcRenderer.invoke('tools:launch-calculator'),

  // System audio & network controllers
  getAudioMuteState: () => ipcRenderer.invoke('system:audio-get-mute'),
  toggleAudioMute: () => ipcRenderer.invoke('system:audio-toggle-mute'),
  getDoNotDisturbState: () => ipcRenderer.invoke('system:dnd-get'),
  toggleDoNotDisturb: () => ipcRenderer.invoke('system:dnd-toggle'),
  getNetworkAdapters: () => ipcRenderer.invoke('system:network-list'),
  toggleNetworkAdapter: (name, enable) =>
    ipcRenderer.invoke('system:network-toggle', { name, enable }),

  // Clipboard history
  getClipboardHistory: () => ipcRenderer.invoke('clipboard:get'),
  copyClipboardItem: (text) => ipcRenderer.invoke('clipboard:copy', text),
  deleteClipboardItem: (id) => ipcRenderer.invoke('clipboard:delete', id),
  clearClipboardHistory: () => ipcRenderer.invoke('clipboard:clear'),

  // Events from the main process
  onForceExpand: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('menu:force-expand', handler);
    return () => ipcRenderer.removeListener('menu:force-expand', handler);
  },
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
  onClipboardUpdated: (callback) => {
    const handler = (_event, history) => callback(history);
    ipcRenderer.on('clipboard:updated', handler);
    return () => ipcRenderer.removeListener('clipboard:updated', handler);
  },
  onToolTabSwitch: (callback) => {
    const handler = (_event, tab) => callback(tab);
    ipcRenderer.on('tools:switch-tab', handler);
    return () => ipcRenderer.removeListener('tools:switch-tab', handler);
  },
  onAppearanceUpdated: (callback) => {
    const handler = (_event, appearance) => callback(appearance);
    ipcRenderer.on('appearance:updated', handler);
    return () => ipcRenderer.removeListener('appearance:updated', handler);
  },
});
