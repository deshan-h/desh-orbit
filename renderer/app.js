import { applyArcLayout } from './launcher/arcLayout.js';
import { attachBubbleDragController } from './launcher/dragController.js';
import { applyThemeVariables } from './shared/themePresets.js';

const stage = document.getElementById('orbit-stage');
const orbitTracks = document.getElementById('orbit-tracks');
const toolsColumn = document.getElementById('tools-column');
const hubMenu = document.getElementById('hub-menu');
const radialMenu = document.getElementById('radial-menu');
const bubbleSlot = document.getElementById('bubble-slot');
const bubble = document.getElementById('bubble');

const COLLAPSE_BASE_MS = 140;
const IDLE_FADE_DELAY_MS = 2400;

const VERTICAL_TOOLS = [
  {
    id: 'clipboard',
    kind: 'panel',
    label: 'Clipboard',
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/></svg>',
  },
  {
    id: 'network',
    kind: 'panel',
    label: 'Network Adapters',
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>',
  },
  {
    id: 'mute',
    kind: 'toggle',
    toggleMethod: 'toggleAudioMute',
    stateKey: 'muted',
    activeClass: 'muted',
    activeLabel: 'Unmute Audio',
    inactiveLabel: 'Mute Audio',
    label: 'Mute Audio',
    svg: '<svg class="icon-unmuted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg><svg class="icon-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>',
  },
  {
    id: 'dnd',
    kind: 'toggle',
    toggleMethod: 'toggleDoNotDisturb',
    stateKey: 'dnd',
    activeClass: 'dnd-active',
    activeLabel: 'Do Not Disturb: On',
    inactiveLabel: 'Do Not Disturb: Off',
    label: 'Do Not Disturb: Off',
    svg: '<svg class="icon-dnd-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg><svg class="icon-dnd-on" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
  },
  {
    id: 'snip',
    kind: 'launch',
    label: 'Snipping Tool',
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>',
  },
  {
    id: 'calc',
    kind: 'launch',
    label: 'Calculator',
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="11" x2="8" y2="11.01"/><line x1="12" y1="11" x2="12" y2="11.01"/><line x1="16" y1="11" x2="16" y2="11.01"/><line x1="8" y1="15" x2="8" y2="15.01"/><line x1="12" y1="15" x2="12" y2="15.01"/><line x1="16" y1="15" x2="16" y2="15.01"/><line x1="8" y1="19" x2="8" y2="19.01"/><line x1="12" y1="19" x2="12" y2="19.01"/><line x1="16" y1="19" x2="16" y2="19.01"/></svg>',
  },
  {
    id: 'control-panel',
    kind: 'launch',
    label: 'Control Panel',
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>',
  },
  {
    id: 'programs',
    kind: 'launch',
    label: 'Programs & Features',
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>',
  },
];

const HUB_FALLBACK_SVGS = {
  'this-pc': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>',
  'control-panel': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>',
  'sticky-notes': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>',
};

let apps = [];
let hubApps = [];
let appButtons = [];
let hubButtons = [];
let toolButtons = [];
let activePanelTool = null;
let currentLayout = null;
let menuState = 'collapsed'; // 'collapsed' | 'expanded' | 'collapsing'
let collapseTimer = null;
let autoFadeEnabled = true;
let isBubbleHovered = false;
let idleFadeTimer = null;

function wakeBubble() {
  if (idleFadeTimer) {
    clearTimeout(idleFadeTimer);
    idleFadeTimer = null;
  }
  bubble.classList.remove('idle-fade');
}

function scheduleIdleFade() {
  if (idleFadeTimer) {
    clearTimeout(idleFadeTimer);
    idleFadeTimer = null;
  }
  if (!autoFadeEnabled || menuState !== 'collapsed' || isBubbleHovered) {
    bubble.classList.remove('idle-fade');
    return;
  }
  idleFadeTimer = setTimeout(() => {
    idleFadeTimer = null;
    if (autoFadeEnabled && menuState === 'collapsed' && !isBubbleHovered) {
      bubble.classList.add('idle-fade');
    }
  }, IDLE_FADE_DELAY_MS);
}

function applyAppearance(appearance) {
  if (!appearance) return;
  applyThemeVariables(appearance.theme);
  const bubblePx = Number(appearance.bubbleSize) || 42;
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty('--bubble-size', `${bubblePx}px`);
  rootStyle.setProperty('--bubble-slot-size', `${bubblePx + 8}px`);
  rootStyle.setProperty('--bubble-icon-size', `${Math.round(bubblePx * 0.52)}px`);

  autoFadeEnabled = appearance.autoFade !== false;
  if (!autoFadeEnabled) {
    wakeBubble();
  } else {
    scheduleIdleFade();
  }
}

