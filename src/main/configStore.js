const fs = require('fs');
const { CONFIG_PATH, ARC_LIMITS, MAX_TOTAL_ITEMS } = require('./constants');

/**
 * Read config.json safely, returning defaults if missing or malformed.
 */
function readConfig() {
  try {
    const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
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
    let existing = {};
    if (fs.existsSync(CONFIG_PATH)) {
      existing = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    }
    const updated = mutator(existing) || existing;
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(updated, null, 2) + '\n', 'utf8');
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
  readConfig,
  updateConfig,
  savePositionToConfig,
  isDirectoryPath,
  normalizeArcEntries,
  getHighestActiveArc,
};
