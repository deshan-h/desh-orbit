import { createIconElement } from './iconUtils.js';

/**
 * Shared cached catalog for installed Windows apps and frequent folders.
 */
export function createPickerCatalog(api) {
  let windowsApps = [];
  let windowsAppsLoaded = false;
  let windowsAppsPromise = null;
  let frequentFolders = [];
  let foldersLoaded = false;
  let foldersPromise = null;

  async function getWindowsApps(forceRefresh = false) {
    if (!forceRefresh && windowsAppsLoaded) return windowsApps;
    if (!forceRefresh && windowsAppsPromise) return windowsAppsPromise;

    windowsAppsPromise = api.getWindowsApps(forceRefresh).then((list) => {
      windowsApps = Array.isArray(list) ? list : [];
      windowsAppsLoaded = true;
      windowsAppsPromise = null;
      return windowsApps;
    });
    return windowsAppsPromise;
  }

  async function getFrequentFolders(forceRefresh = false) {
    if (!forceRefresh && foldersLoaded) return frequentFolders;
    if (!forceRefresh && foldersPromise) return foldersPromise;

    foldersPromise = api.getFrequentFolders().then((list) => {
      frequentFolders = Array.isArray(list) ? list : [];
      foldersLoaded = true;
      foldersPromise = null;
      return frequentFolders;
    });
    return foldersPromise;
  }

  return {
    getWindowsApps,
    getFrequentFolders,
    isAppsLoading: () => Boolean(windowsAppsPromise),
  };
}

/**
 * Filter items by search query and build standard picker list rows.
 */
export function buildPickerRow(item, { mode, added, blocked, cachedIcon, onPick }) {
  const li = document.createElement('li');
  li.className = 'app-row';
  li.dataset.path = item.path;
  li.dataset.name = item.name;

  const iconBox = createIconElement(item.name, cachedIcon);

  const info = document.createElement('div');
  info.className = 'app-row-info';

  const nameEl = document.createElement('div');
  nameEl.className = 'app-row-name';
  nameEl.textContent = item.name;
  nameEl.title = item.path;
  info.appendChild(nameEl);

  if (mode === 'folders') {
    const pathEl = document.createElement('div');
    pathEl.className = 'app-row-path';
    pathEl.textContent = item.path;
    info.appendChild(pathEl);
  }

  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = added || blocked ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm';
  addBtn.textContent = added ? 'Added' : blocked ? 'Full' : 'Add';
  addBtn.disabled = added || blocked;
  addBtn.addEventListener('click', () => onPick(item));

  li.appendChild(iconBox);
  li.appendChild(info);
  li.appendChild(addBtn);
  return li;
}
