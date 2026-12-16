const TOOL_COL_GAP_FROM_ARC = 84;
const TOOL_COL_STEP = 38;
const EXPAND_STAGGER_MS = 10;
const ARC_STAGGER_MS = 22;
const COLLAPSE_STAGGER_MS = 8;

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Compute radial ring radii cleanly scaled when user increases bubble diameter above 42px.
 */
function getScaledMetrics(layout) {
  const diameter = layout.bubbleDiameter || (layout.bubbleSize ? layout.bubbleSize - 8 : 42);
  const cornerR = Math.max(22, Math.round(diameter / 2 + 5));
  const extra = Math.max(0, cornerR - 26);
  const hubR = 51 + extra;
  const hubOuterR = 73 + extra;
  const arc1R = 100 + extra;
  const arc2R = 154 + extra;
  return {
    cornerR,
    hubInnerR: cornerR,
    hubOuterR,
    hubR,
    arcRadii: { 1: arc1R, 2: arc2R },
    arcBands: {
      1: [hubOuterR, arc1R + 27],
      2: [arc1R + 27, arc2R + 27],
    },
  };
}

/**
 * Compute uniform angular slice bounds extending cleanly into the pocket wing edges.
 */
function getSliceLayout(radius, count, wingOffsetPx = 22) {
  const safeCount = Math.max(1, count);
  const alpha = Math.asin(Math.min(0.36, wingOffsetPx / radius));
  const a0 = -alpha;
  const a1 = Math.PI / 2 + alpha;
  const step = (a1 - a0) / safeCount;
  return { a0, a1, step };
}

/**
 * Group launcher buttons by their configured outer arc (1 or 2).
 */
export function groupButtonsIntoArcs(buttons) {
  const byArc = { 1: [], 2: [] };
  buttons.forEach((btn) => {
    const arcNum = Number(btn.dataset.arc) === 2 ? 2 : 1;
    byArc[arcNum].push(btn);
  });
  return [1, 2]
    .map((arcNum) => ({ arcNum, items: byArc[arcNum] }))
    .filter((group) => group.items.length > 0);
}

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
  const large = Math.abs(a1 - a0) > Math.PI ? 1 : 0;
  return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r} ${r} 0 ${large} ${sweep} ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
}

function describeAnnularSector(cx, cy, rIn, rOut, a0, a1, signX, signY) {
  const p1 = polarPoint(cx, cy, rOut, a0, signX, signY);
  const p2 = polarPoint(cx, cy, rOut, a1, signX, signY);
  const p3 = polarPoint(cx, cy, rIn, a1, signX, signY);
  const p4 = polarPoint(cx, cy, rIn, a0, signX, signY);
  const outerSweep = signX * signY > 0 ? 1 : 0;
  const innerSweep = 1 - outerSweep;
  const large = Math.abs(a1 - a0) > Math.PI ? 1 : 0;
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOut} ${rOut} 0 ${large} ${outerSweep} ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rIn} ${rIn} 0 ${large} ${innerSweep} ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

/**
 * Describe a quarter-circle wheel whose straight 90-degree edges run flush along the bubble's
 * outer edges (offset by cornerR) and curve smoothly around the bubble at the corner.
 */
function describeWheelPocketShape(cx, cy, cornerR, rOut, signX, signY) {
  const alpha = Math.asin(Math.min(0.45, cornerR / rOut));
  const aStart = -alpha;
  const aEnd = Math.PI / 2 + alpha;
  const pOuterStart = polarPoint(cx, cy, rOut, aStart, signX, signY);
  const pOuterEnd = polarPoint(cx, cy, rOut, aEnd, signX, signY);
  const pCornerV = { x: cx - signX * cornerR, y: cy };
  const pCornerH = { x: cx, y: cy - signY * cornerR };

  const outerSweep = signX * signY > 0 ? 1 : 0;
  const cornerSweep = signX * signY > 0 ? 1 : 0;

  return {
    aStart,
    aEnd,
    d: [
      `M ${pOuterStart.x.toFixed(2)} ${pOuterStart.y.toFixed(2)}`,
      `A ${rOut} ${rOut} 0 0 ${outerSweep} ${pOuterEnd.x.toFixed(2)} ${pOuterEnd.y.toFixed(2)}`,
      `L ${pCornerV.x.toFixed(2)} ${pCornerV.y.toFixed(2)}`,
      `A ${cornerR} ${cornerR} 0 0 ${cornerSweep} ${pCornerH.x.toFixed(2)} ${pCornerH.y.toFixed(2)}`,
      'Z',
    ].join(' '),
  };
}

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([key, val]) => el.setAttribute(key, String(val)));
  return el;
}

