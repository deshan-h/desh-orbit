const { BrowserWindow, screen } = require('electron');
const path = require('path');
const {
  APP_NAME,
  PRELOAD_PATH,
  RENDERER_DIR,
  BUBBLE_SLOT_PADDING,
  DEFAULT_BUBBLE_DIAMETER,
  BUBBLE_MARGIN,
  SCREEN_EDGE_MARGIN,
  ARC_OUTER_RADIUS_BY_ARCS,
  EXPANDED_SIZE_BY_ARCS,
} = require('./constants');
const { readConfig, savePositionToConfig, getHighestActiveArc } = require('./configStore');

let mainWindow = null;
let isExpanded = false;
let bubblePos = { x: 40, y: 40 };
let dragState = null;
let snapTimer = null;
let onPositionChange = null;
let onBlurListener = null;

function setPositionChangeListener(listener) {
  onPositionChange = listener;
}

function setBlurListener(listener) {
  onBlurListener = listener;
}

function isMenuExpanded() {
  return isExpanded;
}

function notifyPositionChange() {
  if (onPositionChange) {
    onPositionChange(getPositionState());
  }
}

function getBubbleDiameter() {
  const cfg = readConfig();
  const size = cfg && cfg.appearance ? Number(cfg.appearance.bubbleSize) : DEFAULT_BUBBLE_DIAMETER;
  return Number.isFinite(size) ? size : DEFAULT_BUBBLE_DIAMETER;
}

function getSlotSize() {
  return getBubbleDiameter() + BUBBLE_SLOT_PADDING;
}

function clampBubbleToDisplay(x, y) {
  const slotSize = getSlotSize();
  const display = screen.getDisplayNearestPoint({
    x: Math.round(x + slotSize / 2),
    y: Math.round(y + slotSize / 2),
  });
  const { workArea } = display;
  const clampedX = Math.max(workArea.x, Math.min(x, workArea.x + workArea.width - slotSize));
  const clampedY = Math.max(workArea.y, Math.min(y, workArea.y + workArea.height - slotSize));
  return { x: Math.round(clampedX), y: Math.round(clampedY) };
}

function getEdgeMargin() {
  const cfg = readConfig();
  const margin = cfg && cfg.appearance ? Number(cfg.appearance.edgeMargin) : SCREEN_EDGE_MARGIN;
  return Number.isFinite(margin) ? margin : SCREEN_EDGE_MARGIN;
}

function getCornerCoordinates(corner, workArea) {
  const edgeMargin = getEdgeMargin();
  const slotSize = getSlotSize();
  const leftX = workArea.x + edgeMargin;
  const rightX = Math.max(leftX, workArea.x + workArea.width - slotSize - edgeMargin);
  const topY = workArea.y + edgeMargin;
  const bottomY = Math.max(topY, workArea.y + workArea.height - slotSize - edgeMargin);

  const corners = {
    'top-left': { x: Math.round(leftX), y: Math.round(topY) },
    'top-right': { x: Math.round(rightX), y: Math.round(topY) },
    'bottom-left': { x: Math.round(leftX), y: Math.round(bottomY) },
    'bottom-right': { x: Math.round(rightX), y: Math.round(bottomY) },
  };
  return corners[corner] || corners['bottom-right'];
}

function snapBubbleToNearestCorner(x, y) {
  const slotSize = getSlotSize();
  const centerX = Math.round(x + slotSize / 2);
  const centerY = Math.round(y + slotSize / 2);
  const { workArea } = screen.getDisplayNearestPoint({ x: centerX, y: centerY });

  const isLeft = centerX - workArea.x < workArea.width / 2;
  const isTop = centerY - workArea.y < workArea.height / 2;
  const corner = `${isTop ? 'top' : 'bottom'}-${isLeft ? 'left' : 'right'}`;

  return getCornerCoordinates(corner, workArea);
}

function cancelSnapAnimation() {
  if (snapTimer) {
    clearInterval(snapTimer);
    snapTimer = null;
  }
}

