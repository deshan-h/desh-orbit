import { ARC_LIMITS, ARC_META, MAX_TOTAL_ITEMS, getArcCounts } from './constants.js';
import { createIconElement } from './iconUtils.js';

export function createArcSectionsTab({ onDeleteItem, onRequestAdd }) {
  const appsCount = document.getElementById('apps-count');
  const totalLimitPill = document.getElementById('total-limit-pill');
  const arcSectionsEl = document.getElementById('arc-sections');
  const goAddAppBtn = document.getElementById('go-add-app-btn');

  goAddAppBtn.addEventListener('click', () => onRequestAdd(null));

  function render(items) {
    const counts = getArcCounts(items);
    const total = items.length;
    const totalFull = total >= MAX_TOTAL_ITEMS;

    appsCount.textContent = `${total} / ${MAX_TOTAL_ITEMS}`;
    totalLimitPill.textContent = totalFull
      ? `${total} / ${MAX_TOTAL_ITEMS} (Full)`
      : `${total} / ${MAX_TOTAL_ITEMS} total`;
    totalLimitPill.classList.toggle('full', totalFull);
    goAddAppBtn.disabled = totalFull;

    arcSectionsEl.innerHTML = '';

    [1, 2, 3].forEach((arcNum) => {
      const meta = ARC_META[arcNum];
      const limit = ARC_LIMITS[arcNum];
      const count = counts[arcNum];

      const section = document.createElement('div');
      section.className = 'arc-section';

      const head = document.createElement('div');
      head.className = 'arc-section-head';

      const titleWrap = document.createElement('div');
      titleWrap.className = 'arc-section-title';
      titleWrap.innerHTML = `<span>${meta.title}</span><span class="arc-section-hint">${meta.hint}</span>`;

      const rightControls = document.createElement('div');
      rightControls.className = 'section-title-group';

      const pill = document.createElement('span');
      pill.className = count >= limit ? 'status-pill full' : 'status-pill';
      pill.textContent = `${count} / ${limit}`;

      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'btn btn-secondary btn-xs';
      addBtn.textContent = meta.addLabel;
      addBtn.disabled = count >= limit || totalFull;
      addBtn.addEventListener('click', () => onRequestAdd(arcNum));

      rightControls.appendChild(pill);
      rightControls.appendChild(addBtn);
      head.appendChild(titleWrap);
      head.appendChild(rightControls);
      section.appendChild(head);

      const arcItems = items
        .map((entry, globalIndex) => ({ entry, globalIndex }))
        .filter(({ entry }) => (Number(entry.arc) || 1) === arcNum);

      if (!arcItems.length) {
        const empty = document.createElement('div');
        empty.className = 'arc-empty';
        empty.textContent =
          arcNum === 3
            ? 'No folders or apps in 3rd Arc yet.'
            : `No apps in ${meta.title} yet.`;
        section.appendChild(empty);
      } else {
        const ul = document.createElement('ul');
        ul.className = 'item-list';

        arcItems.forEach(({ entry, globalIndex }) => {
          const li = document.createElement('li');
          li.className = 'app-row';

          const info = document.createElement('div');
          info.className = 'app-row-info';

          const nameEl = document.createElement('div');
          nameEl.className = 'app-row-name';
          nameEl.textContent = entry.name;

          const pathEl = document.createElement('div');
          pathEl.className = 'app-row-path';
          pathEl.textContent = entry.path;
          pathEl.title = entry.path;

          info.appendChild(nameEl);
          info.appendChild(pathEl);

          const deleteBtn = document.createElement('button');
          deleteBtn.type = 'button';
          deleteBtn.className = 'btn btn-danger';
          deleteBtn.textContent = 'Delete';
          deleteBtn.addEventListener('click', () => onDeleteItem(globalIndex));

          li.appendChild(createIconElement(entry.name, entry.icon));
          li.appendChild(info);
          li.appendChild(deleteBtn);
          ul.appendChild(li);
        });

        section.appendChild(ul);
      }

      arcSectionsEl.appendChild(section);
    });
  }

  return { render };
}
