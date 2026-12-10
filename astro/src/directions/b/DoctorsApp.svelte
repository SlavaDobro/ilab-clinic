<script lang="ts">
  // Doctors as master-detail: list with sticky chip filters on the left, the chosen doctor with booking on the right.
  // On phones the doctor opens in a bottom sheet and the rarer filters live in the "Все фильтры" sheet.
  // Slots and reviews are DEMO data.
  import { onMount } from 'svelte';
  import { fly } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import Icon from './Icon.svelte';
  import Slots from './Slots.svelte';
  import Sheet from './Sheet.svelte';

  type Day = { id: string; label: string; times: string[] };
  type Doc = {
    id: string; name: string; short: string; role: string; degree: string; href: string; thumb: string | null; photo: string | null; initials: string;
    groups: string[]; depts: string[]; addresses: { id: string; title: string }[]; kids: boolean; price: number | null; exp: number | null;
    rating: { avg: number; count: number } | null; next: { day: string; time: string; dayIndex: number }; days: Day[]; quote: string;
  };
  let { doctors, groups, addresses, days, reviewsUrl, pageSize = 20 }: { doctors: Doc[]; groups: { id: string; title: string }[]; addresses: { id: string; title: string }[]; days: string[]; reviewsUrl: string; pageSize?: number } = $props();

  let q = $state('');
  let who = $state<'all' | 'adults' | 'kids'>('all');
  let group = $state('');
  let address = $state('');
  let day = $state('');
  let shown = $state(pageSize);
  let selId = $state('');
  let sheet = $state(false);
  let filtersOpen = $state(false);
  let mobile = $state(false);
  let reduce = $state(true);
  let bookDay = $state('');
  let bookTime = $state('');
  let booked = $state('');
  let error = $state('');

  onMount(() => {
    const p = new URLSearchParams(location.search);
    q = p.get('q') ?? '';
    group = p.get('group') ?? '';
    if (p.get('kids') === '1') who = 'kids';
    const mq = matchMedia('(max-width: 1023px)');
    mobile = mq.matches;
    mq.addEventListener('change', (e) => { mobile = e.matches; if (!e.matches) sheet = false; });
    reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е');
  let filtered = $derived.by(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    return doctors.filter((d) => {
      if (who === 'kids' && !d.kids) return false;
      if (who === 'adults' && d.kids && !d.groups.some((g) => g !== 'detyam')) return false;
      if (group && !d.groups.includes(group)) return false;
      if (address && !d.addresses.some((a) => a.id === address)) return false;
      if (day && d.next.day !== day) return false;
      if (words.length) {
        const hay = norm(d.name + ' ' + d.role + ' ' + d.depts.join(' '));
        if (!words.every((w) => hay.includes(w.length > 4 ? w.slice(0, -1) : w))) return false;
      }
      return true;
    });
  });
  let visible = $derived(filtered.slice(0, shown));
  let sel = $derived(filtered.find((d) => d.id === selId) ?? filtered[0]);
  let extra = $derived(Number(who !== 'all') + Number(!!address) + Number(!!day));
  let active = $derived(!!(q || who !== 'all' || group || address || day));

  const rub = (n: number) => (n === 0 ? 'Бесплатно' : new Intl.NumberFormat('ru-RU').format(n) + ' ₽');
  const fmt = (n: number) => n.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const pl = (n: number, a: string, b: string, c: string) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? b : c; };

  function select(id: string, focusBooking = false) {
    if (id !== sel?.id) { bookDay = ''; bookTime = ''; booked = ''; error = ''; }
    selId = id;
    if (mobile) sheet = true;
    else if (focusBooking) requestAnimationFrame(() => document.querySelector<HTMLInputElement>('.b-cat__detail .b-slots__times input')?.focus());
  }
  function book() {
    if (!bookTime) { error = 'Выберите время'; return; }
    error = '';
    const label = sel.days.find((d) => d.id === bookDay)?.label ?? '';
    booked = `${label}, ${bookTime}`;
  }
  function reset() { q = ''; who = 'all'; group = ''; address = ''; day = ''; shown = pageSize; }
  const again = () => (shown = pageSize);
  let detT = $derived({ y: 10, duration: reduce ? 0 : 240, easing: cubicOut });
</script>

