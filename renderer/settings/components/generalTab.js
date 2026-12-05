import { CORNER_LABELS } from './constants.js';

export function createGeneralTab({ api }) {
  const cornerButtons = [...document.querySelectorAll('.corner-btn')];
  const positionStatus = document.getElementById('position-status');
  const startupToggle = document.getElementById('startup-toggle');

  function renderPosition(position) {
    if (!position) return;
    positionStatus.textContent = CORNER_LABELS[position.corner] || '';
    cornerButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.corner === position.corner);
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

  return {
    renderPosition,
    renderStartup,
  };
}
