export function createClipboardTool({ api }) {
  const searchInput = document.getElementById('clip-search');
  const clearBtn = document.getElementById('clip-clear-btn');
  const feedbackEl = document.getElementById('clip-feedback');
  const listEl = document.getElementById('clip-list');

  let history = [];

  function render() {
    const query = searchInput.value.trim().toLowerCase();
    const filtered = query
      ? history.filter((item) => item.text.toLowerCase().includes(query))
      : history;

    listEl.innerHTML = '';
    if (!filtered.length) {
      const empty = document.createElement('li');
      empty.className = 'clip-empty';
      empty.textContent = history.length
        ? 'No matching copied items.'
        : 'Copy any text or link to see it saved here.';
      listEl.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'clip-item';
      li.title = item.text;

      const textSpan = document.createElement('span');
      textSpan.className = 'clip-text';
      textSpan.textContent = item.text.replace(/\s+/g, ' ').trim();

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'clip-del';
      delBtn.textContent = '✕';
      delBtn.title = 'Remove';
      delBtn.addEventListener('click', async (event) => {
        event.stopPropagation();
        history = await api.deleteClipboardItem(item.id);
        render();
      });

      li.addEventListener('click', async () => {
        await api.copyClipboardItem(item.text);
        feedbackEl.textContent = 'Copied to clipboard!';
        setTimeout(() => {
          if (feedbackEl.textContent === 'Copied to clipboard!') {
            feedbackEl.textContent = 'Click any item to copy';
          }
        }, 1200);
      });

      li.appendChild(textSpan);
      li.appendChild(delBtn);
      fragment.appendChild(li);
    });

    listEl.appendChild(fragment);
  }

  searchInput.addEventListener('input', render);

  clearBtn.addEventListener('click', async () => {
    history = await api.clearClipboardHistory();
    render();
  });

  api.onClipboardUpdated((nextHistory) => {
    history = nextHistory || [];
    render();
  });

  return {
    async init() {
      history = (await api.getClipboardHistory()) || [];
      render();
    },
  };
}