/**
 * Render the dark translucent quarter-circle wheel wrapping the bubble, with hub & radial slices.
 */
function renderOrbitWheel(svgEl, arcs, hubButtons, toolCount, centerX, centerY, outerRadius, layout, metrics) {
  if (!svgEl) return;
  const w = layout.expandedWidth || layout.expandedSize || 300;
  const h = layout.expandedHeight || layout.expandedSize || 300;
  svgEl.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svgEl.style.transformOrigin = `${centerX.toFixed(1)}px ${centerY.toFixed(1)}px`;
  svgEl.innerHTML = '';

  const highestArc = arcs.length ? arcs[arcs.length - 1].arcNum : 1;
  const wheelOuterR = (metrics.arcBands[highestArc] && metrics.arcBands[highestArc][1]) || outerRadius + 28;
  const outerPocket = describeWheelPocketShape(
    centerX,
    centerY,
    metrics.cornerR,
    wheelOuterR,
    layout.signX,
    layout.signY
  );
  const hubPocket = describeWheelPocketShape(
    centerX,
    centerY,
    metrics.cornerR,
    metrics.hubOuterR,
    layout.signX,
    layout.signY
  );

  // Clip inner slices/spokes cleanly to the outer wheel pocket boundary
  const defs = createSvgEl('defs');
  const clip = createSvgEl('clipPath', { id: 'wheel-pocket-clip' });
  clip.appendChild(createSvgEl('path', { d: outerPocket.d }));
  defs.appendChild(clip);
  svgEl.appendChild(defs);

  // 1. Main translucent dark wheel backdrop
  svgEl.appendChild(
    createSvgEl('path', {
      class: 'wheel-backdrop',
      d: outerPocket.d,
    })
  );

  // 2. Darker translucent hub collar around the bubble
  svgEl.appendChild(
    createSvgEl('path', {
      class: 'wheel-hub',
      d: hubPocket.d,
    })
  );

  // 3. Clipped concentric dividers, radial spokes, and hover slices (inner hub + outer arcs)
  const clippedGroup = createSvgEl('g', { 'clip-path': 'url(#wheel-pocket-clip)' });
  const sliceExtendA0 = outerPocket.aStart - 0.18;
  const sliceExtendA1 = outerPocket.aEnd + 0.18;

  // Inner hub ring spokes & hover slices
  const hubCount = hubButtons.length;
  if (hubCount > 0) {
    const hubSlices = getSliceLayout(metrics.hubR, hubCount, 15);
    hubButtons.forEach((btn, k) => {
      const sliceA0 = k === 0 ? sliceExtendA0 : hubSlices.a0 + k * hubSlices.step;
      const sliceA1 = k === hubCount - 1 ? sliceExtendA1 : hubSlices.a0 + (k + 1) * hubSlices.step;

      if (hubCount > 1 && k > 0) {
        const pIn = polarPoint(centerX, centerY, metrics.hubInnerR, sliceA0, layout.signX, layout.signY);
        const pOut = polarPoint(centerX, centerY, metrics.hubOuterR, sliceA0, layout.signX, layout.signY);
        clippedGroup.appendChild(
          createSvgEl('line', {
            class: 'wheel-spoke hub-spoke',
            x1: pIn.x.toFixed(2),
            y1: pIn.y.toFixed(2),
            x2: pOut.x.toFixed(2),
            y2: pOut.y.toFixed(2),
          })
        );
      }

      const sliceGroup = createSvgEl('g', { class: 'wheel-slice' });
      sliceGroup.appendChild(
        createSvgEl('path', {
          class: 'wheel-slice-fill',
          d: describeAnnularSector(
            centerX,
            centerY,
            metrics.hubInnerR,
            metrics.hubOuterR,
            sliceA0,
            sliceA1,
            layout.signX,
            layout.signY
          ),
        })
      );
      sliceGroup.appendChild(
        createSvgEl('path', {
          class: 'wheel-slice-rim',
          d: describeArc(centerX, centerY, metrics.hubOuterR - 0.8, sliceA0, sliceA1, layout.signX, layout.signY),
        })
      );
      clippedGroup.appendChild(sliceGroup);
      btn._wheelSlice = sliceGroup;
    });
  }

  arcs.forEach((group, groupIdx) => {
    const [bandIn, bandOut] = metrics.arcBands[group.arcNum] || [metrics.hubOuterR, wheelOuterR];
    const effectiveOut = groupIdx === arcs.length - 1 ? wheelOuterR : bandOut;

    if (groupIdx < arcs.length - 1) {
      clippedGroup.appendChild(
        createSvgEl('path', {
          class: 'wheel-divider',
          d: describeArc(
            centerX,
            centerY,
            effectiveOut,
            sliceExtendA0,
            sliceExtendA1,
            layout.signX,
            layout.signY
          ),
        })
      );
    }

    const radius = metrics.arcRadii[group.arcNum] || metrics.arcRadii[1];
    const arcCount = group.items.length;
    const arcSlices = getSliceLayout(radius, arcCount, 22);

    group.items.forEach((btn, j) => {
      const sliceA0 = j === 0 ? sliceExtendA0 : arcSlices.a0 + j * arcSlices.step;
      const sliceA1 = j === arcCount - 1 ? sliceExtendA1 : arcSlices.a0 + (j + 1) * arcSlices.step;

      if (arcCount > 1 && j > 0) {
        const pIn = polarPoint(centerX, centerY, bandIn, sliceA0, layout.signX, layout.signY);
        const pOut = polarPoint(centerX, centerY, effectiveOut, sliceA0, layout.signX, layout.signY);
        clippedGroup.appendChild(
          createSvgEl('line', {
            class: 'wheel-spoke',
            x1: pIn.x.toFixed(2),
            y1: pIn.y.toFixed(2),
            x2: pOut.x.toFixed(2),
            y2: pOut.y.toFixed(2),
          })
        );
      }

      const sliceGroup = createSvgEl('g', { class: 'wheel-slice' });
      sliceGroup.appendChild(
        createSvgEl('path', {
          class: 'wheel-slice-fill',
          d: describeAnnularSector(
            centerX,
            centerY,
            bandIn,
            effectiveOut,
            sliceA0,
            sliceA1,
            layout.signX,
            layout.signY
          ),
        })
      );
      sliceGroup.appendChild(
        createSvgEl('path', {
          class: 'wheel-slice-rim',
          d: describeArc(centerX, centerY, effectiveOut - 0.8, sliceA0, sliceA1, layout.signX, layout.signY),
        })
      );
      clippedGroup.appendChild(sliceGroup);
      btn._wheelSlice = sliceGroup;
    });
  });

  svgEl.appendChild(clippedGroup);

  // 4. Crisp outer wheel border (rounded corner pocket + 90-degree outer edges + curved rim)
  svgEl.appendChild(
    createSvgEl('path', {
      class: 'wheel-rim',
      d: outerPocket.d,
    })
  );

  // 5. Subtle vertical stem guide leading into the outer Tools circles
  if (toolCount > 0) {
    const stemStartY = centerY + layout.signY * (wheelOuterR + 4);
    const stemEndY =
      centerY + layout.signY * (outerRadius + TOOL_COL_GAP_FROM_ARC + (toolCount - 1) * TOOL_COL_STEP);
    svgEl.appendChild(
      createSvgEl('line', {
        class: 'orbit-track-stem',
        x1: centerX.toFixed(1),
        y1: stemStartY.toFixed(1),
        x2: centerX.toFixed(1),
        y2: stemEndY.toFixed(1),
      })
    );
  }
}

