import {
  ARC_LIMITS,
  ARC_META,
  ARC_ORDER,
  MAX_TOTAL_ITEMS,
  firstAvailableArc,
  getArcCounts,
} from './constants.js';
import { createIconElement } from './iconUtils.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const STAGE_W = 440;
const STAGE_H = 340;
const WHEEL_CORNER_R = 26;
const WHEEL_SPAN = 284; // 258 outerR + 26 cornerR

const PREVIEW_ARCS = [
  { arc: 0, radius: 74, bandIn: 26, bandOut: 110, wingPx: 14, sizeClass: 'slot-sm' },
  { arc: 1, radius: 146, bandIn: 110, bandOut: 184, wingPx: 18, sizeClass: 'slot-md' },
  { arc: 2, radius: 222, bandIn: 184, bandOut: 258, wingPx: 20, sizeClass: 'slot-md' },
];

const PLUS_ICON_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>';

const REMOVE_ICON_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';

const BUBBLE_ORBIT_SVG =
  '<svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true"><circle cx="14" cy="14" r="9" stroke="#e2e8f0" stroke-width="2.1" stroke-dasharray="44 12" stroke-linecap="round"/><circle cx="14" cy="14" r="2.8" fill="#ffffff"/><circle cx="20.4" cy="7.6" r="2.5" fill="var(--accent)"/></svg>';

function polarPoint(cx, cy, r, angle, signX, signY) {
  return {
    x: cx + signX * Math.cos(angle) * r,
    y: cy + signY * Math.sin(angle) * r,
  };
}

function describeArc(cx, cy, r, a0, a1, signX, signY) {
  const p1 = polarPoint(cx, cy, r, a0, signX, signY);
  const p2 = polarPoint(cx, cy, r, a1, signX, signY);
  const sweep = signX * signY > 0 ? 1 : 0;
  return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r} ${r} 0 0 ${sweep} ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
}

function describePocketShape(cx, cy, cornerR, rOut, signX, signY) {
  const alpha = Math.asin(Math.min(0.45, cornerR / rOut));
  const aStart = -alpha;
  const aEnd = Math.PI / 2 + alpha;
  const pOuterStart = polarPoint(cx, cy, rOut, aStart, signX, signY);
  const pOuterEnd = polarPoint(cx, cy, rOut, aEnd, signX, signY);
  const pCornerV = { x: cx - signX * cornerR, y: cy };
  const pCornerH = { x: cx, y: cy - signY * cornerR };
  const sweep = signX * signY > 0 ? 1 : 0;

  return {
    aStart,
    aEnd,
    d: [
      `M ${pOuterStart.x.toFixed(2)} ${pOuterStart.y.toFixed(2)}`,
      `A ${rOut} ${rOut} 0 0 ${sweep} ${pOuterEnd.x.toFixed(2)} ${pOuterEnd.y.toFixed(2)}`,
      `L ${pCornerV.x.toFixed(2)} ${pCornerV.y.toFixed(2)}`,
      `A ${cornerR} ${cornerR} 0 0 ${sweep} ${pCornerH.x.toFixed(2)} ${pCornerH.y.toFixed(2)}`,
      'Z',
    ].join(' '),
  };
}

function getSliceAngles(radius, count, wingPx) {
  const safeCount = Math.max(1, count);
  const alpha = Math.asin(Math.min(0.36, wingPx / radius));
  const a0 = -alpha;
  const a1 = Math.PI / 2 + alpha;
  return { a0, step: (a1 - a0) / safeCount };
}

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
  return el;
}

/**
 * Reorder within same arc, move into target arc with capacity, or swap when target arc is full.
 */
