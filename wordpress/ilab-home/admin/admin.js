// Admin page «Новая главная»: rows of lists (add, move, remove) and pictures from the media library.
(() => {
  const form = document.querySelector('.ilh-form');
  if (!form) return;
  let uid = Date.now();

  // Tables: as many columns as the header has.
  form.querySelectorAll('.ilh-table').forEach((t) => t.style.setProperty('--cols', t.querySelectorAll('.ilh-th span').length));

  form.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-ilh-add')) {
      const list = b.closest('.ilh-list');
      const tpl = list.querySelector(':scope > template');
      const depth = list.dataset.depth;
      const html = tpl.innerHTML.split(`__N${depth}__`).join(String(uid++));
      list.querySelector(':scope > .ilh-rows').insertAdjacentHTML('beforeend', html);
      const added = list.querySelector(':scope > .ilh-rows').lastElementChild;
      added.querySelector('input:not([type=hidden]), textarea, select')?.focus();
      return;
    }
    const row = b.closest('.ilh-row');
    if (b.hasAttribute('data-ilh-up') || b.hasAttribute('data-ilh-down')) {
      e.preventDefault();
      const next = b.hasAttribute('data-ilh-up') ? row.previousElementSibling : row.nextElementSibling;
      if (next) b.hasAttribute('data-ilh-up') ? next.before(row) : next.after(row);
      b.focus();
      return;
    }
    if (b.hasAttribute('data-ilh-remove')) {
      e.preventDefault();
      const title = row.querySelector('.ilh-row__t')?.textContent ?? '';
      if (confirm(`Удалить «${title}»? Изменение сохранится после кнопки «Сохранить».`)) row.remove();
      return;
    }
    if (b.hasAttribute('data-ilh-remove-tr')) { b.closest('.ilh-tr').remove(); return; }
    if (b.hasAttribute('data-ilh-confirm') && !confirm(b.dataset.ilhConfirm)) { e.preventDefault(); return; }
    if (b.hasAttribute('data-ilh-pick')) {
      const box = b.closest('.ilh-img');
      const input = box.querySelector('input');
      const img = box.querySelector('img');
      const frame = wp.media({ title: 'Выберите картинку', button: { text: 'Поставить' }, library: { type: 'image' }, multiple: false });
      frame.on('select', () => {
        const a = frame.state().get('selection').first().toJSON();
        input.value = a.url;
        img.src = a.sizes?.thumbnail?.url ?? a.url;
        img.hidden = false;
      });
      frame.open();
    }
  });

  // A row's title follows its first field while typing.
  form.addEventListener('input', (e) => {
    const body = e.target.closest('.ilh-row__body');
    if (!body || e.target !== body.querySelector('input[type=text], textarea')) return;
    const t = body.parentElement.querySelector(':scope > summary .ilh-row__t');
    if (t && e.target.value.trim()) t.textContent = e.target.value.trim();
  });

  // Leaving with unsaved changes asks first.
  let dirty = false;
  form.addEventListener('input', () => { dirty = true; });
  form.addEventListener('submit', () => { dirty = false; });
  addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });
})();
