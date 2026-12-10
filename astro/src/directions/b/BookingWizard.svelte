<script lang="ts">
  // "Запись за 3 шага": direction, doctor, time. A real sequence, so the steps are numbered.
  // Doctors and slots are DEMO data shaped like the clinic's schedule.
  import { onMount, tick } from 'svelte';
  import { fly, fade } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import Icon from './Icon.svelte';
  import Slots from './Slots.svelte';

  type Day = { id: string; label: string; times: string[] };
  type WDoc = { id: string; name: string; short: string; role: string; href: string; thumb: string | null; initials: string; price: number | null; rating: { avg: number; count: number } | null; next: { day: string; time: string }; days: Day[]; addresses: { id: string; title: string }[] };
  type WGroup = { id: string; title: string; count: number; icon: string };

  let { groups, pool, doctorsUrl }: { groups: WGroup[]; pool: Record<string, WDoc[]>; doctorsUrl: string } = $props();

  let step = $state(1);
  let done = $state(false);
  let dir = $state(1);
  let groupId = $state('');
  let docId = $state('');
  let day = $state('');
  let time = $state('');
  let error = $state('');
  let reduce = $state(true);
  let paneHead: HTMLElement | null = $state(null);
  let touched = false;

  let group = $derived(groups.find((g) => g.id === groupId));
  let list = $derived(groupId ? pool[groupId] ?? [] : []);
  let doc = $derived(list.find((d) => d.id === docId));
  let dayLabel = $derived(doc?.days.find((d) => d.id === day)?.label ?? '');

  const rub = (n: number) => (n === 0 ? 'Бесплатно' : new Intl.NumberFormat('ru-RU').format(n) + ' ₽');
  const fmt = (n: number) => n.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const word = (n: number) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? 'врач' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'врача' : 'врачей'; };

  async function go(n: number, isDone = false) {
    dir = n > step || (isDone && !done) ? 1 : -1;
    step = n;
    done = isDone;
    error = '';
    touched = true;
    await tick();
    paneHead?.focus({ preventScroll: true });
  }
  function pickGroup(id: string) { if (id !== groupId) { docId = ''; time = ''; day = ''; } groupId = id; go(2); }
  function pickDoc(id: string) { if (id !== docId) { time = ''; day = ''; } docId = id; go(3); }
  function confirm() {
    if (!time) { error = 'Выберите время, чтобы продолжить'; return; }
    go(3, true);
  }
  // The smart search sits next to the widget: hand the patient over to it.
  function askSearch() {
    const input = document.querySelector<HTMLInputElement>('.b-searchcard input');
    if (!input) return;
    input.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    input.focus({ preventScroll: true });
  }
  function restart() { groupId = ''; docId = ''; time = ''; day = ''; go(1); }

  const steps = [
    { n: 1, label: 'Направление' },
    { n: 2, label: 'Врач' },
    { n: 3, label: 'Время' },
  ];
  const value = (n: number) => (n === 1 ? group?.title : n === 2 ? doc?.short : time ? `${dayLabel}, ${time}` : '');
  const reachable = (n: number) => n === 1 || (n === 2 && !!groupId) || (n === 3 && !!docId);
  const complete = (n: number) => (n === 1 ? !!groupId && step > 1 : n === 2 ? !!docId && step > 2 : done);

  onMount(() => { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; });
  let inT = $derived({ x: dir * 28, duration: reduce ? 0 : 280, easing: cubicOut, opacity: 0 });
  let outT = $derived({ duration: reduce ? 0 : 120 });
  let progress = $derived(done ? 1 : (step - 1) / 3 + (step === 3 && time ? 1 / 6 : 0));
</script>