function computeReorderedApps(items, srcGlobalIndex, targetArc, targetSlotIndex) {
  if (srcGlobalIndex < 0 || srcGlobalIndex >= items.length) return items;

  const buckets = { 0: [], 1: [], 2: [] };
  items.forEach((entry, idx) => {
    const a = ARC_ORDER.includes(Number(entry.arc)) ? Number(entry.arc) : 1;
    buckets[a].push({ ...entry, _origIdx: idx });
  });

  const movedRaw = items[srcGlobalIndex];
  const srcArc = ARC_ORDER.includes(Number(movedRaw.arc)) ? Number(movedRaw.arc) : 1;
  const srcBucket = buckets[srcArc];
  const srcPos = srcBucket.findIndex((entry) => entry._origIdx === srcGlobalIndex);
  if (srcPos === -1) return items;

  if (srcArc === targetArc) {
    const [picked] = srcBucket.splice(srcPos, 1);
    const insertAt = Math.max(0, Math.min(targetSlotIndex, srcBucket.length));
    srcBucket.splice(insertAt, 0, picked);
  } else {
    const dstBucket = buckets[targetArc];
    const limit = ARC_LIMITS[targetArc];

    if (dstBucket.length < limit) {
      const [picked] = srcBucket.splice(srcPos, 1);
      picked.arc = targetArc;
      const insertAt = Math.max(0, Math.min(targetSlotIndex, dstBucket.length));
      dstBucket.splice(insertAt, 0, picked);
    } else {
      const swapPos = Math.max(0, Math.min(targetSlotIndex, dstBucket.length - 1));
      const displaced = dstBucket[swapPos];
      const moved = srcBucket[srcPos];
      dstBucket[swapPos] = { ...moved, arc: targetArc };
      srcBucket[srcPos] = { ...displaced, arc: srcArc };
    }
  }

  return ARC_ORDER.flatMap((arcNum) =>
    buckets[arcNum].map(({ _origIdx, ...clean }) => clean)
  );
}

