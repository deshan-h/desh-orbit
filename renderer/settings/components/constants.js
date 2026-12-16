export const ARC_LIMITS = { 0: 3, 1: 4, 2: 6 };
export const ARC_ORDER = [0, 1, 2];
export const MAX_TOTAL_ITEMS = 13;

export const ARC_META = {
  0: {
    title: 'Inner Arc',
    shortTitle: 'Inner',
    hint: 'Quick Hub & Shortcuts (max 3)',
    addLabel: '+ Add to Inner',
    defaultMode: 'apps',
  },
  1: {
    title: '1st Arc',
    shortTitle: '1st Arc',
    hint: 'Primary Apps (max 4)',
    addLabel: '+ Add to 1st',
    defaultMode: 'apps',
  },
  2: {
    title: '2nd Arc',
    shortTitle: '2nd Arc',
    hint: 'Outer Apps & Folders (max 6)',
    addLabel: '+ Add to 2nd',
    defaultMode: 'folders',
  },
};

export const CORNER_LABELS = {
  'top-left': 'Top Left',
  'top-right': 'Top Right',
  'bottom-left': 'Bottom Left',
  'bottom-right': 'Bottom Right',
};

export function getArcCounts(items) {
  const counts = { 0: 0, 1: 0, 2: 0 };
  items.forEach((entry) => {
    const raw = Number(entry.arc);
    const arc = ARC_ORDER.includes(raw) ? raw : 1;
    counts[arc] += 1;
  });
  return counts;
}

export function firstAvailableArc(items) {
  const counts = getArcCounts(items);
  return [1, 2, 0].find((a) => counts[a] < ARC_LIMITS[a]) ?? 1;
}
