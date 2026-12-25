// Arrows above the rows that scroll sideways on phones (.c-rail in c.css): «2 из 4», «back», «forward». Above, because a doctor’s card
// is as tall as the screen and arrows under it would not be seen.
// Added by the script, so without it there are no dead buttons and the row is still swiped. Shared with the WordPress plugin (Shell.svelte).
const arrow = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" /></svg>`;

export function rails(): () => void {
  const off: (() => void)[] = [];
  document.querySelectorAll<HTMLElement>('.c-rail').forEach((rail) => {
    const cards = [...rail.children] as HTMLElement[];
    if (cards.length < 2) return;
    const nav = document.createElement('div');
    nav.className = 'c-railnav';
    nav.setAttribute('role', 'group');
    nav.setAttribute('aria-label', `Листать: ${rail.closest('section')?.querySelector('h2')?.textContent?.trim() ?? 'карточки'}`);
    nav.innerHTML = `<p class="c-num" role="status"></p><button type="button" aria-label="Предыдущая карточка">${arrow('m14 6-6 6 6 6')}</button><button type="button" aria-label="Следующая карточка">${arrow('m10 6 6 6-6 6')}</button>`;
    const [prev, next] = nav.querySelectorAll('button');
    const text = nav.querySelector('p')!;
    rail.before(nav);

    // Where the row stops for each card; the last ones share the end of the row.
    const stops = () => { const max = rail.scrollWidth - rail.clientWidth; return cards.map((c) => Math.min(max, c.offsetLeft - cards[0].offsetLeft)); };
    // want: where the last press leads, so quick presses count from it and not from the card still passing by.
    let cur = -1, want = -1, settle = 0;
    const show = (i: number) => {
      if (i === cur) return;
      cur = i;
      text.textContent = `${i + 1} из ${cards.length}`;
      // aria-disabled and not disabled: the button keeps the focus at the end of the row.
      prev.setAttribute('aria-disabled', String(i === 0));
      next.setAttribute('aria-disabled', String(i === cards.length - 1));
    };
    const place = () => { const s = stops(), x = rail.scrollLeft; let best = 0; s.forEach((p, i) => { if (Math.abs(p - x) <= Math.abs(s[best] - x)) best = i; }); return best; };
    const sync = () => {
      nav.hidden = rail.scrollWidth - rail.clientWidth < 8;
      if (want >= 0 && Math.abs(rail.scrollLeft - stops()[want]) < 2) want = -1;
      if (want < 0) show(place());
    };
    // A finger or the wheel takes over from a press that is still on its way.
    const free = () => { want = -1; };
    const go = (step: number) => {
      const i = Math.max(0, Math.min(cards.length - 1, (want < 0 ? cur : want) + step));
      want = i;
      show(i);
      rail.scrollTo({ left: stops()[i], behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      clearTimeout(settle);
      settle = window.setTimeout(() => { free(); show(place()); }, 3000);
    };
    prev.addEventListener('click', () => go(-1));
    next.addEventListener('click', () => go(1));
    rail.addEventListener('scroll', sync, { passive: true });
    rail.addEventListener('touchstart', free, { passive: true });
    rail.addEventListener('wheel', free, { passive: true });
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(rail);
    off.push(() => { clearTimeout(settle); ro.disconnect(); rail.removeEventListener('scroll', sync); rail.removeEventListener('touchstart', free); rail.removeEventListener('wheel', free); nav.remove(); });
  });
  return () => off.forEach((f) => f());
}
