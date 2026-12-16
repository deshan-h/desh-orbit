/**
 * Network Adapters panel controller: lists Windows adapters and toggles Enable/Disable.
 */
export function createNetworkTool({ api }) {
  const listEl = document.getElementById('net-list');
  const refreshBtn = document.getElementById('net-refresh-btn');

  let adapters = [];
  let busyAdapter = null;

  function renderIcon(name) {
    if (/wi-?fi|wireless|wlan/i.test(name)) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2"/><line x1="8" y1="20" x2="16" y2="20"/><line x1="12" y1="16" x2="12" y2="20"/></svg>';
  }

  function renderToggleIcon(enabled, isBusy) {
    if (isBusy) {
      return '<svg class="spin-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>';
    }
    const slash = enabled ? '<line x1="3" y1="3" x2="21" y2="21"/>' : '';
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/>${slash}</svg>`;
  }

  function render() {
    listEl.innerHTML = '';
    if (!adapters.length) {
      const empty = document.createElement('li');
      empty.className = 'clip-empty';
      empty.textContent = 'No network adapters found.';
      listEl.appendChild(empty);
      return;
    }

    adapters.forEach((adapter) => {
      const li = document.createElement('li');
      li.className = 'net-item';

      const iconWrap = document.createElement('span');
      iconWrap.className = `net-icon ${adapter.enabled ? (adapter.status === 'Up' ? 'up' : '') : 'off'}`;
      iconWrap.innerHTML = renderIcon(adapter.name);

      const meta = document.createElement('div');
      meta.className = 'net-meta';

      const nameEl = document.createElement('div');
      nameEl.className = 'net-name';
      nameEl.textContent = adapter.name;

      const descEl = document.createElement('div');
      descEl.className = 'net-desc';
      descEl.textContent = `${adapter.status} • ${adapter.description || 'Network Adapter'}`;
      descEl.title = descEl.textContent;

      meta.appendChild(nameEl);
      meta.appendChild(descEl);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `icon-toggle-btn net-toggle ${adapter.enabled ? 'danger' : 'enable'}`;
      const isBusy = busyAdapter === adapter.name;
      const actionLabel = isBusy ? 'Updating...' : adapter.enabled ? `Disable ${adapter.name}` : `Enable ${adapter.name}`;
      btn.disabled = Boolean(busyAdapter);
      btn.dataset.action = adapter.enabled ? 'disable' : 'enable';
      btn.title = actionLabel;
      btn.setAttribute('aria-label', actionLabel);
      btn.innerHTML = renderToggleIcon(adapter.enabled, isBusy);

      btn.addEventListener('click', async () => {
        if (busyAdapter) return;
        busyAdapter = adapter.name;
        const targetEnable = !adapter.enabled;
        render();
        try {
          adapters = await api.toggleNetworkAdapter(adapter.name, targetEnable);
        } catch {
          // Keep current adapter state if user cancels UAC or toggle fails
        } finally {
          busyAdapter = null;
          render();
        }
      });

      li.appendChild(iconWrap);
      li.appendChild(meta);
      li.appendChild(btn);
      listEl.appendChild(li);
    });
  }

  async function refresh() {
    refreshBtn.classList.add('spinning');
    try {
      adapters = await api.getNetworkAdapters();
    } catch {
      adapters = [];
    } finally {
      refreshBtn.classList.remove('spinning');
    }
    render();
  }

  refreshBtn.addEventListener('click', refresh);

  return {
    init: refresh,
    refresh,
  };
}