{#snippet detail(d: Doc, place: string)}
  <article class="b-det" aria-labelledby="det-{place}-{d.id}">
    <div class="b-det__top">
      <div class="b-det__ph">{#if d.photo}<img src={d.photo} alt="" width="160" height="200" />{:else}<span>{d.initials}</span>{/if}</div>
      <div class="b-det__who">
        <h2 class="b-det__name" id="det-{place}-{d.id}">{d.name}</h2>
        <p class="b-det__role">{d.role}</p>
        <ul class="b-det__tags">
          {#if d.degree}<li>{d.degree}</li>{/if}
          {#each d.depts.slice(0, 2) as dep}<li>{dep}</li>{/each}
          {#if d.kids}<li>Принимает детей</li>{/if}
        </ul>
      </div>
    </div>
    <dl class="b-stats">
      <div><dt>Опыт</dt><dd>{d.exp ? `${d.exp} ${pl(d.exp, 'год', 'года', 'лет')}` : 'Уточняется'}</dd></div>
      <div><dt>Первичный приём</dt><dd>{d.price != null ? rub(d.price) : 'Уточните'}</dd></div>
      <div><dt>Рейтинг</dt><dd>{#if d.rating}<a href={`${reviewsUrl}?doctor=${d.id}`}><Icon name="star" size={16} filled stroke={0} />{fmt(d.rating.avg)}<span class="b-stats__c">{d.rating.count} {pl(d.rating.count, 'отзыв', 'отзыва', 'отзывов')}</span></a>{:else}Нет отзывов{/if}</dd></div>
    </dl>
    {#if d.addresses.length}
      <p class="b-det__addr"><Icon name="pin" size={18} />{d.addresses.map((a) => a.title).join('; ')}</p>
    {/if}
    <div class="b-det__book">
      {#if booked}
        <div class="b-det__done" role="status">
          <span class="b-wiz__ok" aria-hidden="true"><Icon name="check" size={24} stroke={2.4} /></span>
          <div><b>Выбрано: {booked}</b><p class="b-muted b-small">Следующий шаг: имя, телефон и согласие на обработку данных. В макете заявка не отправляется.</p></div>
          <button type="button" class="b-btn b-btn--soft" onclick={() => (booked = '')}>Изменить</button>
        </div>
      {:else}
        <Slots days={d.days} bind:day={bookDay} bind:time={bookTime} name="cat-{place}-{d.id}" />
        <button type="button" class="b-btn b-btn--primary b-btn--l b-btn--block" onclick={book}>{bookTime ? `Записаться на ${bookTime}` : 'Записаться'}</button>
        <p class="b-wiz__err" aria-live="polite">{error}</p>
      {/if}
    </div>
    <div class="b-det__foot">
      <a class="b-btn b-btn--ghost" href={d.href}>Профиль врача</a>
      <span class="b-small b-muted">Время в макете условное</span>
    </div>
  </article>
{/snippet}

{#snippet whoSeg()}
  <div class="b-seg" role="radiogroup" aria-label="Кому нужен врач" style:--n="3">
    <span class="b-seg__thumb" style:--i={who === 'all' ? 0 : who === 'adults' ? 1 : 2} aria-hidden="true"></span>
    {#each [['all', 'Всем'], ['adults', 'Взрослым'], ['kids', 'Детям']] as [v, l]}
      <button type="button" role="radio" aria-checked={who === v} onclick={() => { who = v as typeof who; again(); }}>{l}</button>
    {/each}
  </div>
{/snippet}

<div class="b-cat">
  <div class="b-cat__list">
    <div class="b-cat__bar" role="search" aria-label="Подбор врача">
      <div class="b-cat__searchrow">
        <label class="b-field b-field--search">
          <span class="b-visually-hidden">Фамилия, специальность или жалоба</span>
          <Icon name="search" size={20} />
          <input type="search" bind:value={q} oninput={again} placeholder="Фамилия или специальность" autocomplete="off" />
        </label>
        <button type="button" class="b-chip b-chip--icon b-cat__more" aria-haspopup="dialog" onclick={() => (filtersOpen = true)}>
          <Icon name="filter" size={20} /><span class="b-cat__more-l">Все фильтры</span>{#if extra}<span class="b-chip__n">{extra}<span class="b-visually-hidden"> выбрано</span></span>{/if}
        </button>
      </div>
      <div class="b-cat__who">{@render whoSeg()}</div>
      <div class="b-chips" role="group" aria-label="Направление">
        <button type="button" class="b-chip" aria-pressed={group === ''} onclick={() => { group = ''; again(); }}>Все направления</button>
        {#each groups as g (g.id)}
          <button type="button" class="b-chip" aria-pressed={group === g.id} onclick={() => { group = group === g.id ? '' : g.id; again(); }}>{g.title}</button>
        {/each}
      </div>
      <div class="b-chips b-cat__days" role="group" aria-label="Свободное время">
        <button type="button" class="b-chip" aria-pressed={day === ''} onclick={() => { day = ''; again(); }}>Любой день</button>
        {#each days as d}
          <button type="button" class="b-chip" aria-pressed={day === d} onclick={() => { day = day === d ? '' : d; again(); }}><span class="b-dot" aria-hidden="true"></span>{d}</button>
        {/each}
      </div>
    </div>

    <div class="b-cat__status">
      <p role="status" aria-live="polite">{filtered.length ? `${filtered.length} ${pl(filtered.length, 'врач', 'врача', 'врачей')}` : 'Врачей не найдено'}</p>
      {#if active}<button type="button" class="b-link b-linkbtn" onclick={reset}>Сбросить фильтры</button>{/if}
    </div>

    {#if filtered.length === 0}
      <div class="b-empty">
        <p>По этим условиям врачей нет. Уберите часть фильтров или позвоните: администратор подберёт врача.</p>
        <div class="b-empty__actions">
          <button type="button" class="b-btn b-btn--soft" onclick={reset}>Сбросить фильтры</button>
          <a class="b-btn b-btn--ghost" href="tel:+78314205555">+7 (831) 420-55-55</a>
        </div>
      </div>
    {:else}
      <ul class="b-cat__items">
        {#each visible as d (d.id)}
          <li class="b-crow" class:is-on={!mobile && sel?.id === d.id}>
            <button type="button" class="b-crow__main" aria-current={!mobile && sel?.id === d.id ? 'true' : undefined} aria-haspopup={mobile ? 'dialog' : undefined} onclick={() => select(d.id)}>
              <span class="b-ava b-ava--m">{#if d.thumb}<img src={d.thumb} alt="" width="56" height="56" loading="lazy" />{:else}{d.initials}{/if}</span>
              <span class="b-crow__text">
                <span class="b-crow__name">{d.name}</span>
                <span class="b-crow__role">{d.role}</span>
                <span class="b-crow__meta">
                  {#if d.rating}<span class="b-crow__rate"><Icon name="star" size={14} filled stroke={0} />{fmt(d.rating.avg)}<span class="b-muted">({d.rating.count})</span></span>{/if}
                  {#if d.exp}<span>Опыт {d.exp} {pl(d.exp, 'год', 'года', 'лет')}</span>{/if}
                  {#if d.price != null}<span>{rub(d.price)}</span>{/if}
                </span>
              </span>
            </button>
            <div class="b-crow__side">
              <span class="b-crow__next"><span class="b-dot" aria-hidden="true"></span>{d.next.day}, {d.next.time}</span>
              <button type="button" class="b-btn b-btn--soft b-crow__book" onclick={() => select(d.id, true)}>Записаться<span class="b-visually-hidden"> к врачу {d.name}</span></button>
            </div>
          </li>
        {/each}
      </ul>
      {#if filtered.length > shown}
        <button type="button" class="b-btn b-btn--ghost b-cat__morebtn" onclick={() => (shown += pageSize)}>Показать ещё {Math.min(pageSize, filtered.length - shown)}</button>
      {/if}
    {/if}
  </div>

  <aside class="b-cat__detail" aria-label="Выбранный врач">
    {#if sel && !mobile}
      {#key sel.id}
        <div in:fly={detT}>{@render detail(sel, 'pane')}</div>
      {/key}
    {:else if !sel}
      <p class="b-muted">Выберите врача в списке.</p>
    {/if}
  </aside>
</div>

<Sheet bind:open={sheet} title="Врач и запись">
  {#if sel && mobile}{@render detail(sel, 'sheet')}{/if}
</Sheet>

<Sheet bind:open={filtersOpen} title="Все фильтры">
  <div class="b-filters">
    <section aria-label="Кому нужен врач">{@render whoSeg()}</section>
    <fieldset class="b-filters__set">
      <legend>Направление</legend>
      <div class="b-filters__chips">
        <button type="button" class="b-chip" aria-pressed={group === ''} onclick={() => { group = ''; again(); }}>Все</button>
        {#each groups as g (g.id)}<button type="button" class="b-chip" aria-pressed={group === g.id} onclick={() => { group = g.id; again(); }}>{g.title}</button>{/each}
      </div>
    </fieldset>
    <fieldset class="b-filters__set">
      <legend>Адрес</legend>
      <div class="b-filters__chips">
        <button type="button" class="b-chip" aria-pressed={address === ''} onclick={() => { address = ''; again(); }}>Любой</button>
        {#each addresses as a (a.id)}<button type="button" class="b-chip" aria-pressed={address === a.id} onclick={() => { address = a.id; again(); }}>{a.title}</button>{/each}
      </div>
    </fieldset>
    <fieldset class="b-filters__set">
      <legend>Свободное время</legend>
      <div class="b-filters__chips">
        <button type="button" class="b-chip" aria-pressed={day === ''} onclick={() => { day = ''; again(); }}>Любой день</button>
        {#each days as d}<button type="button" class="b-chip" aria-pressed={day === d} onclick={() => { day = d; again(); }}>{d}</button>{/each}
      </div>
    </fieldset>
  </div>
  {#snippet footer()}
    <button type="button" class="b-btn b-btn--ghost" onclick={reset}>Сбросить</button>
    <button type="button" class="b-btn b-btn--primary" onclick={() => (filtersOpen = false)}>Показать {filtered.length} {pl(filtered.length, 'врача', 'врачей', 'врачей')}</button>
  {/snippet}
</Sheet>
