import {
  ARC_LIMITS,
  ARC_META,
  MAX_TOTAL_ITEMS,
  firstAvailableArc,
  getArcCounts,
} from './constants.js';
import { createIconElement, createLazyIconLoader } from './iconUtils.js';

export function createPickerTab({ api, getItems, onAddItem }) {
  const arcTargetButtons = [...document.querySelectorAll('.arc-target-btn')];
  const modeButtons = [...document.querySelectorAll('.mode-btn')];
  const pickerTitle = document.getElementById('picker-title');
  const pickerCount = document.getElementById('picker-count');
  const refreshPickerBtn = document.getElementById('refresh-picker-btn');
  const pickerSearchInput = document.getElementById('picker-search');
  const pickerList = document.getElementById('picker-list');

  const customTitle = document.getElementById('custom-title');
  const addAppForm = document.getElementById('add-app-form');
  const appNameInput = document.getElementById('app-name');
  const appPathInput = document.getElementById('app-path');
  const browseBtn = document.getElementById('browse-btn');
  const customAddBtn = document.getElementById('custom-add-btn');
  const formFeedback = document.getElementById('form-feedback');

  const iconLoader = createLazyIconLoader(pickerList, api);

  let selectedArc = 1;
  let pickerMode = 'apps';
  let windowsApps = [];
  let windowsAppsLoaded = false;
  let windowsAppsLoading = false;
  let frequentFolders = [];
  let foldersLoaded = false;

  function setFeedback(message, isError = false) {
    formFeedback.textContent = message;
    formFeedback.classList.toggle('error', isError);
  }

  function isTotalFull() {
    return getItems().length >= MAX_TOTAL_ITEMS;
  }

  function isArcFull(arcNum) {
    return getArcCounts(getItems())[arcNum] >= ARC_LIMITS[arcNum];
  }

  function isAlreadyAdded(itemPath) {
    const normalized = itemPath.toLowerCase();
    return getItems().some((item) => (item.path || '').toLowerCase() === normalized);
  }

  function syncCapacityUI() {
    const items = getItems();
    const counts = getArcCounts(items);
    const totalFull = items.length >= MAX_TOTAL_ITEMS;

    if (!totalFull && isArcFull(selectedArc)) {
      selectedArc = firstAvailableArc(items);
    }

    arcTargetButtons.forEach((btn) => {
      const arcNum = Number(btn.dataset.arc);
      const count = counts[arcNum];
      const limit = ARC_LIMITS[arcNum];
      const capEl = btn.querySelector('[data-arc-cap]');
      if (capEl) capEl.textContent = `${count}/${limit}`;
      btn.classList.toggle('active', arcNum === selectedArc);
      btn.classList.toggle('full', count >= limit);
    });

    customAddBtn.disabled = totalFull || isArcFull(selectedArc);

    if (totalFull) {
      setFeedback(`Maximum ${MAX_TOTAL_ITEMS} items reached (5 + 7 + 9).`, true);
    } else if (isArcFull(selectedArc)) {
      setFeedback(
        `${ARC_META[selectedArc].title} is full (${counts[selectedArc]}/${ARC_LIMITS[selectedArc]}).`,
        true
      );
    }
  }

  function ensureDataLoaded() {
    if (pickerMode === 'apps' && !windowsAppsLoaded && !windowsAppsLoading) {
      loadWindowsApps(false);
    } else if (pickerMode === 'folders' && !foldersLoaded) {
      loadFrequentFolders();
    }
  }

  function updateButtons() {
    const blocked = isTotalFull() || isArcFull(selectedArc);
    pickerList.querySelectorAll('.app-row[data-path]').forEach((li) => {
      const btn = li.querySelector('button');
      if (!btn) return;
      const added = isAlreadyAdded(li.dataset.path);
      btn.className = added || blocked ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm';
      btn.textContent = added ? 'Added' : blocked ? 'Full' : 'Add';
      btn.disabled = added || blocked;
    });
  }

  function renderList() {
    iconLoader.reset();

    if (pickerMode === 'apps' && windowsAppsLoading) {
      pickerCount.textContent = 'Loading...';
      pickerList.innerHTML = '<li class="empty-state">Loading Windows applications...</li>';
      return;
    }

    const source = pickerMode === 'folders' ? frequentFolders : windowsApps;
    const query = pickerSearchInput.value.trim().toLowerCase();
    const filtered = query
      ? source.filter(
          (item) =>
            item.name.toLowerCase().includes(query) || item.path.toLowerCase().includes(query)
        )
      : source;

    pickerList.innerHTML = '';
    pickerCount.textContent = `${filtered.length} ${filtered.length === 1 ? 'item' : 'items'}`;

    if (!filtered.length) {
      pickerList.innerHTML = `<li class="empty-state">No matching ${pickerMode === 'folders' ? 'folders' : 'applications'} found.</li>`;
      return;
    }

    const blocked = isTotalFull() || isArcFull(selectedArc);
    const fragment = document.createDocumentFragment();

    filtered.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'app-row';
      li.dataset.path = item.path;
      li.dataset.name = item.name;

      const iconBox = createIconElement(item.name, iconLoader.getCached(item.path));

      const info = document.createElement('div');
      info.className = 'app-row-info';

      const nameEl = document.createElement('div');
      nameEl.className = 'app-row-name';
      nameEl.textContent = item.name;
      nameEl.title = item.path;
      info.appendChild(nameEl);

      if (pickerMode === 'folders') {
        const pathEl = document.createElement('div');
        pathEl.className = 'app-row-path';
        pathEl.textContent = item.path;
        info.appendChild(pathEl);
      }

      const added = isAlreadyAdded(item.path);
      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = added || blocked ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm';
      addBtn.textContent = added ? 'Added' : blocked ? 'Full' : 'Add';
      addBtn.disabled = added || blocked;
      addBtn.addEventListener('click', async () => {
        try {
          await onAddItem({
            name: item.name,
            path: item.path,
            arc: selectedArc,
            type: pickerMode === 'folders' ? 'folder' : 'app',
          });
          setFeedback(`Added "${item.name}" to ${ARC_META[selectedArc].title}.`);
        } catch (err) {
          setFeedback(err.message || 'Could not add item.', true);
        }
      });

      li.appendChild(iconBox);
      li.appendChild(info);
      li.appendChild(addBtn);
      fragment.appendChild(li);
      iconLoader.observeIfNeeded(li, item.path);
    });

    pickerList.appendChild(fragment);
    pickerList.scrollTop = 0;
  }

  function setMode(mode) {
    pickerMode = mode;
    if (mode === 'folders') {
      selectedArc = 3;
    }

    modeButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });

    if (mode === 'folders') {
      pickerTitle.textContent = 'Frequent Folders (3rd Arc)';
      pickerSearchInput.placeholder = 'Search Windows folders...';
      customTitle.textContent = 'Custom Folder (3rd Arc)';
      appNameInput.placeholder = 'Folder name';
      appPathInput.placeholder = 'Folder path (e.g. D:\\Projects)';
    } else {
      pickerTitle.textContent = 'Windows Applications';
      pickerSearchInput.placeholder = 'Search Windows apps (e.g. Chrome, Calculator)...';
      customTitle.textContent = 'Custom App';
      appNameInput.placeholder = 'App name';
      appPathInput.placeholder = 'Executable path';
    }

    pickerSearchInput.value = '';
    appNameInput.value = '';
    appPathInput.value = '';
    setFeedback('');
    syncCapacityUI();
    ensureDataLoaded();
    renderList();
  }

  async function loadWindowsApps(forceRefresh = false) {
    windowsAppsLoading = true;
    refreshPickerBtn.disabled = true;
    if (pickerMode === 'apps') renderList();

    try {
      windowsApps = await api.getWindowsApps(forceRefresh);
      windowsAppsLoaded = true;
    } finally {
      windowsAppsLoading = false;
      refreshPickerBtn.disabled = false;
      if (pickerMode === 'apps') renderList();
    }
  }

  async function loadFrequentFolders() {
    frequentFolders = await api.getFrequentFolders();
    foldersLoaded = true;
    if (pickerMode === 'folders') renderList();
  }

  arcTargetButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedArc = Number(btn.dataset.arc);
      if (selectedArc !== 3 && pickerMode === 'folders') {
        setMode('apps');
        return;
      }
      setFeedback('');
      syncCapacityUI();
      updateButtons();
    });
  });

  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => setMode(btn.dataset.mode));
  });

  pickerSearchInput.addEventListener('input', renderList);

  refreshPickerBtn.addEventListener('click', () => {
    iconLoader.clearCache();
    if (pickerMode === 'folders') {
      loadFrequentFolders();
    } else {
      loadWindowsApps(true);
    }
  });

  browseBtn.addEventListener('click', async () => {
    const picked =
      pickerMode === 'folders' ? await api.browseFolder() : await api.browseAppFile();
    if (!picked) return;
    appPathInput.value = picked.path;
    if (!appNameInput.value.trim()) {
      appNameInput.value = picked.name;
    }
    setFeedback('');
  });

  addAppForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = appNameInput.value.trim();
    const appPath = appPathInput.value.trim();
    if (!name || !appPath) {
      setFeedback('Name and path required.', true);
      return;
    }

    try {
      await onAddItem({
        name,
        path: appPath,
        arc: selectedArc,
        type: pickerMode === 'folders' ? 'folder' : 'app',
      });
      appNameInput.value = '';
      appPathInput.value = '';
      setFeedback(`Added "${name}" to ${ARC_META[selectedArc].title}.`);
    } catch (err) {
      setFeedback(err.message || 'Failed to add item.', true);
    }
  });

  return {
    openForArc(arcNum) {
      selectedArc = arcNum || firstAvailableArc(getItems());
      setMode(ARC_META[selectedArc].defaultMode);
    },
    onTabActivated: ensureDataLoaded,
    refreshState() {
      syncCapacityUI();
      updateButtons();
    },
    clearFeedback() {
      setFeedback('');
    },
  };
}
