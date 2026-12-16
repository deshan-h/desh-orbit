export function initAboutTab({ api }) {
  const externalLinkButtons = [...document.querySelectorAll('#tab-about [data-url]')];

  externalLinkButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      api.openExternal(btn.dataset.url);
    });
  });
}