function animateBubbleToCorner(targetPos) {
  cancelSnapAnimation();
  const startX = bubblePos.x;
  const startY = bubblePos.y;
  const dx = targetPos.x - startX;
  const dy = targetPos.y - startY;

  if (dx === 0 && dy === 0) {
    savePositionToConfig(bubblePos);
    notifyPositionChange();
    return;
  }

  const totalSteps = 10;
  let step = 0;
  snapTimer = setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed() || isExpanded) {
      cancelSnapAnimation();
      return;
    }
    step += 1;
    const t = Math.min(1, step / totalSteps);
    const eased = 1 - Math.pow(1 - t, 3);
    bubblePos = {
      x: Math.round(startX + dx * eased),
      y: Math.round(startY + dy * eased),
    };
    mainWindow.setPosition(bubblePos.x, bubblePos.y);

    if (step >= totalSteps) {
      cancelSnapAnimation();
      bubblePos = { x: targetPos.x, y: targetPos.y };
      mainWindow.setPosition(bubblePos.x, bubblePos.y);
      savePositionToConfig(bubblePos);
      notifyPositionChange();
    }
  }, 16);
}

function getCornerLayout(bx, by, maxArc = 1) {
  const bubbleDiameter = getBubbleDiameter();
  const slotSize = bubbleDiameter + BUBBLE_SLOT_PADDING;
  const centerX = bx + slotSize / 2;
  const centerY = by + slotSize / 2;
  const { workArea } = screen.getDisplayNearestPoint({ x: centerX, y: centerY });

  const isLeft = centerX - workArea.x < workArea.width / 2;
  const isTop = centerY - workArea.y < workArea.height / 2;

  const arcCount = [1, 2, 3].includes(maxArc) ? maxArc : 1;
  const cornerR = Math.max(22, Math.round(bubbleDiameter / 2 + 5));
  const extraR = Math.max(0, cornerR - 26);
  const expandedSize = (EXPANDED_SIZE_BY_ARCS[arcCount] || EXPANDED_SIZE_BY_ARCS[1]) + extraR;
  const outerRadius = (ARC_OUTER_RADIUS_BY_ARCS[arcCount] || ARC_OUTER_RADIUS_BY_ARCS[1]) + extraR;

  // Reserve vertical space above (or below) the outermost arc for the 8-item vertical Tools column
  const baseBubbleCenterOffset = BUBBLE_MARGIN + slotSize / 2;
  const desiredHeight = Math.max(expandedSize, baseBubbleCenterOffset + outerRadius + 350);
  const expandedWidth = expandedSize;
  const expandedHeight = Math.min(desiredHeight, workArea.height - getEdgeMargin() * 2);

  const bubbleOffsetX = isLeft ? BUBBLE_MARGIN : expandedWidth - BUBBLE_MARGIN - slotSize;
  const bubbleOffsetY = isTop ? BUBBLE_MARGIN : expandedHeight - BUBBLE_MARGIN - slotSize;

  return {
    isLeft,
    isTop,
    signX: isLeft ? 1 : -1,
    signY: isTop ? 1 : -1,
    bubbleOffsetX,
    bubbleOffsetY,
    bubbleSize: slotSize,
    bubbleDiameter,
    expandedSize,
    expandedWidth,
    expandedHeight,
    outerRadius,
    arcCount,
  };
}

function getPositionState() {
  const layout = getCornerLayout(bubblePos.x, bubblePos.y);
  const corner = `${layout.isTop ? 'top' : 'bottom'}-${layout.isLeft ? 'left' : 'right'}`;
  return { x: bubblePos.x, y: bubblePos.y, corner };
}

function setWindowBounds(bounds) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  // Temporarily toggling resizable avoids Windows size-lock quirks with setBounds
  mainWindow.setResizable(true);
  mainWindow.setBounds({
    x: Math.round(bounds.x),
    y: Math.round(bounds.y),
    width: Math.round(bounds.width),
    height: Math.round(bounds.height),
  });
  mainWindow.setResizable(false);
}

