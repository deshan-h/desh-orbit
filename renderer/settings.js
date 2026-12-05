import { createArcSectionsTab } from './settings/components/arcSectionsTab.js';
import { createPickerTab } from './settings/components/pickerTab.js';
import { createGeneralTab } from './settings/components/generalTab.js';
import { initAboutModal } from './settings/components/aboutModal.js';

const tabButtons = [...document.querySelectorAll('.tab-btn')];
const tabPanels = [...document.querySelectorAll('.tab-panel')];

let configuredApps = [];

function activateTab(tabId) {
  tabButtons.forEach((btn) => {
    const active = btn.dataset.tab === tabId;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  tabPanels.forEach((panel) => {
    panel.classList.toggle('active', panel.id === `tab-${tabId}`);
  });

  if (tabId === 'add-app') {
    pickerTab.onTabActivated();
  }
}

const arcSectionsTab = createArcSectionsTab({
  onDeleteItem: async (index) => {
    configuredApps = await window.deshOrbit.deleteApp(index);
    pickerTab.clearFeedback();
    arcSectionsTab.render(configuredApps);
    pickerTab.refreshState();
  },
  onRequestAdd: (arcNum) => {
    pickerTab.openForArc(arcNum);
    activateTab('add-app');
  },
});

const pickerTab = createPickerTab({
  api: window.deshOrbit,
  getItems: () => configuredApps,
  onAddItem: async (entry) => {
    configuredApps = await window.deshOrbit.addApp(entry);
    arcSectionsTab.render(configuredApps);
    pickerTab.refreshState();
  },
});

const generalTab = createGeneralTab({ api: window.deshOrbit });
initAboutModal({ api: window.deshOrbit });

tabButtons.forEach((btn) => {
  btn.addEventListener('click', () => activateTab(btn.dataset.tab));
});

async function init() {
  const state = await window.deshOrbit.getSettingsState();
  configuredApps = state.apps || [];
  arcSectionsTab.render(configuredApps);
  pickerTab.refreshState();
  generalTab.renderPosition(state.position);
  generalTab.renderStartup(state.launchOnStartup);
}

init();