function setActivePanelTool(tabId) {
  activePanelTool = tabId;
  toolButtons.forEach((btn) => {
    if (btn.dataset.kind === 'panel') {
      btn.classList.toggle('active', btn.dataset.tool === tabId);
    }
  });
}

function applyToggleButtonState(tool, active) {
  const btn = toolButtons.find((item) => item.dataset.tool === tool.id);
  if (!btn) return;
  const flag = Boolean(active);
  btn.classList.toggle(tool.activeClass, flag);
  btn.setAttribute('aria-pressed', flag ? 'true' : 'false');
  const label = flag ? tool.activeLabel : tool.inactiveLabel;
  const tip = btn.querySelector('.app-tooltip');
  if (tip) tip.textContent = label;
  btn.setAttribute('aria-label', label);
}

function renderToolButtons() {
  toolButtons.forEach((btn) => btn.remove());
  toolButtons = VERTICAL_TOOLS.map((tool) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tool-col-item';
    btn.dataset.tool = tool.id;
    btn.dataset.kind = tool.kind;
    btn.setAttribute('aria-label', tool.label);
    btn.innerHTML = `${tool.svg}<span class="app-tooltip">${tool.label}</span>`;

    btn.addEventListener('click', async (event) => {
      event.stopPropagation();
      if (menuState !== 'expanded') return;

      if (tool.kind === 'panel') {
        setActivePanelTool(tool.id);
        window.deshOrbit.openToolWindow(tool.id);
      } else if (tool.kind === 'toggle') {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          const res = await window.deshOrbit[tool.toggleMethod]();
          applyToggleButtonState(tool, res && res[tool.stateKey]);
        } finally {
          btn.disabled = false;
        }
      } else if (tool.kind === 'launch') {
        window.deshOrbit.launchQuickTool(tool.id);
      }
    });

    toolsColumn.appendChild(btn);
    return btn;
  });
  setActivePanelTool(activePanelTool);
}

function reapplyExpandedGroup(buttons) {
  if (menuState !== 'expanded' || !currentLayout) return;
  applyArcLayout(bubbleSlot, toolButtons, hubButtons, appButtons, orbitTracks, currentLayout);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (menuState !== 'expanded') return;
      buttons.forEach((btn) => {
        btn.style.transitionDelay = `${btn.dataset.expandDelay || 0}ms`;
        btn.classList.add('visible');
      });
    });
  });
}

async function loadApps() {
  const allApps = await window.deshOrbit.getApps();
  hubApps = allApps.filter((item) => Number(item.arc) === 0);
  apps = allApps.filter((item) => Number(item.arc) !== 0);
  renderHubButtons();
  renderAppButtons();
  reapplyExpandedGroup([...hubButtons, ...appButtons]);
}

function createLauncherButton(entry, { className, fallbackSvg = null }) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = className;
  btn.setAttribute('aria-label', entry.name);

  if (entry.icon) {
    const img = document.createElement('img');
    img.src = entry.icon;
    img.alt = entry.name;
    btn.appendChild(img);
  } else if (fallbackSvg) {
    btn.insertAdjacentHTML('beforeend', fallbackSvg);
  } else {
    const fallback = document.createElement('span');
    fallback.className = 'app-fallback';
    fallback.textContent = (entry.name || '?').charAt(0).toUpperCase();
    btn.appendChild(fallback);
  }

  const tooltip = document.createElement('span');
  tooltip.className = 'app-tooltip';
  tooltip.textContent = entry.name;
  btn.appendChild(tooltip);

  btn.addEventListener('mouseenter', () => {
    if (btn._wheelSlice && menuState === 'expanded') {
      btn._wheelSlice.classList.add('active');
    }
  });

  btn.addEventListener('mouseleave', () => {
    if (btn._wheelSlice) {
      btn._wheelSlice.classList.remove('active');
    }
  });

  btn.addEventListener('click', (event) => {
    event.stopPropagation();
    if (menuState !== 'expanded') return;
    window.deshOrbit.launchApp(entry.path);
    collapseMenu();
  });

  return btn;
}

function renderHubButtons() {
  hubMenu.innerHTML = '';
  hubButtons = hubApps.map((entry) => {
    const btn = createLauncherButton(entry, {
      className: 'hub-item',
      fallbackSvg: entry.id ? HUB_FALLBACK_SVGS[entry.id] || null : null,
    });
    btn.dataset.hub = entry.id || entry.name;
    hubMenu.appendChild(btn);
    return btn;
  });
}

function renderAppButtons() {
  radialMenu.innerHTML = '';
  appButtons = apps.map((appEntry) => {
    const btn = createLauncherButton(appEntry, { className: 'app-item' });
    btn.dataset.arc = String(Number(appEntry.arc) === 2 ? 2 : 1);
    radialMenu.appendChild(btn);
    return btn;
  });
}