/**
 * Position the bubble slot, quarter-circle dark wheel, 1-3 app/folder arcs, and vertical Tools column.
 */
export function applyArcLayout(bubbleSlot, toolButtons, hubButtons, appButtons, orbitTracksSvg, layout) {
  bubbleSlot.style.left = `${layout.bubbleOffsetX}px`;
  bubbleSlot.style.top = `${layout.bubbleOffsetY}px`;

  const metrics = getScaledMetrics(layout);
  const centerX = layout.bubbleOffsetX + layout.bubbleSize / 2;
  const centerY = layout.bubbleOffsetY + layout.bubbleSize / 2;
  const outerRadius = layout.outerRadius || metrics.arcRadii[layout.arcCount || 1] || metrics.arcRadii[1];

  // Vertical Tools column outside the dark wheel
  const toolStartDist = outerRadius + TOOL_COL_GAP_FROM_ARC;
  const tooltipSide = layout.isLeft ? 'right' : 'left';
  toolButtons.forEach((btn, k) => {
    const dy = layout.signY * (toolStartDist + k * TOOL_COL_STEP);
    btn.style.left = `${centerX}px`;
    btn.style.top = `${centerY}px`;
    btn.style.setProperty('--tx', '0px');
    btn.style.setProperty('--ty', `${dy.toFixed(2)}px`);
    btn.dataset.tooltipSide = tooltipSide;
    btn.dataset.expandDelay = String(24 + k * 10);
    btn.dataset.collapseDelay = String((toolButtons.length - 1 - k) * 8);
  });

  // Inner hub shortcuts (This PC, Control Panel, Sticky Notes) centered in pocket hub slices
  const hubCount = hubButtons.length;
  if (hubCount > 0) {
    const hubSlices = getSliceLayout(metrics.hubR, hubCount, 15);
    hubButtons.forEach((btn, k) => {
      const angle = hubSlices.a0 + (k + 0.5) * hubSlices.step;
      const dx = layout.signX * Math.cos(angle) * metrics.hubR;
      const dy = layout.signY * Math.sin(angle) * metrics.hubR;
      btn.style.left = `${centerX}px`;
      btn.style.top = `${centerY}px`;
      btn.style.setProperty('--tx', `${dx.toFixed(2)}px`);
      btn.style.setProperty('--ty', `${dy.toFixed(2)}px`);
      btn.dataset.tooltipAlign = angle > 0.95 ? (layout.isLeft ? 'left' : 'right') : 'center';
      btn.dataset.expandDelay = String(8 + k * 10);
      btn.dataset.collapseDelay = String((hubCount - 1 - k) * 8);
    });
  }

  // Outer app & folder arcs centered in pocket wheel slices
  const arcs = groupButtonsIntoArcs(appButtons);
  renderOrbitWheel(orbitTracksSvg, arcs, hubButtons, toolButtons.length, centerX, centerY, outerRadius, layout, metrics);

  arcs.forEach((group) => {
    const radius = metrics.arcRadii[group.arcNum] || metrics.arcRadii[1];
    const arcCount = group.items.length;
    const arcSlices = getSliceLayout(radius, arcCount, 22);

    group.items.forEach((btn, j) => {
      const angle = arcSlices.a0 + (j + 0.5) * arcSlices.step;
      const dx = layout.signX * Math.cos(angle) * radius;
      const dy = layout.signY * Math.sin(angle) * radius;
      const expandDelay = 12 + (group.arcNum - 1) * ARC_STAGGER_MS + j * EXPAND_STAGGER_MS;

      btn.style.left = `${centerX}px`;
      btn.style.top = `${centerY}px`;
      btn.style.setProperty('--tx', `${dx.toFixed(2)}px`);
      btn.style.setProperty('--ty', `${dy.toFixed(2)}px`);
      btn.dataset.tooltipAlign = angle > 0.95 ? (layout.isLeft ? 'left' : 'right') : 'center';
      btn.dataset.expandDelay = String(expandDelay);
    });
  });

  arcs.forEach((group, activeIdx) => {
    const outerOffset = arcs.length - 1 - activeIdx;
    group.items.forEach((btn, j) => {
      const collapseDelay = outerOffset * 18 + (group.items.length - 1 - j) * COLLAPSE_STAGGER_MS;
      btn.dataset.collapseDelay = String(collapseDelay);
    });
  });
}
