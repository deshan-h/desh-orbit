export const THEME_PRESETS = {
  cyan: {
    label: 'Cyan Blue',
    accent: '#38bdf8',
    accentLight: '#7dd3fc',
    accentStrong: '#0284c7',
    accentSoft: 'rgba(56, 189, 248, 0.16)',
    accentPill: 'rgba(2, 132, 199, 0.54)',
    accentGlassTop: 'rgba(56, 189, 248, 0.34)',
    accentGlassBottom: 'rgba(12, 74, 110, 0.62)',
    accentFrame: 'rgba(56, 189, 248, 0.78)',
    accentBorder: 'rgba(56, 189, 248, 0.45)',
    accentGlow: 'rgba(56, 189, 248, 0.42)',
  },
  emerald: {
    label: 'Emerald Mint',
    accent: '#34d399',
    accentLight: '#6ee7b7',
    accentStrong: '#059669',
    accentSoft: 'rgba(52, 211, 153, 0.16)',
    accentPill: 'rgba(5, 150, 105, 0.54)',
    accentGlassTop: 'rgba(52, 211, 153, 0.34)',
    accentGlassBottom: 'rgba(6, 78, 59, 0.62)',
    accentFrame: 'rgba(52, 211, 153, 0.78)',
    accentBorder: 'rgba(52, 211, 153, 0.45)',
    accentGlow: 'rgba(52, 211, 153, 0.42)',
  },
  violet: {
    label: 'Royal Violet',
    accent: '#a78bfa',
    accentLight: '#c4b5fd',
    accentStrong: '#7c3aed',
    accentSoft: 'rgba(167, 139, 250, 0.16)',
    accentPill: 'rgba(124, 58, 237, 0.54)',
    accentGlassTop: 'rgba(167, 139, 250, 0.34)',
    accentGlassBottom: 'rgba(76, 29, 149, 0.62)',
    accentFrame: 'rgba(167, 139, 250, 0.78)',
    accentBorder: 'rgba(167, 139, 250, 0.45)',
    accentGlow: 'rgba(167, 139, 250, 0.42)',
  },
  amber: {
    label: 'Sunset Amber',
    accent: '#fbbf24',
    accentLight: '#fcd34d',
    accentStrong: '#d97706',
    accentSoft: 'rgba(251, 191, 36, 0.16)',
    accentPill: 'rgba(180, 83, 9, 0.56)',
    accentGlassTop: 'rgba(251, 191, 36, 0.34)',
    accentGlassBottom: 'rgba(120, 53, 15, 0.62)',
    accentFrame: 'rgba(251, 191, 36, 0.78)',
    accentBorder: 'rgba(251, 191, 36, 0.45)',
    accentGlow: 'rgba(251, 191, 36, 0.42)',
  },
};

/**
 * Apply the selected accent theme variables onto :root so CSS stays unified.
 */
export function applyThemeVariables(themeKey) {
  const palette = THEME_PRESETS[themeKey] || THEME_PRESETS.cyan;
  const root = document.documentElement.style;
  root.setProperty('--accent', palette.accent);
  root.setProperty('--accent-light', palette.accentLight);
  root.setProperty('--accent-strong', palette.accentStrong);
  root.setProperty('--accent-soft', palette.accentSoft);
  root.setProperty('--accent-pill', palette.accentPill);
  root.setProperty('--accent-glass-top', palette.accentGlassTop);
  root.setProperty('--accent-glass-bottom', palette.accentGlassBottom);
  root.setProperty('--accent-frame', palette.accentFrame);
  root.setProperty('--accent-border', palette.accentBorder);
  root.setProperty('--accent-glow', palette.accentGlow);
  return palette;
}
