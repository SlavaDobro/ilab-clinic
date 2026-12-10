<script lang="ts">
  // Reviews like an app store page: big score with bars, chip filters, cards with "Полезно?".
  // Filters: direction, doctor, rating, source, text; sorting; ?doctor=<id> from links. Reviews are DEMO.
  import { onMount } from 'svelte';
  import Icon from './Icon.svelte';
  import Sheet from './Sheet.svelte';

  type R = {
    id: string; name: string; date: string; dateText: string; rating: number; text: string; source: string; visited: boolean;
    doctor: { id: string; name: string; short: string; role: string; href: string; photo: string | null; initials: string; groups: string[] } | null;
  };
  let { reviews, groups, pageSize = 12 }: { reviews: R[]; groups: { id: string; title: string }[]; pageSize?: number } = $props();

  let group = $state('');
  let doctor = $state('');
  let stars = $state<'all' | '5' | '4' | 'low'>('all');
  let source = $state('');
  let q = $state('');
  let sort = $state<'new' | 'old' | 'low'>('new');
  let shown = $state(pageSize);
  let filtersOpen = $state(false);
  let votes = $state<Record<string, 'yes' | 'no' | undefined>>({});

  onMount(() => {
    const p = new URLSearchParams(location.search);
    doctor = p.get('doctor') ?? '';
    group = p.get('group') ?? '';
  });

  const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е');
  const sources = [...new Set(reviews.map((r) => r.source))];
  let doctorsInGroup = $derived.by(() => {
    const m = new Map<string, string>();
    for (const r of reviews) if (r.doctor && (!group || r.doctor.groups.includes(group))) m.set(r.doctor.id, r.doctor.name);
    return [...m].sort((a, b) => a[1].localeCompare(b[1], 'ru'));
  });
  let filtered = $derived.by(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    const list = reviews.filter((r) => {
      if (group && !r.doctor?.groups.includes(group)) return false;
      if (doctor && r.doctor?.id !== doctor) return false;
      if (stars === '5' && r.rating !== 5) return false;
      if (stars === '4' && r.rating !== 4) return false;
      if (stars === 'low' && r.rating > 3) return false;
      if (source && r.source !== source) return false;
      if (words.length) {
        const hay = norm(r.text + ' ' + (r.doctor ? r.doctor.name + ' ' + r.doctor.role : ''));
        if (!words.every((w) => hay.includes(w.length > 4 ? w.slice(0, -1) : w))) return false;
      }
      return true;
    });
    if (sort === 'old') return list.toSorted((a, b) => a.date.localeCompare(b.date));
    if (sort === 'low') return list.toSorted((a, b) => a.rating - b.rating || b.date.localeCompare(a.date));
    return list.toSorted((a, b) => b.date.localeCompare(a.date));
  });
  // The summary follows the filters, so ?doctor= shows that doctor's score.
  let base = $derived(reviews.filter((r) => (!group || r.doctor?.groups.includes(group)) && (!doctor || r.doctor?.id === doctor)));
  let avg = $derived(base.length ? base.reduce((s, r) => s + r.rating, 0) / base.length : 0);
  let dist = $derived([5, 4, 3, 2, 1].map((n) => ({ n, c: base.filter((r) => r.rating === n).length })));
  let visible = $derived(filtered.slice(0, shown));
  let active = $derived(!!(group || doctor || stars !== 'all' || source || q));
  let extra = $derived(Number(!!group) + Number(!!doctor) + Number(sort !== 'new'));
  let docInfo = $derived(doctor ? reviews.find((r) => r.doctor?.id === doctor)?.doctor ?? null : null);

  const fmt = (n: number) => n.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const word = (n: number) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? 'отзыв' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'отзыва' : 'отзывов'; };
  const again = () => (shown = pageSize);
  function reset() { group = ''; doctor = ''; stars = 'all'; source = ''; q = ''; sort = 'new'; shown = pageSize; }
  function vote(id: string, v: 'yes' | 'no') { votes[id] = votes[id] === v ? undefined : v; }
  const STARS: [typeof stars, string][] = [['all', 'Все оценки'], ['5', '5'], ['4', '4'], ['low', '3 и ниже']];
  const SORTS: [typeof sort, string][] = [['new', 'Сначала новые'], ['old', 'Сначала старые'], ['low', 'Сначала низкие оценки']];
</script>

