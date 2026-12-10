<script lang="ts">
  // Day and time picker. DEMO slots; the clinic's schedule replaces them in the same shape.
  type Day = { id: string; label: string; times: string[] };
  let {
    days,
    day = $bindable(''),
    time = $bindable(''),
    name = 'slot',
  }: { days: Day[]; day?: string; time?: string; name?: string } = $props();

  // Start on the first day that has free time.
  $effect.pre(() => { if (!day || !days.some((d) => d.id === day)) day = (days.find((d) => d.times.length) ?? days[0])?.id ?? ''; });
  let current = $derived(days.find((d) => d.id === day) ?? days[0]);
</script>

<div class="b-slots">
  <fieldset class="b-slots__set">
    <legend class="b-slots__legend">День</legend>
    <div class="b-slots__days">
      {#each days as d (d.id)}
        <label class="b-daychip" class:is-on={day === d.id} class:is-empty={!d.times.length}>
          <input type="radio" name="{name}-day" value={d.id} bind:group={day} disabled={!d.times.length} onchange={() => (time = '')} />
          <span class="b-daychip__l">{d.label}</span>
          <span class="b-daychip__s">{d.times.length ? `${d.times.length} ${d.times.length === 1 ? 'окно' : d.times.length < 5 ? 'окна' : 'окон'}` : 'нет мест'}</span>
        </label>
      {/each}
    </div>
  </fieldset>
  <fieldset class="b-slots__set">
    <legend class="b-slots__legend">Время</legend>
    <div class="b-slots__times">
      {#each current?.times ?? [] as t (current.id + t)}
        <label class="b-timechip" class:is-on={time === t}>
          <input type="radio" name="{name}-time" value={t} bind:group={time} />
          {t}
        </label>
      {/each}
    </div>
  </fieldset>
</div>
