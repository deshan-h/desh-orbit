import { CORNER_LABELS } from './constants.js';
import { THEME_PRESETS, applyThemeVariables } from '../../shared/themePresets.js';

export function createGeneralTab({ api }) {
  const cornerButtons = [...document.querySelectorAll('.corner-btn')];
  const positionStatus = document.getElementById('position-status');
  const themeButtons = [...document.querySelectorAll('.theme-btn')];
  const themeStatus = document.getElementById('theme-status');
  const autoFadeToggle = document.getElementById('autofade-toggle');
  const startupToggle = document.getElementById('startup-toggle');

  function renderPosition(position) {
    if (!position) return;
    positionStatus.textContent = CORNER_LABELS[position.corner] || '';
    cornerButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.corner === position.corner);
    });
  }

  function renderAppearance(appearance) {
    const theme = appearance && THEME_PRESETS[appearance.theme] ? appearance.theme : 'cyan';
    const palette = applyThemeVariables(theme);
    if (themeStatus) themeStatus.textContent = palette.label;
    themeButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.theme === theme);
    });
    if (autoFadeToggle) {
      autoFadeToggle.checked = Boolean(appearance && appearance.autoFade !== false);
    }
  }

  function renderStartup(enabled) {
    startupToggle.checked = Boolean(enabled);
  }

  cornerButtons.forEach((btn) => {
    btn.addEventListener('click', async () => {
      const updated = await api.setPositionPreset(btn.dataset.corner);
      renderPosition(updated);
    });
  });

  themeButtons.forEach((btn) => {
    btn.addEventListener('click', async () => {
      const updated = await api.setAppearance({ theme: btn.dataset.theme });
      renderAppearance(updated);
    });
  });

  if (autoFadeToggle) {
    autoFadeToggle.addEventListener('change', async () => {
      autoFadeToggle.disabled = true;
      try {
        const updated = await api.setAppearance({ autoFade: autoFadeToggle.checked });
        renderAppearance(updated);
      } finally {
        autoFadeToggle.disabled = false;
      }
    });
  }

  startupToggle.addEventListener('change', async () => {
    startupToggle.disabled = true;
    try {
      const actualState = await api.setLaunchOnStartup(startupToggle.checked);
      renderStartup(actualState);
    } finally {
      startupToggle.disabled = false;
    }
  });

  api.onPositionUpdated(renderPosition);
  api.onAppearanceUpdated(renderAppearance);

  return {
    renderPosition,
    renderAppearance,
    renderStartup,
  };
}
