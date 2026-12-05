import { applyArcLayout } from './launcher/arcLayout.js';
import { attachBubbleDragController } from './launcher/dragController.js';

const stage = document.getElementById('orbit-stage');
const radialMenu = document.getElementById('radial-menu');
const bubbleSlot = document.getElementById('bubble-slot');
const bubble = document.getElementById('bubble');

const COLLAPSE_BASE_MS = 240;

let apps = [];
let appButtons = [];
let menuState = 'collapsed'; // 'collapsed' | 'expanded' | 'collapsing'
let collapseTimer = null;

async function loadApps() {
  apps = await window.deshOrbit.getApps();
  renderAppButtons();
}

function renderAppButtons() {
  radialMenu.innerHTML = '';
  appButtons = apps.map((appEntry) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'app-item';
    btn.dataset.arc = String(appEntry.arc || 1);
    btn.setAttribute('aria-label', appEntry.name);

    if (appEntry.icon) {
      const img = document.createElement('img');
      img.src = appEntry.icon;
      img.alt = appEntry.name;
      btn.appendChild(img);
    } else {
      const fallback = document.createElement('span');
      fallback.className = 'app-fallback';
      fallback.textContent = (appEntry.name || '?').charAt(0).toUpperCase();
      btn.appendChild(fallback);
    }

    const tooltip = document.createElement('span');
    tooltip.className = 'app-tooltip';
    tooltip.textContent = appEntry.name;
    btn.appendChild(tooltip);

    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      if (menuState !== 'expanded') return;
      window.deshOrbit.launchApp(appEntry.path);
      collapseMenu();
    });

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

  const layout = await window.deshOrbit.expandMenu();
  if (!layout) return;

  applyArcLayout(bubbleSlot, appButtons, layout);
  menuState = 'expanded';
  bubble.classList.add('active');
  bubble.setAttribute('aria-expanded', 'true');
  radialMenu.setAttribute('aria-hidden', 'false');

  appButtons.forEach((btn) => {
    btn.style.transitionDelay = '0ms';
    btn.classList.remove('visible');
  });

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (menuState !== 'expanded') return;
      appButtons.forEach((btn) => {
        btn.style.transitionDelay = `${btn.dataset.expandDelay || 0}ms`;
        btn.classList.add('visible');
      });
    });
  });
}

function collapseMenu() {
  if (menuState !== 'expanded') return;

  menuState = 'collapsing';
  bubble.classList.remove('active');
  bubble.setAttribute('aria-expanded', 'false');
  radialMenu.setAttribute('aria-hidden', 'true');

  let maxCollapseDelay = 0;
  appButtons.forEach((btn) => {
    const delay = Number(btn.dataset.collapseDelay || 0);
    maxCollapseDelay = Math.max(maxCollapseDelay, delay);
    btn.style.transitionDelay = `${delay}ms`;
    btn.classList.remove('visible');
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
  bubble.classList.remove('active');
  bubble.setAttribute('aria-expanded', 'false');
  radialMenu.setAttribute('aria-hidden', 'true');
  bubbleSlot.style.left = '0px';
  bubbleSlot.style.top = '0px';
  appButtons.forEach((btn) => {
    btn.style.transitionDelay = '0ms';
    btn.classList.remove('visible');
  });
}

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

window.deshOrbit.onForceCollapse(collapseMenu);
window.deshOrbit.onResetMenu(resetToCollapsedSlot);
window.deshOrbit.onAppsUpdated(loadApps);

loadApps();
