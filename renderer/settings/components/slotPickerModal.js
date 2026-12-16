import { ARC_LIMITS, ARC_META, getArcCounts } from './constants.js';
import { createLazyIconLoader } from './iconUtils.js';
import { buildPickerRow } from './pickerCatalog.js';

export function createSlotPickerModal({ api, catalog, getItems, onAddItem }) {
  const modal = document.getElementById('slot-picker-modal');
  const titleEl = document.getElementById('slot-picker-title');
  const closeBtn = document.getElementById('close-slot-picker-btn');
  const modeButtons = [...modal.querySelectorAll('[data-modal-mode]')];
  const searchInput = document.getElementById('slot-picker-search');
  const browseBtn = document.getElementById('slot-picker-browse-btn');
  const listEl = document.getElementById('slot-picker-list');
  const feedbackEl = document.getElementById('slot-picker-feedback');

  const iconLoader = createLazyIconLoader(listEl, api);
  let targetArc = 1;
  let mode = 'apps';
  let itemsSource = [];
  let isLoading = false;

  function setFeedback(msg, isError = false) {
    feedbackEl.textContent = msg;
    feedbackEl.classList.toggle('error', isError);
  }

  function isAlreadyAdded(itemPath) {
    const norm = (itemPath || '').toLowerCase();
    return getItems().some((entry) => (entry.path || '').toLowerCase() === norm);
  }

  async function pickAndClose(item, itemType) {
    try {
      await onAddItem({
        name: item.name,
        path: item.path,
        arc: targetArc,
        type: itemType,
      });
      close();
    } catch (err) {
      setFeedback(err.message || 'Could not add item.', true);
    }
  }

  function render() {
    iconLoader.reset();

    if (isLoading) {
      listEl.innerHTML = '<li class="empty-state">Loading applications...</li>';
      return;
    }

    const q = searchInput.value.trim().toLowerCase();
    const filtered = q
      ? itemsSource.filter(
          (i) => i.name.toLowerCase().includes(q) || i.path.toLowerCase().includes(q)
        )
      : itemsSource;

    listEl.innerHTML = '';
    if (!filtered.length) {
      listEl.innerHTML = `<li class="empty-state">No matching ${mode === 'folders' ? 'folders' : 'applications'} found.</li>`;
      return;
    }

    const counts = getArcCounts(getItems());
    const blocked = (counts[targetArc] || 0) >= ARC_LIMITS[targetArc];
    const frag = document.createDocumentFragment();

    filtered.forEach((item) => {
      const row = buildPickerRow(item, {
        mode,
        added: isAlreadyAdded(item.path),
        blocked,
        cachedIcon: iconLoader.getCached(item.path),
        onPick: (picked) => pickAndClose(picked, mode === 'folders' ? 'folder' : 'app'),
      });
      frag.appendChild(row);
      iconLoader.observeIfNeeded(row, item.path);
    });

    listEl.appendChild(frag);
    listEl.scrollTop = 0;
  }

  async function loadCurrentMode() {
    isLoading = mode === 'apps' && catalog.isAppsLoading();
    if (mode === 'apps') {
      isLoading = true;
      render();
      itemsSource = await catalog.getWindowsApps();
      isLoading = false;
    } else {
      itemsSource = await catalog.getFrequentFolders();
      isLoading = false;
    }
    if (!modal.classList.contains('hidden')) {
      render();
    }
  }

  function setMode(nextMode) {
    mode = nextMode;
    modeButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.modalMode === mode);
    });
    searchInput.placeholder =
      mode === 'folders' ? 'Search Windows folders...' : 'Search Windows apps...';
    searchInput.value = '';
    setFeedback('');
    loadCurrentMode();
  }

  function open(arcNum) {
    targetArc = Number.isInteger(arcNum) ? arcNum : 1;
    const meta = ARC_META[targetArc] || ARC_META[1];
    titleEl.textContent = `Add to ${meta.title}`;
    modal.classList.remove('hidden');
    setMode(meta.defaultMode || 'apps');
    setTimeout(() => searchInput.focus(), 40);
  }

  function close() {
    modal.classList.add('hidden');
    setFeedback('');
  }

  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => setMode(btn.dataset.modalMode));
  });

  searchInput.addEventListener('input', render);
  closeBtn.addEventListener('click', close);

  browseBtn.addEventListener('click', async () => {
    const picked = mode === 'folders' ? await api.browseFolder() : await api.browseAppFile();
    if (!picked) return;
    await pickAndClose(picked, mode === 'folders' ? 'folder' : 'app');
  });

  modal.addEventListener('click', (event) => {
    if (event.target === modal) close();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !modal.classList.contains('hidden')) {
      close();
    }
  });

  return { open, close };
}
