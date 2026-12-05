const { app } = require('electron');
const fs = require('fs');
const path = require('path');
const { DEFAULT_CONFIG_PATH, ARC_LIMITS, MAX_TOTAL_ITEMS } = require('./constants');

/**
 * Resolve writable config path: %AppData%\desh-orbit\config.json when packaged,
 * or project root config.json during development.
 */
function getConfigPath() {
  if (app && app.isPackaged) {
    return path.join(app.getPath('userData'), 'config.json');
  }
  return DEFAULT_CONFIG_PATH;
}

/**
 * Seed userData/config.json from the bundled default config on first packaged launch.
 */
function ensureConfigFile() {
  const targetPath = getConfigPath();
  if (fs.existsSync(targetPath)) return targetPath;

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  if (targetPath !== DEFAULT_CONFIG_PATH && fs.existsSync(DEFAULT_CONFIG_PATH)) {
    fs.copyFileSync(DEFAULT_CONFIG_PATH, targetPath);
  } else {
    fs.writeFileSync(
      targetPath,
      JSON.stringify({ position: null, apps: [] }, null, 2) + '\n',
      'utf8'
    );
  }
  return targetPath;
}

/**
 * Read config.json safely, returning defaults if missing or malformed.
 */
function readConfig() {
  try {
    const configPath = ensureConfigFile();
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      position: parsed && typeof parsed.position === 'object' ? parsed.position : null,
      apps: Array.isArray(parsed && parsed.apps) ? parsed.apps : [],
    };
  } catch (err) {
    console.error('Failed to read config.json:', err);
    return { position: null, apps: [] };
  }
}

/**
 * Safely read, transform, and persist config.json while preserving existing fields.
 */
function updateConfig(mutator) {
  try {
    const configPath = ensureConfigFile();
    let existing = {};
    if (fs.existsSync(configPath)) {
      existing = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    }
    const updated = mutator(existing) || existing;
    fs.writeFileSync(configPath, JSON.stringify(updated, null, 2) + '\n', 'utf8');
  } catch (err) {
    console.error('Failed to update config.json:', err);
  }
}

function savePositionToConfig(pos) {
  updateConfig((existing) => ({
    ...existing,
    position: { x: Math.round(pos.x), y: Math.round(pos.y) },
  }));
}

/**
 * Check if a filesystem path points to an existing directory.
 */
function isDirectoryPath(targetPath) {
  if (!targetPath || /^shell:/i.test(targetPath)) return false;
  try {
    return fs.existsSync(targetPath) && fs.statSync(targetPath).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Normalize app/folder entries with explicit arc (1..3) and type ('app' | 'folder').
 */
function normalizeArcEntries(rawApps) {
  const counts = { 1: 0, 2: 0, 3: 0 };
  const result = [];

  for (const raw of rawApps) {
    if (!raw || result.length >= MAX_TOTAL_ITEMS) break;
    const name = raw.name ? String(raw.name) : 'App';
    const appPath = raw.path ? String(raw.path) : '';

    let arc = Number(raw.arc);
    if (![1, 2, 3].includes(arc)) {
      if (counts[1] < ARC_LIMITS[1]) arc = 1;
      else if (counts[2] < ARC_LIMITS[2]) arc = 2;
      else arc = 3;
    }

    if (counts[arc] >= ARC_LIMITS[arc]) {
      const fallbackArc = [1, 2, 3].find((a) => counts[a] < ARC_LIMITS[a]);
      if (!fallbackArc) break;
      arc = fallbackArc;
    }

    counts[arc] += 1;
    const type = raw.type === 'folder' || isDirectoryPath(appPath) ? 'folder' : 'app';
    result.push({ name, path: appPath, arc, type });
  }

  return result;
}

/**
 * Determine the highest non-empty arc (1..3) to size the expanded window.
 */
function getHighestActiveArc(rawApps) {
  const entries = normalizeArcEntries(rawApps);
  let highest = 1;
  for (const item of entries) {
    if (item.arc > highest) highest = item.arc;
  }
  return highest;
}

module.exports = {
  getConfigPath,
  ensureConfigFile,
  readConfig,
  updateConfig,
  savePositionToConfig,
  isDirectoryPath,
  normalizeArcEntries,
  getHighestActiveArc,
};
