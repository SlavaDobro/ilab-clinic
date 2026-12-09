<script lang="ts">
  // Smart search: one field for services, prices, doctors and departments.
  // Accessible combobox (WAI-ARIA 1.2 pattern). Styled from outside via --ss-* custom properties.
  import { onMount } from 'svelte';

  type Item = { k: 'svc' | 'doc' | 'dept' | 'price' | 'lab'; t: string; s?: string; h: string; p?: number | null };

  let {
    indexUrl,
    label = 'Поиск по клинике',
    placeholder = 'Врач, услуга или анализ',
    hints = [] as string[],
    phone = '+7 (831) 420-55-55',
    autofocus = false,
    doctorsUrl = '',
  }: { indexUrl: string; label?: string; placeholder?: string; hints?: string[]; phone?: string; autofocus?: boolean; doctorsUrl?: string } = $props();

  // Symptom → which doctor people usually start with. A rule-based hint, not a diagnosis;
  // an AI assistant can replace these rules later on the clinic's backend.
  const SYMPTOMS: { re: RegExp; spec: string; q: string }[] = [
    { re: /голов.*(бол|круж)|(бол|круж).*голов|мигрен|онемен|бессонниц|не могу уснуть|спина|поясниц|шея|шею/, spec: 'невролога', q: 'невролог' },
    { re: /давлени|сердц|сердеч|одышк|в груди/, spec: 'кардиолога', q: 'кардиолог' },
    { re: /кашел|кашля|температур|простуд|слабост|орви/, spec: 'терапевта', q: 'терапевт' },
    { re: /горл|(^|\s)(нос|ухо|уши|ушах|ухе)|насморк|пазух|заложен/, spec: 'ЛОР-врача', q: 'отоларинголог' },
    { re: /зуб|десн|челюст|прикус/, spec: 'стоматолога', q: 'стоматолог' },
    { re: /колен|сустав|плеч|локот|перелом|растяжен|травм|вывих/, spec: 'травматолога-ортопеда', q: 'травматолог' },
    { re: /живот|желуд|изжог|тошнот|кишечн|стул/, spec: 'гастроэнтеролога или терапевта', q: 'гастроэнтеролог' },
    { re: /беремен|месячн|цикл|выделени|молочн|грудь/, spec: 'гинеколога', q: 'гинеколог' },
    { re: /мочеисп|почк|простат|потенц/, spec: 'уролога', q: 'уролог' },
    { re: /кож|сып|прыщ|акне|родинк|зуд/, spec: 'дерматолога', q: 'дерматовенеролог' },
    { re: /щитовид|сахар|диабет|лишн\S* вес|гормон/, spec: 'эндокринолога', q: 'эндокринолог' },
    { re: /(^|\s)вен|варикоз|отек|отёк|тяжесть в ногах/, spec: 'флеболога', q: 'флеболог' },
    { re: /глаз|зрени/, spec: 'офтальмолога', q: 'офтальмолог' },
    { re: /ребен|ребён|малыш|сын|дочь|дочк/, spec: 'педиатра', q: 'педиатр' },
  ];
  let symptom = $derived.by(() => {
    const t = norm(q).trim();
    // Only complaints ("болит колено"), not services ("мрт колена").
    if (/мрт|(^|\s)кт|мскт|узи|анализ|рентген|имплант|брекет|чистк|удален|массаж|цен|прием|приём/.test(t)) return null;
    if (!/бол|ноет|беспоко|кашел|кашля|температур|давлени|сып|зуд|отек|отёк|тошнот|изжог|одышк|круж|онемен|не могу|плохо|слабост|выделени|задерж|насморк|заложен|кровоточ|сердцебиен|колет|жжет|жжёт/.test(t)) return null;
    return SYMPTOMS.find((s) => s.re.test(t)) ?? null;
  });

  // Voice input where the browser supports it (Chrome, Safari, Edge; Yandex Browser).
  let canListen = $state(false);
  let listening = $state(false);
  let recog: any = null;
  function listen() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    if (listening) { recog?.stop(); return; }
    recog = new SR();
    recog.lang = 'ru-RU';
    recog.interimResults = true;
    recog.onresult = (e: any) => { q = Array.from(e.results).map((r: any) => r[0].transcript).join(' '); open = true; };
    recog.onend = () => { listening = false; input.focus(); };
    recog.onerror = () => { listening = false; };
    load();
    listening = true;
    recog.start();
  }

  const uid = Math.random().toString(36).slice(2, 8);
  let items: Item[] | null = $state(null);
  let loading = $state(false);
  let failed = $state(false);
  let q = $state('');
  let open = $state(false);
  let active = $state(-1);
  let input: HTMLInputElement;
  let root: HTMLDivElement;

  const SYN: Record<string, string[]> = {
    мрт: ['мрт', 'магнитно'],
    кт: ['кт', 'мскт', 'компьютерн'],
    мскт: ['мскт', 'компьютерн'],
    узи: ['узи', 'ультразвук'],
    лор: ['лор', 'отоларинг', 'оторинолар'],
    зуб: ['зуб', 'стоматолог', 'кариес'],
    зубы: ['зуб', 'стоматолог'],
    брекеты: ['брекет', 'ортодонт'],
    ребенок: ['детск', 'педиатр', 'кроха'],
    ребенка: ['детск', 'педиатр', 'кроха'],
    детский: ['детск', 'педиатр', 'кроха'],
    сердце: ['кардио', 'сердц', 'экг'],
    анализ: ['анализ', 'кров', 'исследован'],
    кровь: ['кров'],
    варикоз: ['варикоз', 'флебо', 'вен'],
    спина: ['спин', 'позвоночн', 'невролог'],
    колено: ['колен', 'сустав', 'травматолог', 'ортопед'],
  };

  const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е');
  let prepared: { item: Item; title: string; sub: string }[] = [];

  async function load() {
    if (items || loading) return;
    loading = true;
    try {
      const r = await fetch(indexUrl);
      if (!r.ok) throw new Error(String(r.status));
      items = await r.json();
      prepared = items!.map((item) => ({ item, title: ' ' + norm(item.t).replace(/[^a-zа-я0-9]+/g, ' '), sub: ' ' + norm(item.s ?? '').replace(/[^a-zа-я0-9]+/g, ' ') }));
      failed = false;
    } catch {
      failed = true;
    } finally {
      loading = false;
    }
  }

  const WEIGHT = { dept: 30, doc: 20, svc: 15, price: 10, lab: 10 } as const;
  const GROUPS: { id: string; title: string; kinds: Item['k'][]; max: number }[] = [
    { id: 'svc', title: 'Услуги и цены', kinds: ['dept', 'svc', 'price', 'lab'], max: 6 },
    { id: 'doc', title: 'Врачи', kinds: ['doc'], max: 4 },
  ];

  let results = $derived(search(symptom ? symptom.q : q));
  function search(raw: string) {
    const query = norm(raw).trim();
    if (!items || query.length < 2) return [] as { id: string; title: string; list: Item[] }[];
    // Light stemming so "колена" finds "коленного", "головная" finds "головного".
    const stem = (t: string) => (t.length > 4 ? t.replace(/(ами|ями|ого|его|ому|ему|ой|ей|ом|ем|ам|ям|ах|ях|ов|ев|ых|их|ую|юю|ая|яя|ое|ее|а|я|ы|и|у|ю|е|о|ь)$/, '') : t);
    const tokens = query.split(/[^a-zа-я0-9]+/).filter(Boolean).map((t) => (SYN[t] ? t : stem(t)));
    const scored: { item: Item; score: number }[] = [];
    for (const row of prepared) {
      let score = 0;
      let ok = true;
      for (const tok of tokens) {
        const alts = SYN[tok] ?? [tok];
        let best = 0;
        for (const a of alts) {
          if (row.title.startsWith(' ' + a)) best = Math.max(best, 6);
          else if (row.title.includes(' ' + a)) best = Math.max(best, 4);
          else if (row.sub.includes(' ' + a)) best = Math.max(best, 2);
          else if (a.length > 3 && row.title.includes(a)) best = Math.max(best, 1);
        }
        if (!best) { ok = false; break; }
        score += best;
      }
      if (ok) scored.push({ item: row.item, score: score * 10 + WEIGHT[row.item.k] - Math.min(row.title.length, 120) / 12 });
    }
    scored.sort((a, b) => b.score - a.score);
    const seen = new Set<string>();
    return GROUPS.map((g) => ({
      id: g.id,
      title: g.title,
      list: scored
        .filter((s) => g.kinds.includes(s.item.k))
        .map((s) => s.item)
        .filter((it) => { const key = it.k + norm(it.t); if (seen.has(key)) return false; seen.add(key); return true; })
        .slice(0, g.max),
    })).filter((g) => g.list.length);
  }

  let flat = $derived(results.flatMap((g) => g.list));
  let showPanel = $derived(open && norm(q).trim().length >= 2);
  let status = $derived(
    !showPanel ? '' : loading ? 'Загружаем список услуг' : failed ? 'Поиск не загрузился'
      : symptom ? `Подсказка: обычно начинают с приёма ${symptom.spec}. Найдено: ${flat.length}`
      : flat.length ? `Найдено: ${flat.length}` : 'Ничего не нашлось'
  );

  const price = (n?: number | null) => (n == null ? '' : n === 0 ? 'Бесплатно' : new Intl.NumberFormat('ru-RU').format(n) + ' ₽');
  const kindLabel = (k: Item['k']) => (k === 'dept' ? 'Отделение' : k === 'lab' ? 'Анализ' : k === 'price' ? 'Цена' : '');

  function onKey(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') { e.preventDefault(); open = true; active = Math.min(active + 1, flat.length - 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(active - 1, -1); }
    else if (e.key === 'Enter' && active >= 0 && flat[active]) { e.preventDefault(); location.href = flat[active].h; }
    else if (e.key === 'Escape') { if (open && q) { open = false; active = -1; } else { q = ''; } }
  }

  function pick(hint: string) {
    q = hint;
    open = true;
    active = -1;
    load();
    input.focus();
  }

  $effect(() => { q; active = -1; });

  onMount(() => {
    const onDoc = (e: PointerEvent) => { if (!root.contains(e.target as Node)) open = false; };
    document.addEventListener('pointerdown', onDoc);
    if (autofocus && matchMedia('(min-width: 900px)').matches) input.focus();
    canListen = !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
    return () => document.removeEventListener('pointerdown', onDoc);
  });
