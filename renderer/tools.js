import { createClipboardTool } from './tools/clipboardTool.js';
import { createNetworkTool } from './tools/networkTool.js';
import { applyThemeVariables } from './shared/themePresets.js';

const PANEL_TITLES = {
  clipboard: 'Clipboard History',
  network: 'Network Adapters',
};

const panels = {
  clipboard: document.getElementById('panel-clipboard'),
  network: document.getElementById('panel-network'),
};
const panelTitleEl = document.getElementById('tool-panel-title');
const netRefreshBtn = document.getElementById('net-refresh-btn');
const closeBtn = document.getElementById('close-tool-btn');

const clipboardTool = createClipboardTool({ api: window.deshOrbit });
const networkTool = createNetworkTool({ api: window.deshOrbit });

function activateTab(tabId) {
  const target = panels[tabId] ? tabId : 'clipboard';
  panelTitleEl.textContent = PANEL_TITLES[target] || 'Clipboard History';
  netRefreshBtn.classList.toggle('hidden', target !== 'network');
  Object.entries(panels).forEach(([id, panel]) => {
    panel.classList.toggle('active', id === target);
  });
  if (target === 'network') {
    networkTool.refresh();
  }
}

function closeWindow() {
  window.deshOrbit.closeToolWindow();
}

closeBtn.addEventListener('click', closeWindow);

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeWindow();
  }
});

window.deshOrbit.onToolTabSwitch(activateTab);
window.deshOrbit.onAppearanceUpdated((appearance) => {
  if (appearance) applyThemeVariables(appearance.theme);
});

async function init() {
  const params = new URLSearchParams(window.location.search);
  const initialTab = params.get('tab') || 'clipboard';
  window.deshOrbit
    .getAppearance()
    .then((appearance) => {
      if (appearance) applyThemeVariables(appearance.theme);
    })
    .catch(() => {});
  await clipboardTool.init();
  activateTab(initialTab);
  networkTool.init().catch(() => {});
}

init();