export function createArcSectionsTab({
  onDeleteItem,
  onPickSlot,
  onReorderItems,
  onResetItems,
}) {
  const appsCount = document.getElementById('apps-count');
  const totalLimitPill = document.getElementById('total-limit-pill');
  const goAddAppBtn = document.getElementById('go-add-app-btn');
  const resetAppsBtn = document.getElementById('reset-apps-btn');
  const stageEl = document.getElementById('radial-builder-stage');
  const arcPillsEl = document.getElementById('radial-arc-pills');

  let currentItems = [];
  let currentCorner = 'bottom-right';
  let draggedGlobalIndex = null;

  goAddAppBtn.addEventListener('click', () => onPickSlot(firstAvailableArc(currentItems)));

  if (resetAppsBtn && onResetItems) {
    resetAppsBtn.addEventListener('click', async () => {
      resetAppsBtn.disabled = true;
      try {
        await onResetItems();
      } finally {
        resetAppsBtn.disabled = false;
      }
    });
  }

  function getCornerGeometry() {
    const isLeft = currentCorner.endsWith('left');
    const isTop = currentCorner.startsWith('top');
    const signX = isLeft ? 1 : -1;
    const signY = isTop ? 1 : -1;

    const padX = (STAGE_W - WHEEL_SPAN) / 2;
    const padY = (STAGE_H - WHEEL_SPAN) / 2;
    const centerX = isLeft ? padX + WHEEL_CORNER_R : STAGE_W - padX - WHEEL_CORNER_R;
    const centerY = isTop ? padY + WHEEL_CORNER_R : STAGE_H - padY - WHEEL_CORNER_R;

    return { isLeft, isTop, signX, signY, centerX, centerY };
  }

  function renderPills(counts) {
    arcPillsEl.innerHTML = '';
    ARC_ORDER.forEach((arcNum) => {
      const meta = ARC_META[arcNum];
      const limit = ARC_LIMITS[arcNum];
      const count = counts[arcNum];
      const full = count >= limit;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = full ? 'arc-summary-chip full' : 'arc-summary-chip';
      btn.innerHTML = `<span>${meta.title}</span><strong>${count} / ${limit}</strong>`;
      btn.title = full ? `${meta.title} is full` : `Click to add item to ${meta.title}`;
      btn.disabled = full;
      btn.addEventListener('click', () => onPickSlot(arcNum));
      arcPillsEl.appendChild(btn);
    });
  }

  function renderBackdropSvg(geom) {
    const svg = createSvgEl('svg', {
      class: 'radial-builder-svg',
      viewBox: `0 0 ${STAGE_W} ${STAGE_H}`,
    });

    const outerPocket = describePocketShape(
      geom.centerX,
      geom.centerY,
      WHEEL_CORNER_R,
      258,
      geom.signX,
      geom.signY
    );
    const hubPocket = describePocketShape(
      geom.centerX,
      geom.centerY,
      WHEEL_CORNER_R,
      110,
      geom.signX,
      geom.signY
    );

    const defs = createSvgEl('defs');
    const clip = createSvgEl('clipPath', { id: 'builder-pocket-clip' });
    clip.appendChild(createSvgEl('path', { d: outerPocket.d }));
    defs.appendChild(clip);
    svg.appendChild(defs);

    svg.appendChild(createSvgEl('path', { class: 'builder-wheel-bg', d: outerPocket.d }));
    svg.appendChild(createSvgEl('path', { class: 'builder-hub-bg', d: hubPocket.d }));

    const clipped = createSvgEl('g', { 'clip-path': 'url(#builder-pocket-clip)' });
    const extA0 = outerPocket.aStart - 0.18;
    const extA1 = outerPocket.aEnd + 0.18;

    PREVIEW_ARCS.forEach((cfg, idx) => {
      if (idx < PREVIEW_ARCS.length - 1) {
        clipped.appendChild(
          createSvgEl('path', {
            class: 'builder-divider',
            d: describeArc(geom.centerX, geom.centerY, cfg.bandOut, extA0, extA1, geom.signX, geom.signY),
          })
        );
      }

      const limit = ARC_LIMITS[cfg.arc];
      const slices = getSliceAngles(cfg.radius, limit, cfg.wingPx);
      for (let k = 1; k < limit; k += 1) {
        const a = slices.a0 + k * slices.step;
        const pIn = polarPoint(geom.centerX, geom.centerY, cfg.bandIn, a, geom.signX, geom.signY);
        const pOut = polarPoint(geom.centerX, geom.centerY, cfg.bandOut, a, geom.signX, geom.signY);
        clipped.appendChild(
          createSvgEl('line', {
            class: 'builder-spoke',
            x1: pIn.x.toFixed(2),
            y1: pIn.y.toFixed(2),
            x2: pOut.x.toFixed(2),
            y2: pOut.y.toFixed(2),
          })
        );
      }
    });

    svg.appendChild(clipped);
    svg.appendChild(createSvgEl('path', { class: 'builder-wheel-rim', d: outerPocket.d }));
    return svg;
  }

  function clearDragHighlights() {
    stageEl.querySelectorAll('.slot-node.drag-over').forEach((el) => {
      el.classList.remove('drag-over');
    });
    stageEl.querySelectorAll('.slot-node.drag-source').forEach((el) => {
      el.classList.remove('drag-source');
    });
  }

  function attachDropHandlers(node, targetArc, targetSlotIndex) {
    node.addEventListener('dragover', (event) => {
      if (draggedGlobalIndex === null) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      node.classList.add('drag-over');
    });

    node.addEventListener('dragleave', () => {
      node.classList.remove('drag-over');
    });

    node.addEventListener('drop', async (event) => {
      event.preventDefault();
      node.classList.remove('drag-over');
      const rawIdx =
        draggedGlobalIndex !== null
          ? draggedGlobalIndex
          : Number(event.dataTransfer && event.dataTransfer.getData('text/plain'));
      draggedGlobalIndex = null;
      clearDragHighlights();

      if (!Number.isInteger(rawIdx) || rawIdx < 0 || rawIdx >= currentItems.length) return;
      const reordered = computeReorderedApps(currentItems, rawIdx, targetArc, targetSlotIndex);
      await onReorderItems(reordered);
    });
  }

  function renderStage() {
    const geom = getCornerGeometry();
    stageEl.innerHTML = '';
    stageEl.appendChild(renderBackdropSvg(geom));

    // Corner Bubble Core Emblem
    const bubbleNode = document.createElement('div');
    bubbleNode.className = 'builder-bubble-core';
    bubbleNode.style.left = `${geom.centerX}px`;
    bubbleNode.style.top = `${geom.centerY}px`;
    bubbleNode.innerHTML = BUBBLE_ORBIT_SVG;
    bubbleNode.title = `Bubble (${currentCorner})`;
    stageEl.appendChild(bubbleNode);

    const byArc = { 0: [], 1: [], 2: [] };
    currentItems.forEach((entry, globalIndex) => {
      const a = ARC_ORDER.includes(Number(entry.arc)) ? Number(entry.arc) : 1;
      byArc[a].push({ entry, globalIndex });
    });

    PREVIEW_ARCS.forEach((cfg) => {
      const limit = ARC_LIMITS[cfg.arc];
      const arcItems = byArc[cfg.arc];
      const slices = getSliceAngles(cfg.radius, limit, cfg.wingPx);

      for (let slotIdx = 0; slotIdx < limit; slotIdx += 1) {
        const angle = slices.a0 + (slotIdx + 0.5) * slices.step;
        const pt = polarPoint(geom.centerX, geom.centerY, cfg.radius, angle, geom.signX, geom.signY);
        const itemData = arcItems[slotIdx] || null;

        const node = document.createElement('div');
        node.className = `slot-node ${cfg.sizeClass} ${itemData ? 'filled' : 'empty'}`;
        node.dataset.arc = String(cfg.arc);
        node.dataset.slot = String(slotIdx);
        node.style.left = `${pt.x.toFixed(1)}px`;
        node.style.top = `${pt.y.toFixed(1)}px`;

        if (itemData) {
          const { entry, globalIndex } = itemData;
          node.dataset.globalIndex = String(globalIndex);
          node.setAttribute('draggable', 'true');
          node.title = `${entry.name} (${ARC_META[cfg.arc].title}) — Drag to move or reorder`;

          const iconWrap = createIconElement(entry.name, entry.icon);
          iconWrap.className = 'slot-icon-inner';
          node.appendChild(iconWrap);

          const tip = document.createElement('span');
          tip.className = 'slot-tooltip';
          tip.textContent = entry.name;
          node.appendChild(tip);

          const removeBtn = document.createElement('button');
          removeBtn.type = 'button';
          removeBtn.className = 'slot-remove-btn';
          removeBtn.setAttribute('aria-label', `Remove ${entry.name}`);
          removeBtn.innerHTML = REMOVE_ICON_SVG;
          removeBtn.addEventListener('click', (event) => {
            event.stopPropagation();
            onDeleteItem(globalIndex);
          });
          node.appendChild(removeBtn);

          node.addEventListener('dragstart', (event) => {
            draggedGlobalIndex = globalIndex;
            node.classList.add('drag-source');
            if (event.dataTransfer) {
              event.dataTransfer.effectAllowed = 'move';
              event.dataTransfer.setData('text/plain', String(globalIndex));
            }
          });

          node.addEventListener('dragend', () => {
            draggedGlobalIndex = null;
            clearDragHighlights();
          });
        } else {
          const addBtn = document.createElement('button');
          addBtn.type = 'button';
          addBtn.className = 'slot-add-btn';
          addBtn.setAttribute('aria-label', `Add item to ${ARC_META[cfg.arc].title}`);
          addBtn.title = `Add item to ${ARC_META[cfg.arc].title}`;
          addBtn.innerHTML = PLUS_ICON_SVG;
          addBtn.addEventListener('click', () => onPickSlot(cfg.arc));
          node.appendChild(addBtn);
        }

        attachDropHandlers(node, cfg.arc, slotIdx);
        stageEl.appendChild(node);
      }
    });
  }

  function render(items) {
    currentItems = Array.isArray(items) ? items : [];
    const counts = getArcCounts(currentItems);
    const total = currentItems.length;
    const totalFull = total >= MAX_TOTAL_ITEMS;

    appsCount.textContent = `${total} / ${MAX_TOTAL_ITEMS}`;
    totalLimitPill.textContent = totalFull
      ? `${total} / ${MAX_TOTAL_ITEMS} (Full)`
      : `${total} / ${MAX_TOTAL_ITEMS} slots`;
    totalLimitPill.classList.toggle('full', totalFull);
    goAddAppBtn.disabled = totalFull;

    renderPills(counts);
    renderStage();
  }

  function setCorner(corner) {
    if (!corner || corner === currentCorner) return;
    currentCorner = corner;
    renderStage();
  }

  return { render, setCorner };
}
