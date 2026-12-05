export const ARC_LIMITS = { 1: 5, 2: 7, 3: 9 };
export const MAX_TOTAL_ITEMS = 21;

export const ARC_META = {
  1: { title: '1st Arc', hint: 'Apps (max 5)', addLabel: '+ Add App', defaultMode: 'apps' },
  2: { title: '2nd Arc', hint: 'Apps (max 7)', addLabel: '+ Add App', defaultMode: 'apps' },
  3: {
    title: '3rd Arc',
    hint: 'Frequent Folders & Apps (max 9)',
    addLabel: '+ Add Folder',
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
  const counts = { 1: 0, 2: 0, 3: 0 };
  items.forEach((entry) => {
    const arc = [1, 2, 3].includes(Number(entry.arc)) ? Number(entry.arc) : 1;
    counts[arc] += 1;
  });
  return counts;
}

export function firstAvailableArc(items) {
  const counts = getArcCounts(items);
  return [1, 2, 3].find((a) => counts[a] < ARC_LIMITS[a]) || 1;
}
