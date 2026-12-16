import { CORNER_LABELS } from './constants.js';
import { THEME_PRESETS, applyThemeVariables } from '../../shared/themePresets.js';

export function createGeneralTab({ api }) {
  const cornerButtons = [...document.querySelectorAll('.corner-btn')];
  const positionStatus = document.getElementById('position-status');
  const themeButtons = [...document.querySelectorAll('.theme-btn')];
  const themeStatus = document.getElementById('theme-status');
  const autoFadeToggle = document.getElementById('autofade-toggle');
  const startupToggle = document.getElementById('startup-toggle');
  const edgeMarginSlider = document.getElementById('edge-margin-slider');
  const edgeMarginValue = document.getElementById('edge-margin-value');
  const bubbleSizeSlider = document.getElementById('bubble-size-slider');
  const bubbleSizeValue = document.getElementById('bubble-size-value');

  function updateSliderDisplay(sliderEl, valueEl, rawVal, { min, max, fallback }) {
    const val = Number.isFinite(Number(rawVal))
      ? Math.max(min, Math.min(max, Math.round(Number(rawVal))))
      : fallback;
    if (sliderEl) {
      sliderEl.value = String(val);
      const pct = ((val - min) / (max - min)) * 100;
      sliderEl.style.setProperty('--slider-pct', `${pct}%`);
    }
    if (valueEl) {
      valueEl.textContent = `${val} px`;
    }
  }

  function wireRangeSlider(sliderEl, valueEl, key, bounds) {
    if (!sliderEl) return;
    let debounceTimer = null;

    sliderEl.addEventListener('input', () => {
      const nextVal = Number(sliderEl.value);
      updateSliderDisplay(sliderEl, valueEl, nextVal, bounds);
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        api.setAppearance({ [key]: nextVal });
      }, 35);
    });

    sliderEl.addEventListener('change', async () => {
      if (debounceTimer) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
      const updated = await api.setAppearance({ [key]: Number(sliderEl.value) });
      renderAppearance(updated);
    });
  }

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
    updateSliderDisplay(edgeMarginSlider, edgeMarginValue, appearance && appearance.edgeMargin, {
      min: 0,
      max: 60,
      fallback: 12,
    });
    updateSliderDisplay(bubbleSizeSlider, bubbleSizeValue, appearance && appearance.bubbleSize, {
      min: 32,
      max: 56,
      fallback: 42,
    });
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

  wireRangeSlider(edgeMarginSlider, edgeMarginValue, 'edgeMargin', {
    min: 0,
    max: 60,
    fallback: 12,
  });
  wireRangeSlider(bubbleSizeSlider, bubbleSizeValue, 'bubbleSize', {
    min: 32,
    max: 56,
    fallback: 42,
  });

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
