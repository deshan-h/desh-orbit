import { createArcSectionsTab } from './settings/components/arcSectionsTab.js';
import { createPickerCatalog } from './settings/components/pickerCatalog.js';
import { createSlotPickerModal } from './settings/components/slotPickerModal.js';
import { createGeneralTab } from './settings/components/generalTab.js';
import { initAboutTab } from './settings/components/aboutTab.js';

const tabButtons = [...document.querySelectorAll('.tab-btn')];
const tabPanels = [...document.querySelectorAll('.tab-panel')];
const pageTitleEl = document.getElementById('page-title');
const pageSubtitleEl = document.getElementById('page-subtitle');
const minBtn = document.getElementById('settings-min-btn');
const closeBtn = document.getElementById('settings-close-btn');

const PAGE_HEADERS = {
  apps: {
    title: 'My Apps',
    subtitle: 'Visual radial layout — Inner (3), 1st Arc (4), and 2nd Arc (6)',
  },
  appearance: {
    title: 'Personalization',
    subtitle: 'Theme color, bubble corner placement, smart opacity & Windows startup',
  },
  about: {
    title: 'About',
    subtitle: 'Application details, developer info, and links',
  },
};

if (minBtn) {
  minBtn.addEventListener('click', () => window.deshOrbit.minimizeSettings());
}
if (closeBtn) {
  closeBtn.addEventListener('click', () => window.deshOrbit.closeSettings());
}

let configuredApps = [];

function applyAppsUpdate(updatedApps) {
  configuredApps = updatedApps || [];
  arcSectionsTab.render(configuredApps);
}

function activateTab(tabId) {
  tabButtons.forEach((btn) => {
    const active = btn.dataset.tab === tabId;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  tabPanels.forEach((panel) => {
    panel.classList.toggle('active', panel.id === `tab-${tabId}`);
  });

  const meta = PAGE_HEADERS[tabId];
  if (meta && pageTitleEl && pageSubtitleEl) {
    pageTitleEl.textContent = meta.title;
    pageSubtitleEl.textContent = meta.subtitle;
  }
}

const catalog = createPickerCatalog(window.deshOrbit);

const slotPickerModal = createSlotPickerModal({
  api: window.deshOrbit,
  catalog,
  getItems: () => configuredApps,
  onAddItem: async (entry) => {
    applyAppsUpdate(await window.deshOrbit.addApp(entry));
  },
});

const arcSectionsTab = createArcSectionsTab({
  onDeleteItem: async (index) => {
    applyAppsUpdate(await window.deshOrbit.deleteApp(index));
  },
  onPickSlot: (arcNum) => {
    slotPickerModal.open(arcNum);
  },
  onReorderItems: async (reorderedList) => {
    applyAppsUpdate(await window.deshOrbit.reorderApps(reorderedList));
  },
  onResetItems: async () => {
    applyAppsUpdate(await window.deshOrbit.resetApps());
  },
});

const generalTab = createGeneralTab({ api: window.deshOrbit });
initAboutTab({ api: window.deshOrbit });

tabButtons.forEach((btn) => {
  btn.addEventListener('click', () => activateTab(btn.dataset.tab));
});

window.deshOrbit.onPositionUpdated((pos) => {
  if (pos && pos.corner) arcSectionsTab.setCorner(pos.corner);
});

async function init() {
  const state = await window.deshOrbit.getSettingsState();
  configuredApps = state.apps || [];
  if (state.position && state.position.corner) {
    arcSectionsTab.setCorner(state.position.corner);
  }
  arcSectionsTab.render(configuredApps);
  generalTab.renderPosition(state.position);
  generalTab.renderAppearance(state.appearance);
  generalTab.renderStartup(state.launchOnStartup);
}

init();
