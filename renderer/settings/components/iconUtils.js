export function setIconContent(iconBox, name, iconDataUrl) {
  iconBox.innerHTML = '';
  if (iconDataUrl) {
    const img = document.createElement('img');
    img.src = iconDataUrl;
    img.alt = name;
    iconBox.appendChild(img);
  } else {
    const fallback = document.createElement('span');
    fallback.className = 'app-row-fallback';
    fallback.textContent = (name || '?').charAt(0).toUpperCase();
    iconBox.appendChild(fallback);
  }
}

export function createIconElement(name, iconDataUrl) {
  const iconBox = document.createElement('div');
  iconBox.className = 'app-row-icon';
  setIconContent(iconBox, name, iconDataUrl);
  return iconBox;
}

/**
 * Create a lazy IntersectionObserver-based icon loader for scrollable lists.
 */
export function createLazyIconLoader(rootEl, api) {
  const cache = new Map();
  let observer = null;
  const pendingTargets = new Map();
  let batchTimer = null;

  async function flush() {
    batchTimer = null;
    if (!pendingTargets.size) return;

    const batch = new Map(pendingTargets);
    pendingTargets.clear();

    const missingPaths = [...batch.keys()].filter((p) => !cache.has(p));
    if (!missingPaths.length) return;

    const loaded = await api.getAppIcons(missingPaths);
    for (const [appPath, dataUrl] of Object.entries(loaded)) {
      cache.set(appPath, dataUrl);
      const targets = batch.get(appPath) || [];
      targets.forEach(({ iconBox, name }) => {
        if (iconBox.isConnected) {
          setIconContent(iconBox, name, dataUrl);
        }
      });
    }
  }

  function queue(appPath, name, iconBox) {
    if (!pendingTargets.has(appPath)) {
      pendingTargets.set(appPath, []);
    }
    pendingTargets.get(appPath).push({ iconBox, name });
    if (!batchTimer) {
      batchTimer = setTimeout(flush, 16);
    }
  }

  function reset() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    pendingTargets.clear();
    if (batchTimer) {
      clearTimeout(batchTimer);
      batchTimer = null;
    }

    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const li = entry.target;
          observer.unobserve(li);
          const itemPath = li.dataset.path;
          const name = li.dataset.name;
          const iconBox = li.querySelector('.app-row-icon');
          if (!itemPath || !iconBox) return;

          if (cache.has(itemPath)) {
            setIconContent(iconBox, name, cache.get(itemPath));
          } else {
            queue(itemPath, name, iconBox);
          }
        });
      },
      { root: rootEl, rootMargin: '140px 0px' }
    );
  }

  return {
    reset,
    clearCache: () => cache.clear(),
    getCached: (itemPath) => cache.get(itemPath) || null,
    observeIfNeeded(li, itemPath) {
      if (!cache.has(itemPath) && observer) {
        observer.observe(li);
      }
    },
  };
}
