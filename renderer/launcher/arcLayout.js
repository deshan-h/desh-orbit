const ARC_RADII = {
  1: 100,
  2: 154,
  3: 208,
};
const EXPAND_STAGGER_MS = 28;
const ARC_STAGGER_MS = 55;
const COLLAPSE_STAGGER_MS = 20;

/**
 * Group launcher buttons by their configured arc (1, 2, or 3).
 */
export function groupButtonsIntoArcs(buttons) {
  const byArc = { 1: [], 2: [], 3: [] };
  buttons.forEach((btn) => {
    const arcNum = [1, 2, 3].includes(Number(btn.dataset.arc)) ? Number(btn.dataset.arc) : 1;
    byArc[arcNum].push(btn);
  });
  return [1, 2, 3]
    .map((arcNum) => ({ arcNum, items: byArc[arcNum] }))
    .filter((group) => group.items.length > 0);
}

/**
 * Position the bubble slot and compute quarter-circle arc coordinates across arcs 1-3.
 */
export function applyArcLayout(bubbleSlot, appButtons, layout) {
  bubbleSlot.style.left = `${layout.bubbleOffsetX}px`;
  bubbleSlot.style.top = `${layout.bubbleOffsetY}px`;

  const centerX = layout.bubbleOffsetX + layout.bubbleSize / 2;
  const centerY = layout.bubbleOffsetY + layout.bubbleSize / 2;
  const arcs = groupButtonsIntoArcs(appButtons);

  arcs.forEach((group, activeIdx) => {
    const radius = ARC_RADII[group.arcNum] || ARC_RADII[1];
    const arcCount = group.items.length;

    group.items.forEach((btn, j) => {
      const angle = arcCount <= 1 ? Math.PI / 4 : (Math.PI / 2) * (j / (arcCount - 1));
      const dx = layout.signX * Math.cos(angle) * radius;
      const dy = layout.signY * Math.sin(angle) * radius;
      const expandDelay = activeIdx * ARC_STAGGER_MS + j * EXPAND_STAGGER_MS;

      btn.style.left = `${centerX}px`;
      btn.style.top = `${centerY}px`;
      btn.style.setProperty('--tx', `${dx.toFixed(2)}px`);
      btn.style.setProperty('--ty', `${dy.toFixed(2)}px`);
      btn.dataset.expandDelay = String(expandDelay);
    });
  });

  // Outer arcs collapse first in reverse order
  arcs.forEach((group, activeIdx) => {
    const outerOffset = arcs.length - 1 - activeIdx;
    group.items.forEach((btn, j) => {
      const collapseDelay = outerOffset * 40 + (group.items.length - 1 - j) * COLLAPSE_STAGGER_MS;
      btn.dataset.collapseDelay = String(collapseDelay);
    });
  });
}
