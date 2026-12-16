const { app } = require('electron');
const fs = require('fs');
const path = require('path');
const {
  DEFAULT_CONFIG_PATH,
  ARC_LIMITS,
  MAX_TOTAL_ITEMS,
  MIN_EDGE_MARGIN,
  MAX_EDGE_MARGIN,
  MIN_BUBBLE_DIAMETER,
  MAX_BUBBLE_DIAMETER,
  VALID_THEMES,
  DEFAULT_APPEARANCE,
  HUB_SHORTCUTS,
} = require('./constants');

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

function normalizeAppearance(rawAppearance) {
  const theme =
    rawAppearance && VALID_THEMES.includes(rawAppearance.theme)
      ? rawAppearance.theme
      : DEFAULT_APPEARANCE.theme;
  const autoFade =
    rawAppearance && typeof rawAppearance.autoFade === 'boolean'
      ? rawAppearance.autoFade
      : DEFAULT_APPEARANCE.autoFade;
  const rawMargin = Number(rawAppearance && rawAppearance.edgeMargin);
  const edgeMargin = Number.isFinite(rawMargin)
    ? Math.max(MIN_EDGE_MARGIN, Math.min(MAX_EDGE_MARGIN, Math.round(rawMargin)))
    : DEFAULT_APPEARANCE.edgeMargin;
  const rawSize = Number(rawAppearance && rawAppearance.bubbleSize);
  const bubbleSize = Number.isFinite(rawSize)
    ? Math.max(MIN_BUBBLE_DIAMETER, Math.min(MAX_BUBBLE_DIAMETER, Math.round(rawSize)))
    : DEFAULT_APPEARANCE.bubbleSize;
  return { theme, autoFade, edgeMargin, bubbleSize };
}

let cachedConfig = null;

function cloneConfig(cfg) {
  return {
    position: cfg.position ? { ...cfg.position } : null,
    apps: Array.isArray(cfg.apps) ? cfg.apps.map((entry) => ({ ...entry })) : [],
    appearance: { ...cfg.appearance },
    innerInitialized: Boolean(cfg.innerInitialized),
  };
}

function parseConfigFromDisk(raw) {
  const parsed = JSON.parse(raw);
  const rawApps = Array.isArray(parsed && parsed.apps) ? parsed.apps : [];
  const hasInnerArc = rawApps.some((item) => Number(item && item.arc) === 0);
  const apps =
    !parsed?.innerInitialized && !hasInnerArc
      ? [
          ...HUB_SHORTCUTS.map((item) => ({
            id: item.id,
            name: item.name,
            path: item.path,
            arc: 0,
            type: 'app',
          })),
          ...rawApps,
        ]
      : rawApps;
  return {
    position: parsed && typeof parsed.position === 'object' && parsed.position ? parsed.position : null,
    apps,
    appearance: normalizeAppearance(parsed && parsed.appearance),
    innerInitialized: Boolean(parsed && parsed.innerInitialized),
  };
}

/**
 * Read config.json with in-memory caching, returning defaults if missing or malformed.
 */
function readConfig() {
  if (cachedConfig) return cloneConfig(cachedConfig);
  try {
    const configPath = ensureConfigFile();
    const raw = fs.readFileSync(configPath, 'utf8');
    cachedConfig = parseConfigFromDisk(raw);
    return cloneConfig(cachedConfig);
  } catch (err) {
    console.error('Failed to read config.json:', err);
    return { position: null, apps: [], appearance: { ...DEFAULT_APPEARANCE }, innerInitialized: false };
  }
}

/**
 * Safely transform, persist to disk, and refresh the in-memory config cache.
 */
function updateConfig(mutator) {
  try {
    const configPath = ensureConfigFile();
    let existing = cachedConfig ? cloneConfig(cachedConfig) : {};
    if (!cachedConfig && fs.existsSync(configPath)) {
      existing = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    }
    const updated = mutator(existing) || existing;
    fs.writeFileSync(configPath, JSON.stringify(updated, null, 2) + '\n', 'utf8');
    cachedConfig = {
      position: updated.position && typeof updated.position === 'object' ? updated.position : null,
      apps: Array.isArray(updated.apps) ? updated.apps.map((entry) => ({ ...entry })) : [],
      appearance: normalizeAppearance(updated.appearance),
      innerInitialized: Boolean(updated.innerInitialized),
    };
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
 * Normalize app/folder entries with explicit arc (0=inner, 1=1st, 2=2nd) and type ('app' | 'folder').
 */
function normalizeArcEntries(rawApps) {
  const counts = { 0: 0, 1: 0, 2: 0 };
  const result = [];
  const fallbackOrder = [1, 2, 0];

  for (const raw of rawApps) {
    if (!raw || result.length >= MAX_TOTAL_ITEMS) break;
    const name = raw.name ? String(raw.name) : 'App';
    const appPath = raw.path ? String(raw.path) : '';

    let arc = Number(raw.arc);
    if (![0, 1, 2].includes(arc)) {
      arc = fallbackOrder.find((a) => counts[a] < ARC_LIMITS[a]) ?? 1;
    }

    if (counts[arc] >= ARC_LIMITS[arc]) {
      const fallbackArc = fallbackOrder.find((a) => counts[a] < ARC_LIMITS[a]);
      if (fallbackArc === undefined) break;
      arc = fallbackArc;
    }

    counts[arc] += 1;
    const type = raw.type === 'folder' || isDirectoryPath(appPath) ? 'folder' : 'app';
    const normalizedEntry = { name, path: appPath, arc, type };
    if (typeof raw.id === 'string' && raw.id) {
      normalizedEntry.id = raw.id;
    }
    result.push(normalizedEntry);
  }

  return result;
}

/**
 * Determine the highest non-empty outer arc (1..2) to size the expanded window.
 */
function getHighestActiveArc(rawApps) {
  const entries = normalizeArcEntries(rawApps);
  return entries.some((item) => item.arc === 2) ? 2 : 1;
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
  normalizeAppearance,
};
