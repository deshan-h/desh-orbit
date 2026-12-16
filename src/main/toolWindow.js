const { BrowserWindow, screen } = require('electron');
const path = require('path');
const { APP_NAME, PRELOAD_PATH, RENDERER_DIR } = require('./constants');
const { getPositionState, getCornerLayout, getSlotSize } = require('./bubbleWindow');
const { readConfig, getHighestActiveArc } = require('./configStore');

const TOOL_WIDTH = 314;
const TOOL_HEIGHT = 274;
const TOOL_GAP = 10;

const VALID_TOOL_TABS = ['clipboard', 'network'];

let toolWindow = null;
let toolReady = false;
let pendingOpen = null;
let activeTab = 'clipboard';
let onBlurListener = null;

function setBlurListener(listener) {
  onBlurListener = listener;
}

/**
 * Compute anchored screen coordinates for the tool box right beside the expanded radial menu.
 */
function computeToolBounds(layoutOverride) {
  const pos = getPositionState();
  const layout =
    layoutOverride ||
    getCornerLayout(pos.x, pos.y, getHighestActiveArc(readConfig().apps));

  const slotSize = getSlotSize();
  const { workArea } = screen.getDisplayNearestPoint({
    x: Math.round(pos.x + slotSize / 2),
    y: Math.round(pos.y + slotSize / 2),
  });

  const expandedX = pos.x - layout.bubbleOffsetX;
  const expandedWidth = layout.expandedWidth || layout.expandedSize;
  const rawX = layout.isLeft
    ? expandedX + expandedWidth + TOOL_GAP
    : expandedX - TOOL_WIDTH - TOOL_GAP;
  const rawY = layout.isTop ? pos.y : pos.y + slotSize - TOOL_HEIGHT;

  const x = Math.max(workArea.x + 8, Math.min(rawX, workArea.x + workArea.width - TOOL_WIDTH - 8));
  const y = Math.max(workArea.y + 8, Math.min(rawY, workArea.y + workArea.height - TOOL_HEIGHT - 8));

  return { x: Math.round(x), y: Math.round(y), width: TOOL_WIDTH, height: TOOL_HEIGHT };
}

function createHiddenToolWindow() {
  if (toolWindow && !toolWindow.isDestroyed()) return toolWindow;

  const bounds = computeToolBounds();
  toolReady = false;

  toolWindow = new BrowserWindow({
    title: `${APP_NAME} — Quick Tools`,
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  toolWindow.setAlwaysOnTop(true, 'floating');
  toolWindow.loadFile(path.join(RENDERER_DIR, 'tools.html'), { query: { tab: activeTab } });

  toolWindow.once('ready-to-show', () => {
    toolReady = true;
    if (!toolWindow || toolWindow.isDestroyed() || !pendingOpen) return;
    const req = pendingOpen;
    pendingOpen = null;
    toolWindow.setBounds(req.bounds);
    toolWindow.webContents.send('tools:switch-tab', req.tab);
    if (req.focus) {
      toolWindow.show();
      toolWindow.focus();
    } else {
      toolWindow.showInactive();
    }
  });

  toolWindow.on('blur', () => {
    if (onBlurListener) onBlurListener();
  });

  toolWindow.on('closed', () => {
    toolWindow = null;
    toolReady = false;
    pendingOpen = null;
  });

  return toolWindow;
}

function prewarmToolWindow() {
  createHiddenToolWindow();
}

function isToolWindowOpen() {
  return Boolean(toolWindow && !toolWindow.isDestroyed() && toolWindow.isVisible());
}

function isToolWindowFocused() {
  return Boolean(isToolWindowOpen() && toolWindow.isFocused());
}

function openToolWindow(tab = 'clipboard', options = {}) {
  const { layout = null, focus = true } = options;
  activeTab = VALID_TOOL_TABS.includes(tab) ? tab : 'clipboard';
  const bounds = computeToolBounds(layout);

  if (!toolWindow || toolWindow.isDestroyed()) {
    pendingOpen = { bounds, tab: activeTab, focus };
    createHiddenToolWindow();
    return activeTab;
  }

  if (!toolReady) {
    pendingOpen = { bounds, tab: activeTab, focus };
    return activeTab;
  }

  pendingOpen = null;
  toolWindow.setBounds(bounds);
  toolWindow.webContents.send('tools:switch-tab', activeTab);
  if (!toolWindow.isVisible()) {
    if (focus) toolWindow.show();
    else toolWindow.showInactive();
  }
  if (focus) toolWindow.focus();
  return activeTab;
}

function closeToolWindowNow() {
  pendingOpen = null;
  if (toolWindow && !toolWindow.isDestroyed()) {
    toolWindow.hide();
  }
}

/**
 * Hide the pre-warmed tools window immediately so subsequent opens stay instantaneous.
 */
function saveAndCloseToolWindow() {
  pendingOpen = null;
  if (!toolWindow || toolWindow.isDestroyed()) return Promise.resolve(false);
  toolWindow.hide();
  return Promise.resolve(true);
}

function destroyToolWindow() {
  pendingOpen = null;
  if (toolWindow && !toolWindow.isDestroyed()) {
    toolWindow.destroy();
  }
  toolWindow = null;
}

function sendToToolWindow(channel, payload) {
  if (toolWindow && !toolWindow.isDestroyed()) {
    toolWindow.webContents.send(channel, payload);
  }
}

module.exports = {
  prewarmToolWindow,
  destroyToolWindow,
  isToolWindowOpen,
  isToolWindowFocused,
  setBlurListener,
  openToolWindow,
  closeToolWindow: closeToolWindowNow,
  saveAndCloseToolWindow,
  sendToToolWindow,
};