<section class="b-wiz" id="booking" aria-labelledby="b-wiz-title">
  <header class="b-wiz__head">
    <h2 class="b-wiz__title" id="b-wiz-title">Запись за 3 шага</h2>
    <span class="b-badge b-badge--demo">Время в макете условное</span>
  </header>

  <ol class="b-wiz__steps" style:--p={progress}>
    {#each steps as s (s.n)}
      <li>
        <button type="button" class="b-wiz__step" class:is-done={complete(s.n)} aria-current={step === s.n && !done ? 'step' : undefined} disabled={!reachable(s.n)} onclick={() => go(s.n)}>
          <span class="b-wiz__num" aria-hidden="true">{#if complete(s.n)}<Icon name="check" size={16} stroke={2.4} />{:else}{s.n}{/if}</span>
          <span class="b-wiz__sl">
            <span class="b-wiz__label">{s.label}</span>
            {#if value(s.n) || step === s.n}<span class="b-wiz__val">{value(s.n) || 'Выберите'}</span>{/if}
          </span>
        </button>
      </li>
    {/each}
  </ol>

  <div class="b-wiz__stage">
    {#key `${step}-${done}`}
      <div class="b-wiz__pane" in:fly={inT} out:fade={outT}>
        {#if step === 1}
          <h3 class="b-wiz__q" tabindex="-1" bind:this={paneHead}>Какой врач нужен?</h3>
          <ul class="b-wiz__groups">
            {#each groups as g (g.id)}
              <li>
                <button type="button" class="b-gbtn" class:is-on={groupId === g.id} onclick={() => pickGroup(g.id)}>
                  <span class="b-gbtn__ico"><Icon name={g.icon} size={22} /></span>
                  <span class="b-gbtn__t">{g.title}</span>
                  <span class="b-gbtn__c">{g.count} {word(g.count)}</span>
                </button>
              </li>
            {/each}
            <li>
              <button type="button" class="b-gbtn b-gbtn--help" onclick={askSearch}>
                <span class="b-gbtn__ico"><Icon name="search" size={22} /></span>
                <span class="b-gbtn__t">Не знаю, к кому</span>
                <span class="b-gbtn__c">Опишите жалобу в поиске</span>
              </button>
            </li>
          </ul>
        {:else if step === 2}
          <div class="b-wiz__bar">
            <button type="button" class="b-iconbtn" aria-label="Назад к выбору направления" onclick={() => go(1)}><Icon name="chevL" size={22} /></button>
            <h3 class="b-wiz__q" tabindex="-1" bind:this={paneHead}>{group?.title}: ближайшее время</h3>
          </div>
          <ul class="b-wiz__docs">
            {#each list as d (d.id)}
              <li>
                <button type="button" class="b-drow" class:is-on={docId === d.id} onclick={() => pickDoc(d.id)}>
                  <span class="b-ava">{#if d.thumb}<img src={d.thumb} alt="" width="48" height="48" loading="lazy" />{:else}{d.initials}{/if}</span>
                  <span class="b-drow__main">
                    <span class="b-drow__name">{d.name}</span>
                    <span class="b-drow__role">{d.role}</span>
                  </span>
                  <span class="b-drow__side">
                    <span class="b-slotpill"><span class="b-dot" aria-hidden="true"></span>{d.next.day}, {d.next.time}</span>
                    {#if d.rating}<span class="b-drow__rate"><Icon name="star" size={14} filled stroke={0} /> {fmt(d.rating.avg)}</span>{/if}
                  </span>
                </button>
              </li>
            {/each}
          </ul>
          <a class="b-link b-wiz__all" href={`${doctorsUrl}?group=${groupId}`}>Все врачи направления: {group?.count}</a>
        {:else if step === 3 && !done && doc}
          <div class="b-wiz__bar">
            <button type="button" class="b-iconbtn" aria-label="Назад к выбору врача" onclick={() => go(2)}><Icon name="chevL" size={22} /></button>
            <h3 class="b-wiz__q" tabindex="-1" bind:this={paneHead}>Когда удобно прийти?</h3>
          </div>
          <div class="b-wiz__who">
            <span class="b-ava b-ava--s">{#if doc.thumb}<img src={doc.thumb} alt="" width="40" height="40" />{:else}{doc.initials}{/if}</span>
            <span><b>{doc.name}</b><span class="b-muted">{doc.role}{doc.price ? `, приём ${rub(doc.price)}` : ''}</span></span>
          </div>
          <Slots days={doc.days} bind:day bind:time name="wiz-{doc.id}" />
          <div class="b-wiz__cta">
            <button type="button" class="b-btn b-btn--primary b-btn--l" onclick={confirm}>{time ? `Записаться на ${time}` : 'Записаться'}</button>
            <p class="b-wiz__err" role="status" aria-live="polite">{error}</p>
          </div>
        {:else if done && doc}
          <div class="b-wiz__done">
            <span class="b-wiz__ok" aria-hidden="true"><Icon name="check" size={28} stroke={2.4} /></span>
            <h3 class="b-wiz__q" tabindex="-1" bind:this={paneHead}>Время выбрано</h3>
            <dl class="b-ticket">
              <div><dt>Врач</dt><dd>{doc.name}</dd></div>
              <div><dt>Когда</dt><dd>{dayLabel}, {time}</dd></div>
              {#if doc.addresses[0]}<div><dt>Адрес</dt><dd>{doc.addresses[0].title}</dd></div>{/if}
              {#if doc.price}<div><dt>Приём</dt><dd>{rub(doc.price)}</dd></div>{/if}
            </dl>
            <p class="b-muted">Следующий шаг: имя, телефон и согласие на обработку данных. В макете заявка не отправляется.</p>
            <div class="b-wiz__again">
              <button type="button" class="b-btn b-btn--soft" onclick={() => go(3)}>Изменить время</button>
              <button type="button" class="b-btn b-btn--ghost" onclick={restart}>Новая запись</button>
            </div>
          </div>
        {/if}
      </div>
    {/key}
  </div>
</section>
