export function initAboutModal({ api }) {
  const aboutUsBtn = document.getElementById('about-us-btn');
  const aboutModal = document.getElementById('about-modal');
  const closeAboutBtn = document.getElementById('close-about-btn');
  const externalLinkButtons = [...document.querySelectorAll('#about-modal [data-url]')];

  function open() {
    aboutModal.classList.remove('hidden');
  }

  function close() {
    aboutModal.classList.add('hidden');
  }

  aboutUsBtn.addEventListener('click', open);
  closeAboutBtn.addEventListener('click', close);

  aboutModal.addEventListener('click', (event) => {
    if (event.target === aboutModal) {
      close();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !aboutModal.classList.contains('hidden')) {
      close();
    }
  });

  externalLinkButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      api.openExternal(btn.dataset.url);
    });
  });
}
