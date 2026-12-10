<script lang="ts">
  // Booking on the doctor profile: a sticky card on wide screens, a bottom bar with a sheet on phones and tablets.
  // DEMO slots; the clinic's schedule replaces them in the same shape.
  import { onMount } from 'svelte';
  import Icon from './Icon.svelte';
  import Slots from './Slots.svelte';
  import Sheet from './Sheet.svelte';

  type Day = { id: string; label: string; times: string[] };
  let { doctor, days, addresses, next, price }: { doctor: string; days: Day[]; addresses: { id: string; title: string }[]; next: { day: string; time: string }; price: number | null } = $props();

  let mobile = $state(false);
  let open = $state(false);
  let address = $state(addresses[0]?.id ?? '');
  let day = $state('');
  let time = $state('');
  let booked = $state('');
  let error = $state('');
  const rub = (n: number) => (n === 0 ? 'Бесплатно' : new Intl.NumberFormat('ru-RU').format(n) + ' ₽');

  onMount(() => {
    const mq = matchMedia('(max-width: 1023px)');
    mobile = mq.matches;
    mq.addEventListener('change', (e) => { mobile = e.matches; if (!e.matches) open = false; });
    const fromHash = () => { if (location.hash === '#booking' && mobile) open = true; };
    fromHash();
    addEventListener('hashchange', fromHash);
  });

  function book() {
    if (!time) { error = 'Выберите время'; return; }
    error = '';
    booked = `${days.find((d) => d.id === day)?.label ?? ''}, ${time}`;
  }
</script>

{#snippet form(place: string)}
  <div class="b-bookform">
    {#if booked}
      <div class="b-det__done" role="status">
        <span class="b-wiz__ok" aria-hidden="true"><Icon name="check" size={24} stroke={2.4} /></span>
        <div><b>Выбрано: {booked}</b><p class="b-muted b-small">Следующий шаг: имя, телефон и согласие на обработку данных. В макете заявка не отправляется.</p></div>
        <button type="button" class="b-btn b-btn--soft" onclick={() => (booked = '')}>Изменить</button>
      </div>
    {:else}
      {#if addresses.length > 1}
        <fieldset class="b-slots__set">
          <legend class="b-slots__legend">Адрес</legend>
          <div class="b-filters__chips">
            {#each addresses as a (a.id)}
              <label class="b-chip" class:is-on={address === a.id}><input class="b-visually-hidden" type="radio" name="addr-{place}" value={a.id} bind:group={address} />{a.title}</label>
            {/each}
          </div>
        </fieldset>
      {:else if addresses[0]}
        <p class="b-det__addr"><Icon name="pin" size={18} />{addresses[0].title}</p>
      {/if}
      <Slots {days} bind:day bind:time name="prof-{place}" />
      <button type="button" class="b-btn b-btn--primary b-btn--l b-btn--block" onclick={book}>{time ? `Записаться на ${time}` : 'Записаться'}</button>
      <p class="b-wiz__err" aria-live="polite">{error}</p>
    {/if}
    <p class="b-small b-muted">Время в макете условное. Удобнее по телефону? <a href="tel:+78314205555">+7 (831) 420-55-55</a></p>
  </div>
{/snippet}

{#if !mobile}
  <section class="b-bookcard" id="booking" aria-labelledby="bookcard-t">
    <h2 class="b-bookcard__t" id="bookcard-t">Запись на приём</h2>
    {@render form('card')}
  </section>
{/if}

<div class="b-bookbar">
  <p class="b-bookbar__info"><span class="b-bookbar__l">Ближайшее время</span><b><span class="b-dot" aria-hidden="true"></span>{next.day}, {next.time}</b>{#if price != null}<span class="b-bookbar__p">Приём {rub(price)}</span>{/if}</p>
  <button type="button" class="b-btn b-btn--primary b-btn--l" aria-haspopup="dialog" onclick={() => (open = true)}>Записаться</button>
</div>

<Sheet bind:open title="Запись: {doctor}">
  {#if mobile}{@render form('sheet')}{/if}
</Sheet>
