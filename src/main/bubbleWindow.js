const { BrowserWindow, screen } = require('electron');
const path = require('path');
const {
  APP_NAME,
  PRELOAD_PATH,
  RENDERER_DIR,
  BUBBLE_SIZE,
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

function clampBubbleToDisplay(x, y) {
  const display = screen.getDisplayNearestPoint({
    x: Math.round(x + BUBBLE_SIZE / 2),
    y: Math.round(y + BUBBLE_SIZE / 2),
  });
  const { workArea } = display;
  const clampedX = Math.max(workArea.x, Math.min(x, workArea.x + workArea.width - BUBBLE_SIZE));
  const clampedY = Math.max(workArea.y, Math.min(y, workArea.y + workArea.height - BUBBLE_SIZE));
  return { x: Math.round(clampedX), y: Math.round(clampedY) };
}

function getCornerCoordinates(corner, workArea) {
  const leftX = workArea.x + SCREEN_EDGE_MARGIN;
  const rightX = Math.max(leftX, workArea.x + workArea.width - BUBBLE_SIZE - SCREEN_EDGE_MARGIN);
  const topY = workArea.y + SCREEN_EDGE_MARGIN;
  const bottomY = Math.max(topY, workArea.y + workArea.height - BUBBLE_SIZE - SCREEN_EDGE_MARGIN);

  const corners = {
    'top-left': { x: Math.round(leftX), y: Math.round(topY) },
    'top-right': { x: Math.round(rightX), y: Math.round(topY) },
    'bottom-left': { x: Math.round(leftX), y: Math.round(bottomY) },
    'bottom-right': { x: Math.round(rightX), y: Math.round(bottomY) },
  };
  return corners[corner] || corners['bottom-right'];
}

function snapBubbleToNearestCorner(x, y) {
  const centerX = Math.round(x + BUBBLE_SIZE / 2);
  const centerY = Math.round(y + BUBBLE_SIZE / 2);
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
  const centerX = bx + BUBBLE_SIZE / 2;
  const centerY = by + BUBBLE_SIZE / 2;
  const { workArea } = screen.getDisplayNearestPoint({ x: centerX, y: centerY });

  const isLeft = centerX - workArea.x < workArea.width / 2;
  const isTop = centerY - workArea.y < workArea.height / 2;

  const arcCount = [1, 2, 3].includes(maxArc) ? maxArc : 1;
  const expandedSize = EXPANDED_SIZE_BY_ARCS[arcCount] || EXPANDED_SIZE_BY_ARCS[1];
  const outerRadius = ARC_OUTER_RADIUS_BY_ARCS[arcCount] || ARC_OUTER_RADIUS_BY_ARCS[1];

  // Reserve vertical space above (or below) the outermost arc for the vertical Tools column
  const baseBubbleCenterOffset = BUBBLE_MARGIN + BUBBLE_SIZE / 2;
  const desiredHeight = Math.max(expandedSize, baseBubbleCenterOffset + outerRadius + 310);
  const expandedWidth = expandedSize;
  const expandedHeight = Math.min(desiredHeight, workArea.height - SCREEN_EDGE_MARGIN * 2);

  const bubbleOffsetX = isLeft ? BUBBLE_MARGIN : expandedWidth - BUBBLE_MARGIN - BUBBLE_SIZE;
  const bubbleOffsetY = isTop ? BUBBLE_MARGIN : expandedHeight - BUBBLE_MARGIN - BUBBLE_SIZE;

  return {
    isLeft,
    isTop,
    signX: isLeft ? 1 : -1,
    signY: isTop ? 1 : -1,
    bubbleOffsetX,
    bubbleOffsetY,
    bubbleSize: BUBBLE_SIZE,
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

  mainWindow = new BrowserWindow({
    title: APP_NAME,
    x: bubblePos.x,
    y: bubblePos.y,
    width: BUBBLE_SIZE,
    height: BUBBLE_SIZE,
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

  if (mainWindow.isVisible()) {
    if (isExpanded) {
      isExpanded = false;
      setWindowBounds({ x: bubblePos.x, y: bubblePos.y, width: BUBBLE_SIZE, height: BUBBLE_SIZE });
      mainWindow.webContents.send('menu:reset');
    }
    mainWindow.hide();
  } else {
    setWindowBounds({ x: bubblePos.x, y: bubblePos.y, width: BUBBLE_SIZE, height: BUBBLE_SIZE });
    mainWindow.show();
  }
}

function applyBubblePosition(x, y) {
  cancelSnapAnimation();
  bubblePos = snapBubbleToNearestCorner(x, y);

  if (mainWindow && !mainWindow.isDestroyed()) {
    if (isExpanded) {
      isExpanded = false;
      mainWindow.webContents.send('menu:reset');
    }
    setWindowBounds({ x: bubblePos.x, y: bubblePos.y, width: BUBBLE_SIZE, height: BUBBLE_SIZE });
  }

  savePositionToConfig(bubblePos);
  notifyPositionChange();
  return getPositionState();
}

function setPositionPreset(corner) {
  const { workArea } = screen.getDisplayNearestPoint({
    x: Math.round(bubblePos.x + BUBBLE_SIZE / 2),
    y: Math.round(bubblePos.y + BUBBLE_SIZE / 2),
  });
  const target = getCornerCoordinates(corner, workArea);
  return applyBubblePosition(target.x, target.y);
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
    setWindowBounds({ x: bubblePos.x, y: bubblePos.y, width: BUBBLE_SIZE, height: BUBBLE_SIZE });
  }
}

function getBubbleWindow() {
  return mainWindow;
}

module.exports = {
  createBubbleWindow,
  getBubbleWindow,
  isMenuExpanded,
  toggleBubbleVisibility,
  applyBubblePosition,
  setPositionPreset,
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