function createBubbleWindow() {
  const config = readConfig();
  const primaryWorkArea = screen.getPrimaryDisplay().workArea;

  if (
    config.position &&
    typeof config.position.x === 'number' &&
    Number.isFinite(config.position.x) &&
    typeof config.position.y === 'number' &&
    Number.isFinite(config.position.y)
  ) {
    bubblePos = snapBubbleToNearestCorner(config.position.x, config.position.y);
  } else {
    bubblePos = getCornerCoordinates('bottom-right', primaryWorkArea);
  }

  const initialSlotSize = getSlotSize();
  mainWindow = new BrowserWindow({
    title: APP_NAME,
    x: bubblePos.x,
    y: bubblePos.y,
    width: initialSlotSize,
    height: initialSlotSize,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.setAlwaysOnTop(true, 'floating');
  mainWindow.loadFile(path.join(RENDERER_DIR, 'index.html'));

  mainWindow.on('blur', () => {
    if (onBlurListener) {
      onBlurListener();
    } else if (isExpanded && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('menu:force-collapse');
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  return mainWindow;
}

function toggleBubbleVisibility() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const slotSize = getSlotSize();

  if (mainWindow.isVisible()) {
    if (isExpanded) {
      isExpanded = false;
      setWindowBounds({ x: bubblePos.x, y: bubblePos.y, width: slotSize, height: slotSize });
      mainWindow.webContents.send('menu:reset');
    }
    mainWindow.hide();
  } else {
    setWindowBounds({ x: bubblePos.x, y: bubblePos.y, width: slotSize, height: slotSize });
    mainWindow.show();
  }
}

function applyBubblePosition(x, y) {
  cancelSnapAnimation();
  bubblePos = snapBubbleToNearestCorner(x, y);
  const slotSize = getSlotSize();

  if (mainWindow && !mainWindow.isDestroyed()) {
    if (isExpanded) {
      isExpanded = false;
      mainWindow.webContents.send('menu:reset');
    }
    setWindowBounds({ x: bubblePos.x, y: bubblePos.y, width: slotSize, height: slotSize });
  }

  savePositionToConfig(bubblePos);
  notifyPositionChange();
  return getPositionState();
}

function setPositionPreset(corner) {
  const slotSize = getSlotSize();
  const { workArea } = screen.getDisplayNearestPoint({
    x: Math.round(bubblePos.x + slotSize / 2),
    y: Math.round(bubblePos.y + slotSize / 2),
  });
  const target = getCornerCoordinates(corner, workArea);
  return applyBubblePosition(target.x, target.y);
}

function reapplyCornerDistance() {
  const { corner } = getPositionState();
  return setPositionPreset(corner);
}

function startDrag() {
  if (isExpanded || !mainWindow) return;
  cancelSnapAnimation();
  const cursor = screen.getCursorScreenPoint();
  dragState = {
    startCursorX: cursor.x,
    startCursorY: cursor.y,
    startBubbleX: bubblePos.x,
    startBubbleY: bubblePos.y,
  };
}

function moveDrag() {
  if (!dragState || isExpanded || !mainWindow || mainWindow.isDestroyed()) return;
  const cursor = screen.getCursorScreenPoint();
  bubblePos = clampBubbleToDisplay(
    dragState.startBubbleX + (cursor.x - dragState.startCursorX),
    dragState.startBubbleY + (cursor.y - dragState.startCursorY)
  );
  mainWindow.setPosition(bubblePos.x, bubblePos.y);
}

function endDrag() {
  if (!dragState) return;
  dragState = null;
  const snapped = snapBubbleToNearestCorner(bubblePos.x, bubblePos.y);
  animateBubbleToCorner(snapped);
}

function expandMenu() {
  if (!mainWindow || mainWindow.isDestroyed()) return null;
  cancelSnapAnimation();
  const snapped = snapBubbleToNearestCorner(bubblePos.x, bubblePos.y);
  if (snapped.x !== bubblePos.x || snapped.y !== bubblePos.y) {
    bubblePos = snapped;
    savePositionToConfig(bubblePos);
  }

  const config = readConfig();
  const layout = getCornerLayout(bubblePos.x, bubblePos.y, getHighestActiveArc(config.apps));

  if (!isExpanded) {
    isExpanded = true;
    setWindowBounds({
      x: bubblePos.x - layout.bubbleOffsetX,
      y: bubblePos.y - layout.bubbleOffsetY,
      width: layout.expandedWidth,
      height: layout.expandedHeight,
    });
  }

  mainWindow.focus();
  return layout;
}

function collapseMenuBounds() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (isExpanded) {
    isExpanded = false;
    const slotSize = getSlotSize();
    setWindowBounds({ x: bubblePos.x, y: bubblePos.y, width: slotSize, height: slotSize });
  }
}

function getBubbleWindow() {
  return mainWindow;
}

module.exports = {
  createBubbleWindow,
  getBubbleWindow,
  getSlotSize,
  isMenuExpanded,
  toggleBubbleVisibility,
  applyBubblePosition,
  setPositionPreset,
  reapplyCornerDistance,
  getPositionState,
  getCornerLayout,
  startDrag,
  moveDrag,
  endDrag,
  expandMenu,
  collapseMenuBounds,
  cancelSnapAnimation,
  setPositionChangeListener,
  setBlurListener,
};
