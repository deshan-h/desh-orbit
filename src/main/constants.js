const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');

const HUB_SHORTCUTS = [
  {
    id: 'this-pc',
    name: 'This PC',
    path: 'shell:MyComputerFolder',
  },
  {
    id: 'control-panel',
    name: 'Control Panel',
    path: 'shell:AppsFolder\\Microsoft.Windows.ControlPanel',
  },
  {
    id: 'sticky-notes',
    name: 'Sticky Notes',
    path: 'shell:AppsFolder\\Microsoft.MicrosoftStickyNotes_8wekyb3d8bbwe!App',
  },
];

const DEFAULT_APPS = [
  ...HUB_SHORTCUTS.map((item) => ({
    id: item.id,
    name: item.name,
    path: item.path,
    arc: 0,
    type: 'app',
  })),
  {
    name: 'Notepad',
    path: 'C:\\Windows\\System32\\notepad.exe',
    arc: 1,
    type: 'app',
  },
  {
    name: 'Calculator',
    path: 'C:\\Windows\\System32\\calc.exe',
    arc: 1,
    type: 'app',
  },
  {
    name: 'File Explorer',
    path: 'C:\\Windows\\explorer.exe',
    arc: 1,
    type: 'app',
  },
  {
    name: 'Command Prompt',
    path: 'C:\\Windows\\System32\\cmd.exe',
    arc: 1,
    type: 'app',
  },
];

module.exports = {
  APP_NAME: 'DESH Orbit',
  ROOT_DIR,
  DEFAULT_CONFIG_PATH: path.join(ROOT_DIR, 'config.json'),
  PRELOAD_PATH: path.join(ROOT_DIR, 'preload.js'),
  RENDERER_DIR: path.join(ROOT_DIR, 'renderer'),
  APP_ICON_PATH: path.join(ROOT_DIR, 'build', 'icon.ico'),

  // Bubble window dimensions & screen corner margins
  BUBBLE_SIZE: 50,
  BUBBLE_SLOT_PADDING: 8,
  DEFAULT_BUBBLE_DIAMETER: 42,
  MIN_BUBBLE_DIAMETER: 32,
  MAX_BUBBLE_DIAMETER: 56,
  BUBBLE_MARGIN: 30,
  SCREEN_EDGE_MARGIN: 12,
  MIN_EDGE_MARGIN: 0,
  MAX_EDGE_MARGIN: 60,

  // Concentric radial arc capacities (Inner 3 + 1st 4 + 2nd 6 = 13 max)
  ARC_LIMITS: { 0: 3, 1: 4, 2: 6 },
  MAX_TOTAL_ITEMS: 13,
  ARC_OUTER_RADIUS_BY_ARCS: {
    1: 100,
    2: 154,
  },
  EXPANDED_SIZE_BY_ARCS: {
    1: 300,
    2: 320,
  },

  VALID_THEMES: ['cyan', 'emerald', 'violet', 'amber'],
  DEFAULT_APPEARANCE: {
    theme: 'cyan',
    autoFade: true,
    edgeMargin: 12,
    bubbleSize: 42,
  },

  HUB_SHORTCUTS,
  DEFAULT_APPS,
};