{#snippet selects(place: string)}
  <label class="b-field b-field--select b-rv__sel">
    <span class="b-visually-hidden">Направление</span>
    <select bind:value={group} onchange={() => { doctor = ''; again(); }}>
      <option value="">Все направления</option>
      {#each groups as g}<option value={g.id}>{g.title}</option>{/each}
    </select>
  </label>
  <label class="b-field b-field--select b-rv__sel">
    <span class="b-visually-hidden">Врач</span>
    <select bind:value={doctor} onchange={again}>
      <option value="">Все врачи</option>
      {#each doctorsInGroup as [id, name]}<option value={id}>{name}</option>{/each}
    </select>
  </label>
  <label class="b-field b-field--select b-rv__sel">
    <span class="b-visually-hidden">Порядок</span>
    <select bind:value={sort}>
      {#each SORTS as [v, l]}<option value={v}>{l}</option>{/each}
    </select>
  </label>
{/snippet}

<div class="b-rv">
  <section class="b-rv__sum" aria-label="Итог по отзывам">
    <div class="b-rsum__score">
      <span class="b-rsum__n">{base.length ? fmt(avg) : '—'}</span>
      <span class="b-stars b-stars--l" style:--v={avg / 5} aria-hidden="true"></span>
      <span class="b-muted">{base.length} {word(base.length)}{docInfo ? ` о враче ${docInfo.short}` : ''}</span>
    </div>
    <ul class="b-rsum__dist" aria-label="Распределение оценок">
      {#each dist as d (d.n)}
        <li><span>{d.n}</span><span class="b-rsum__bar" aria-hidden="true"><span style:width={`${base.length ? (d.c / base.length) * 100 : 0}%`}></span></span><span class="b-rsum__c">{d.c}<span class="b-visually-hidden"> {word(d.c)} с оценкой {d.n}</span></span></li>
      {/each}
    </ul>
    <div class="b-rv__src">
      <p class="b-rv__srct">Где оставлены</p>
      <ul>
        {#each sources as s}<li><span>{s}</span><b>{base.filter((r) => r.source === s).length}</b></li>{/each}
      </ul>
      <p class="b-small b-muted">В макете отзывы — примеры. На сайте будут настоящие, со ссылкой на источник.</p>
    </div>
  </section>

  {#if docInfo}
    <div class="b-rv__doc">
      <span class="b-ava">{#if docInfo.photo}<img src={docInfo.photo} alt="" width="48" height="48" />{:else}{docInfo.initials}{/if}</span>
      <p><b>{docInfo.name}</b><span class="b-muted">{docInfo.role}</span></p>
      <a class="b-btn b-btn--primary" href={`${docInfo.href}#booking`}>Записаться</a>
      <button type="button" class="b-btn b-btn--ghost" onclick={() => { doctor = ''; again(); }}>Все отзывы</button>
    </div>
  {/if}

  <div class="b-rv__bar" role="search" aria-label="Фильтр отзывов">
    <div class="b-rv__row">
      <label class="b-field b-field--search b-rv__q">
        <span class="b-visually-hidden">Поиск по тексту отзывов</span>
        <Icon name="search" size={20} />
        <input type="search" bind:value={q} oninput={again} placeholder="Поиск по отзывам, например, брекеты" autocomplete="off" />
      </label>
      <div class="b-rv__sels">{@render selects('bar')}</div>
      <button type="button" class="b-chip b-chip--icon b-rv__more" aria-haspopup="dialog" onclick={() => (filtersOpen = true)}>
        <Icon name="filter" size={20} /><span class="b-cat__more-l">Все фильтры</span>{#if extra}<span class="b-chip__n">{extra}<span class="b-visually-hidden"> выбрано</span></span>{/if}
      </button>
    </div>
    <div class="b-chips" role="group" aria-label="Оценка и источник">
      {#each STARS as [v, l]}
        <button type="button" class="b-chip" aria-pressed={stars === v} onclick={() => { stars = v; again(); }}>
          {#if v === '5' || v === '4'}<Icon name="star" size={15} filled stroke={0} class="b-chip__star" />{l}<span class="b-visually-hidden"> звёзд</span>{:else}{l}{/if}
        </button>
      {/each}
      <span class="b-chips__sep" aria-hidden="true"></span>
      <button type="button" class="b-chip" aria-pressed={source === ''} onclick={() => { source = ''; again(); }}>Все источники</button>
      {#each sources as s}
        <button type="button" class="b-chip" aria-pressed={source === s} onclick={() => { source = source === s ? '' : s; again(); }}>{s}</button>
      {/each}
    </div>
  </div>

  <div class="b-cat__status">
    <p role="status" aria-live="polite">{filtered.length ? `${filtered.length} ${word(filtered.length)}` : 'Отзывов не найдено'}</p>
    {#if active}<button type="button" class="b-link b-linkbtn" onclick={reset}>Сбросить фильтры</button>{/if}
  </div>

  {#if filtered.length === 0}
    <div class="b-empty">
      <p>С такими условиями отзывов нет. Уберите часть фильтров или посмотрите все отзывы.</p>
      <button type="button" class="b-btn b-btn--soft" onclick={reset}>Показать все отзывы</button>
    </div>
  {:else}
    <ul class="b-rv__list">
      {#each visible as r (r.id)}
        <li class="b-rcard">
          <div class="b-rcard__head">
            <span class="b-rcard__ava" aria-hidden="true">{r.name[0]}</span>
            <p class="b-rcard__who"><b>{r.name}</b><span class="b-muted"><time datetime={r.date}>{r.dateText}</time>, {r.source}</span></p>
            {#if r.visited}<span class="b-badge b-badge--ok"><Icon name="shield" size={14} />Был на приёме</span>{/if}
          </div>
          <p class="b-rcard__stars"><span class="b-stars" style:--v={r.rating / 5} aria-hidden="true"></span><span class="b-visually-hidden">Оценка {r.rating} из 5</span></p>
          <p class="b-rcard__text">{r.text}</p>
          {#if r.doctor}
            <div class="b-rcard__doc">
              <span class="b-ava b-ava--s">{#if r.doctor.photo}<img src={r.doctor.photo} alt="" width="40" height="40" loading="lazy" />{:else}{r.doctor.initials}{/if}</span>
              <p><a href={r.doctor.href}>{r.doctor.name}</a><span class="b-muted">{r.doctor.role}</span></p>
              <a class="b-btn b-btn--soft b-rcard__book" href={`${r.doctor.href}#booking`}>Записаться<span class="b-visually-hidden"> к врачу {r.doctor.name}</span></a>
            </div>
          {:else}
            <p class="b-rcard__clinic b-muted b-small">Отзыв о клинике</p>
          {/if}
          <div class="b-rcard__help" role="group" aria-label="Оценка отзыва">
            <span class="b-small b-muted">{votes[r.id] ? 'Спасибо, ответ учтён' : 'Отзыв полезен?'}</span>
            <button type="button" class="b-helpbtn" aria-pressed={votes[r.id] === 'yes'} onclick={() => vote(r.id, 'yes')}><Icon name="thumb" size={18} />Да</button>
            <button type="button" class="b-helpbtn b-helpbtn--no" aria-pressed={votes[r.id] === 'no'} onclick={() => vote(r.id, 'no')}><Icon name="thumb" size={18} />Нет</button>
          </div>
        </li>
      {/each}
    </ul>
    {#if filtered.length > shown}
      <button type="button" class="b-btn b-btn--ghost b-cat__morebtn" onclick={() => (shown += pageSize)}>Показать ещё {Math.min(pageSize, filtered.length - shown)}</button>
    {/if}
  {/if}
</div>

<Sheet bind:open={filtersOpen} title="Все фильтры">
  <div class="b-filters">
    <div class="b-filters__sels">{@render selects('sheet')}</div>
    <fieldset class="b-filters__set">
      <legend>Оценка</legend>
      <div class="b-filters__chips">
        {#each STARS as [v, l]}<button type="button" class="b-chip" aria-pressed={stars === v} onclick={() => { stars = v; again(); }}>{l}{#if v === '5' || v === '4'}<span class="b-visually-hidden"> звёзд</span>{/if}</button>{/each}
      </div>
    </fieldset>
    <fieldset class="b-filters__set">
      <legend>Где оставлен</legend>
      <div class="b-filters__chips">
        <button type="button" class="b-chip" aria-pressed={source === ''} onclick={() => { source = ''; again(); }}>Везде</button>
        {#each sources as s}<button type="button" class="b-chip" aria-pressed={source === s} onclick={() => { source = s; again(); }}>{s}</button>{/each}
      </div>
    </fieldset>
  </div>
  {#snippet footer()}
    <button type="button" class="b-btn b-btn--ghost" onclick={reset}>Сбросить</button>
    <button type="button" class="b-btn b-btn--primary" onclick={() => (filtersOpen = false)}>Показать {filtered.length} {word(filtered.length)}</button>
  {/snippet}
</Sheet>