</script>

<div class="ss" bind:this={root}>
  <label class="ss-label" for="ss-input-{uid}">{label}</label>
  <div class="ss-box">
  <div class="ss-field">
    <svg class="ss-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2" /><path d="m15.5 15.5 5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
    <input
      bind:this={input}
      id="ss-input-{uid}"
      type="search"
      role="combobox"
      autocomplete="off"
      enterkeyhint="search"
      aria-autocomplete="list"
      aria-expanded={showPanel}
      aria-controls="ss-list-{uid}"
      aria-activedescendant={active >= 0 ? `ss-opt-${uid}-${active}` : undefined}
      {placeholder}
      bind:value={q}
      onfocus={() => { load(); open = true; }}
      oninput={() => (open = true)}
      onkeydown={onKey}
    />
    {#if canListen}
      <button type="button" class="ss-mic" class:is-on={listening} aria-pressed={listening} aria-label={listening ? 'Остановить голосовой ввод' : 'Сказать голосом'} onclick={listen}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="2" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
      </button>
    {/if}
    {#if q}
      <button type="button" class="ss-clear" class:has-mic={canListen} aria-label="Очистить поиск" onclick={() => { q = ''; input.focus(); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
      </button>
    {/if}
  </div>

  <div class="ss-panel" hidden={!showPanel}>
    {#if symptom}
      <div class="ss-advice">
        <p class="ss-advice__t">С такой жалобой обычно начинают с приёма {symptom.spec}.</p>
        <p class="ss-advice__s">Это подсказка, а не диагноз. Врач уточнит причину на приёме.</p>
        {#if doctorsUrl}<a class="ss-advice__a" href={`${doctorsUrl}?q=${encodeURIComponent(symptom.q)}`}>Выбрать врача и время</a>{/if}
      </div>
    {/if}
    <div id="ss-list-{uid}" role="listbox" aria-label="Результаты поиска">
      {#each results as g}
       <ul role="group" aria-labelledby="ss-g-{uid}-{g.id}">
        <li role="presentation" class="ss-group" id="ss-g-{uid}-{g.id}">{g.title}</li>
        {#each g.list as it}
          {@const idx = flat.indexOf(it)}
          <li role="option" id="ss-opt-{uid}-{idx}" aria-selected={idx === active} class="ss-opt" class:is-active={idx === active}>
            <a href={it.h} tabindex="-1" onpointerenter={() => (active = idx)}>
              <span class="ss-main">
                <span class="ss-title">{it.t}</span>
                {#if it.s || kindLabel(it.k)}<span class="ss-sub">{kindLabel(it.k)}{kindLabel(it.k) && it.s ? ', ' : ''}{it.s ?? ''}</span>{/if}
              </span>
              {#if it.p != null}<span class="ss-price">{price(it.p)}</span>{/if}
              {#if it.k === 'doc'}<span class="ss-book">Записаться</span>{/if}
            </a>
          </li>
        {/each}
       </ul>
      {/each}
    </div>
    {#if !loading && !failed && items && flat.length === 0}
      <div class="ss-empty">
        <p>По запросу «{q.trim()}» ничего нет. Проверьте написание или позвоните, администратор подскажет.</p>
        <a class="ss-call" href="tel:{phone.replace(/[^+\d]/g, '')}">{phone}</a>
      </div>
    {/if}
    {#if failed}
      <div class="ss-empty"><p>Поиск не загрузился. Обновите страницу или позвоните: <a href="tel:{phone.replace(/[^+\d]/g, '')}">{phone}</a></p></div>
    {/if}
  </div>
  </div>

  {#if hints.length}
    <div class="ss-hints">
      <span class="ss-hints-label">Часто ищут:</span>
      {#each hints as h}
        <button type="button" class="ss-hint" onclick={() => pick(h)}>{h}</button>
      {/each}
    </div>
  {/if}

  <p class="ss-status" role="status" aria-live="polite">{status}</p>

</div>

<style>
  .ss { position: relative; font: inherit; color: var(--ss-ink, #10223a); }
  .ss-label { display: block; font: var(--ss-label-font, 600 1rem/1.3 inherit); margin-bottom: 0.6rem; color: var(--ss-label-color, inherit); }
  .ss-box { position: relative; }
  .ss-field { position: relative; display: flex; align-items: center; }
  .ss-icon { position: absolute; left: 1.1rem; width: 1.4rem; height: 1.4rem; color: var(--ss-icon, currentColor); pointer-events: none; }
  input {
    width: 100%; min-height: var(--ss-height, 4rem); padding: 0 3.4rem 0 3.4rem; font: var(--ss-input-font, 500 1.125rem/1.2 inherit);
    color: var(--ss-ink, #10223a); background: var(--ss-bg, #fff); border: var(--ss-border, 2px solid #c9d3e0); border-radius: var(--ss-radius, 14px);
    box-shadow: var(--ss-shadow, none); appearance: none; transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }
  input::placeholder { color: var(--ss-placeholder, #5f6f84); opacity: 1; }
  input:focus-visible { outline: none; border-color: var(--ss-focus, #001a8b); box-shadow: 0 0 0 4px var(--ss-focus-ring, rgba(0, 26, 139, 0.18)); }
  input::-webkit-search-cancel-button { display: none; }
  .ss-clear { position: absolute; right: 0.5rem; width: 2.75rem; height: 2.75rem; display: grid; place-items: center; border: 0; background: none; color: var(--ss-placeholder, #5f6f84); border-radius: 50%; cursor: pointer; }
  .ss-clear svg { width: 1.2rem; height: 1.2rem; }
  .ss-clear.has-mic { right: 3.25rem; }
  .ss-field:has(.ss-mic) input { padding-right: 6.4rem; }
  .ss-mic { position: absolute; right: 0.5rem; width: 2.75rem; height: 2.75rem; display: grid; place-items: center; border: 0; border-radius: 50%; background: var(--ss-mic-bg, #eef3f9); color: var(--ss-icon, #001a8b); cursor: pointer; transition: background-color 0.15s ease, color 0.15s ease; }
  .ss-mic svg { width: 1.25rem; height: 1.25rem; }
  .ss-mic:hover { background: var(--ss-hint-bg-hover, #e1e9f4); }
  .ss-mic.is-on { background: var(--ss-focus, #001a8b); color: #fff; }
  .ss-mic:focus-visible { outline: 2px solid var(--ss-focus, #001a8b); outline-offset: 2px; }
  @media (prefers-reduced-motion: no-preference) { .ss-mic.is-on { animation: ss-pulse 1.4s ease-in-out infinite; } }
  @keyframes ss-pulse { 50% { box-shadow: 0 0 0 6px var(--ss-focus-ring, rgba(0, 26, 139, 0.18)); } }
  .ss-advice { display: grid; gap: 0.3rem; margin: 0.2rem 0.2rem 0.4rem; padding: 0.85rem 0.9rem; border-radius: calc(var(--ss-radius, 14px) - 6px); background: var(--ss-advice-bg, #fff4e8); }
  .ss-advice p { margin: 0; }
  .ss-advice__t { font-weight: 600; line-height: 1.35; }
  .ss-advice__s { font-size: 0.875rem; color: var(--ss-muted, #4d5d72); }
  .ss-advice__a { justify-self: start; margin-top: 0.3rem; font-weight: 600; color: var(--ss-book, #001a8b); }
  .ss-clear:hover { color: var(--ss-ink, #10223a); }
  .ss-clear:focus-visible { outline: 2px solid var(--ss-focus, #001a8b); }
  .ss-hints { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; margin-top: 0.85rem; }
  .ss-hints-label { font-size: 0.9375rem; color: var(--ss-hints-label, var(--ss-muted, #4d5d72)); margin-right: 0.15rem; }
  .ss-hint {
    min-height: 2.5rem; padding: 0 0.95rem; font: inherit; font-size: 0.9375rem; color: var(--ss-hint-ink, inherit); background: var(--ss-hint-bg, #eef3f9);
    border: var(--ss-hint-border, 1px solid transparent); border-radius: 999px; cursor: pointer; transition: background-color 0.15s ease;
  }
  .ss-hint:hover { background: var(--ss-hint-bg-hover, #e1e9f4); }
  .ss-hint:focus-visible { outline: 2px solid var(--ss-focus, #001a8b); outline-offset: 2px; }
  .ss-status { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .ss-panel {
    position: absolute; z-index: 30; left: 0; right: 0; top: calc(100% + 0.4rem); max-height: min(70vh, 34rem); overflow: auto;
    overscroll-behavior: contain; background: var(--ss-panel-bg, #fff); color: var(--ss-ink, #10223a); border: var(--ss-panel-border, 1px solid #d5dde8);
    border-radius: var(--ss-radius, 14px); box-shadow: var(--ss-panel-shadow, 0 18px 40px -12px rgba(16, 34, 58, 0.28)); padding: 0.4rem;
  }
  .ss-panel[hidden] { display: none; }
  ul { list-style: none; margin: 0; padding: 0; }
  .ss-group { padding: 0.75rem 0.75rem 0.35rem; font-size: 0.875rem; font-weight: 600; color: var(--ss-muted, #4d5d72); }
  .ss-opt a { display: flex; align-items: center; gap: 1rem; min-height: 3.25rem; padding: 0.55rem 0.75rem; color: inherit; text-decoration: none; border-radius: calc(var(--ss-radius, 14px) - 6px); }
  .ss-opt.is-active a { background: var(--ss-active-bg, #eef3f9); }
  .ss-main { display: grid; gap: 0.15rem; flex: 1; min-width: 0; }
  .ss-title { font-weight: 500; line-height: 1.3; }
  .ss-sub { font-size: 0.875rem; color: var(--ss-muted, #4d5d72); }
  .ss-price { font-variant-numeric: tabular-nums; font-weight: 600; white-space: nowrap; }
  .ss-book { flex: none; font-size: 0.875rem; font-weight: 600; color: var(--ss-book, #001a8b); white-space: nowrap; }
  .ss-empty { padding: 0.9rem 0.9rem 1rem; }
  .ss-empty p { margin: 0 0 0.6rem; line-height: 1.45; }
  .ss-call { font-weight: 600; color: var(--ss-book, #001a8b); }
  @media (max-width: 600px) {
    .ss-book { display: none; }
    .ss-opt a { gap: 0.75rem; }
  }
</style>
