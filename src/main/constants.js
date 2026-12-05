const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');

module.exports = {
  APP_NAME: 'DESH Orbit',
  ROOT_DIR,
  DEFAULT_CONFIG_PATH: path.join(ROOT_DIR, 'config.json'),
  PRELOAD_PATH: path.join(ROOT_DIR, 'preload.js'),
  RENDERER_DIR: path.join(ROOT_DIR, 'renderer'),
  APP_ICON_PATH: path.join(ROOT_DIR, 'build', 'icon.ico'),

  // Bubble window dimensions & screen corner margins
  BUBBLE_SIZE: 64,
  BUBBLE_MARGIN: 24,
  SCREEN_EDGE_MARGIN: 28,

  // Concentric radial arc capacities (5 + 7 + 9 = 21 max)
  ARC_LIMITS: { 1: 5, 2: 7, 3: 9 },
  MAX_TOTAL_ITEMS: 21,
  EXPANDED_SIZE_BY_ARCS: {
    1: 300,
    2: 320,
    3: 360,
  },
};
