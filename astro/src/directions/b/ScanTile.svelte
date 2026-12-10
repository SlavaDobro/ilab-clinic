<script lang="ts">
  // MRI / CT by body area: a segmented switch, a list of areas and the prices of the chosen area.
  // Prices are from the clinic's price list; the comparison texts are general and checked by the clinic's doctors.
  import Icon from './Icon.svelte';
  type Study = { name: string; price: number };
  type Zone = { id: string; title: string; hint: string; mri: Study[]; ct: Study[]; mriWhen: string; ctWhen: string };
  let { zones, compare, pricesHref, bookHref }: { zones: Zone[]; compare: [string, string, string][]; pricesHref: string; bookHref: string } = $props();

  let mode = $state<'mri' | 'ct'>('mri');
  let zoneId = $state('spine');
  let zone = $derived(zones.find((z) => z.id === zoneId)!);
  let studies = $derived(zone[mode]);
  const rub = (n: number) => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
  const from = (z: Zone, m: 'mri' | 'ct') => (z[m].length ? Math.min(...z[m].map((s) => s.price)) : null);
  const label = { mri: 'МРТ', ct: 'КТ' };

  function setMode(m: 'mri' | 'ct') {
    mode = m;
    if (!zone[m].length) zoneId = (zones.find((z) => z[m].length) ?? zones[0]).id;
  }
  function onKey(e: KeyboardEvent) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setMode(mode === 'mri' ? 'ct' : 'mri'); (e.currentTarget as HTMLElement).querySelector<HTMLElement>('[aria-checked="true"]')?.focus(); }
  }
</script>

<div class="b-scan">
  <div class="b-seg b-seg--scan" role="radiogroup" aria-label="Вид исследования" tabindex="-1" onkeydown={onKey}>
    <span class="b-seg__thumb" style:--i={mode === 'mri' ? 0 : 1} aria-hidden="true"></span>
    <button type="button" role="radio" aria-checked={mode === 'mri'} tabindex={mode === 'mri' ? 0 : -1} onclick={() => setMode('mri')}>МРТ</button>
    <button type="button" role="radio" aria-checked={mode === 'ct'} tabindex={mode === 'ct' ? 0 : -1} onclick={() => setMode('ct')}>КТ</button>
  </div>

  <div class="b-scan__body">
    <ul class="b-scan__zones" aria-label="Область исследования">
      {#each zones as z (z.id)}
        {@const p = from(z, mode)}
        <li>
          <button type="button" class="b-zone" aria-pressed={zoneId === z.id} disabled={!z[mode].length} onclick={() => (zoneId = z.id)}>
            <span class="b-zone__t">{z.title}</span>
            <span class="b-zone__p">{p ? `от ${rub(p)}` : `только ${mode === 'mri' ? 'КТ' : 'МРТ'}`}</span>
          </button>
        </li>
      {/each}
    </ul>

    <div class="b-scan__detail" aria-live="polite">
      <p class="b-scan__zone">{label[mode]}: {zone.title.toLowerCase()}</p>
      <p class="b-scan__hint">{zone.hint}</p>
      <ul class="b-scan__studies">
        {#each studies as s (s.name)}
          <li><span>{s.name}</span><b>{rub(s.price)}</b></li>
        {/each}
      </ul>
      <p class="b-scan__when"><Icon name="spark" size={16} /> {mode === 'mri' ? zone.mriWhen : zone.ctWhen}</p>
      <div class="b-scan__cta">
        <a class="b-btn b-btn--primary" href={bookHref}>Записаться на {label[mode]}</a>
        <a class="b-link" href={pricesHref}>Все цены</a>
      </div>
    </div>
  </div>

  <details class="b-disclose">
    <summary>Чем отличаются МРТ и КТ <Icon name="chevD" size={18} /></summary>
    <table class="b-compare">
      <thead><tr><td></td><th scope="col">МРТ</th><th scope="col">КТ</th></tr></thead>
      <tbody>
        {#each compare as [k, a, b]}
          <tr><th scope="row">{k}</th><td>{a}</td><td>{b}</td></tr>
        {/each}
      </tbody>
    </table>
    <p class="b-muted b-small">Какое исследование подойдёт, решает врач. Не уверены? Позвоните <a href="tel:+78314205555">+7 (831) 420-55-55</a>, администратор подскажет.</p>
  </details>
</div>