async function expandMenu() {
  if (collapseTimer) {
    clearTimeout(collapseTimer);
    collapseTimer = null;
  }

  if (menuState === 'expanded') return;

  wakeBubble();
  const layout = await window.deshOrbit.expandMenu();
  if (!layout) return;

  currentLayout = layout;
  applyArcLayout(bubbleSlot, toolButtons, hubButtons, appButtons, orbitTracks, layout);
  setActivePanelTool('clipboard');
  menuState = 'expanded';
  bubble.classList.add('active');
  bubble.setAttribute('aria-expanded', 'true');
  orbitTracks.classList.add('visible');
  toolsColumn.setAttribute('aria-hidden', 'false');
  hubMenu.setAttribute('aria-hidden', 'false');
  radialMenu.setAttribute('aria-hidden', 'false');

  const muteTool = VERTICAL_TOOLS.find((t) => t.id === 'mute');
  const dndTool = VERTICAL_TOOLS.find((t) => t.id === 'dnd');
  window.deshOrbit
    .getAudioMuteState()
    .then((res) => muteTool && applyToggleButtonState(muteTool, res && res.muted))
    .catch(() => {});
  window.deshOrbit
    .getDoNotDisturbState()
    .then((res) => dndTool && applyToggleButtonState(dndTool, res && res.dnd))
    .catch(() => {});

  const allAnimated = [...toolButtons, ...hubButtons, ...appButtons];
  allAnimated.forEach((el) => {
    el.style.transitionDelay = '0ms';
    el.classList.remove('visible');
  });

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (menuState !== 'expanded') return;
      allAnimated.forEach((el) => {
        el.style.transitionDelay = `${el.dataset.expandDelay || 0}ms`;
        el.classList.add('visible');
      });
    });
  });
}

function collapseMenu() {
  if (menuState !== 'expanded') return;

  menuState = 'collapsing';
  window.deshOrbit.notifyStartCollapse();
  bubble.classList.remove('active');
  bubble.setAttribute('aria-expanded', 'false');
  orbitTracks.classList.remove('visible');
  toolsColumn.setAttribute('aria-hidden', 'true');
  hubMenu.setAttribute('aria-hidden', 'true');
  radialMenu.setAttribute('aria-hidden', 'true');

  const allAnimated = [...toolButtons, ...hubButtons, ...appButtons];
  let maxCollapseDelay = 0;
  allAnimated.forEach((el) => {
    const delay = Number(el.dataset.collapseDelay || 0);
    maxCollapseDelay = Math.max(maxCollapseDelay, delay);
    el.style.transitionDelay = `${delay}ms`;
    el.classList.remove('visible');
  });

  const totalCollapseMs = COLLAPSE_BASE_MS + maxCollapseDelay;
  collapseTimer = setTimeout(async () => {
    collapseTimer = null;
    await window.deshOrbit.collapseBounds();
    resetToCollapsedSlot();
  }, totalCollapseMs);
}

function resetToCollapsedSlot() {
  if (collapseTimer) {
    clearTimeout(collapseTimer);
    collapseTimer = null;
  }
  menuState = 'collapsed';
  currentLayout = null;
  bubble.classList.remove('active');
  bubble.setAttribute('aria-expanded', 'false');
  orbitTracks.classList.remove('visible');
  toolsColumn.setAttribute('aria-hidden', 'true');
  hubMenu.setAttribute('aria-hidden', 'true');
  radialMenu.setAttribute('aria-hidden', 'true');
  bubbleSlot.style.left = '0px';
  bubbleSlot.style.top = '0px';
  [...toolButtons, ...hubButtons, ...appButtons].forEach((el) => {
    el.style.transitionDelay = '0ms';
    el.classList.remove('visible');
  });
  scheduleIdleFade();
}

bubble.addEventListener('pointerenter', () => {
  isBubbleHovered = true;
  wakeBubble();
});

bubble.addEventListener('pointerleave', () => {
  isBubbleHovered = false;
  scheduleIdleFade();
});

bubble.addEventListener('pointerdown', () => {
  wakeBubble();
});

attachBubbleDragController(bubble, {
  isCollapsed: () => menuState === 'collapsed',
  onClick: () => {
    if (menuState === 'collapsed' || menuState === 'collapsing') {
      expandMenu();
    } else if (menuState === 'expanded') {
      collapseMenu();
    }
  },
  api: window.deshOrbit,
});

stage.addEventListener('click', (event) => {
  if (event.target === stage && menuState === 'expanded') {
    collapseMenu();
  }
});

window.deshOrbit.onForceExpand(expandMenu);
window.deshOrbit.onForceCollapse(collapseMenu);
window.deshOrbit.onResetMenu(resetToCollapsedSlot);
window.deshOrbit.onAppsUpdated(loadApps);
window.deshOrbit.onAppearanceUpdated(applyAppearance);

renderToolButtons();
loadApps();
window.deshOrbit.getAppearance().then(applyAppearance).catch(() => {});
scheduleIdleFade();
