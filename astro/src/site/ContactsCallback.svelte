<script lang="ts">
  // Callback request for c-contacts. Mock-up only: nothing is sent anywhere, the form just checks the fields and confirms.
  // ?service=… (from the MRI/CT model and stories) becomes the subject of the request.
  import { onMount, tick } from 'svelte';
  let { policyHref }: { policyHref: string } = $props();

  let name = $state('');
  let phone = $state('');
  let service = $state('');
  let agree = $state(false);
  onMount(() => { service = (new URLSearchParams(location.search).get('service') ?? '').slice(0, 80); });
  let tried = $state(false);
  let sent = $state(false);
  let nameEl: HTMLInputElement | undefined = $state();
  let phoneEl: HTMLInputElement | undefined = $state();
  let agreeEl: HTMLInputElement | undefined = $state();
  let doneEl: HTMLElement | undefined = $state();

  const digits = (s: string) => s.replace(/\D/g, '');
  let nameErr = $derived(name.trim().length < 2 ? 'Напишите, как к вам обращаться.' : '');
  let phoneErr = $derived.by(() => {
    const d = digits(phone);
    if (!d) return 'Укажите телефон, чтобы мы могли перезвонить.';
    if (!(d.length === 10 || (d.length === 11 && /^[78]/.test(d)))) return 'Проверьте номер: нужно 10 цифр после +7, например +7 900 123-45-67.';
    return '';
  });

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    tried = true;
    if (nameErr) return nameEl?.focus();
    if (phoneErr) return phoneEl?.focus();
    if (!agree) return agreeEl?.focus();
    sent = true;
    await tick();
    doneEl?.focus();
  }
  async function again() {
    sent = false;
    tried = false;
    await tick();
    phoneEl?.focus();
  }
</script>

<div class="cb">
  {#if sent}
    <div class="cb-done" role="status" tabindex="-1" bind:this={doneEl}>
      <span class="cb-done__mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
      <p class="cb-done__t">Спасибо, {name.trim()}! Заявка принята.</p>
      <p class="cb-done__s">В макете заявка никуда не отправляется. На сайте администратор перезвонит на номер <span class="c-num">{phone.trim()}</span>.</p>
      <button type="button" class="c-btn c-btn--line" onclick={again}>Изменить данные</button>
    </div>
  {:else}
    <form class="cb-form" novalidate onsubmit={submit} aria-labelledby="cb-title">
      {#if service}<p class="cb-service"><span>Запись на исследование</span><b>{service}</b><button type="button" onclick={() => (service = '')}>Убрать</button></p>{/if}
      <div class="cb-field" class:is-bad={tried && nameErr}>
        <label for="cb-name">Как к вам обращаться</label>
        <input id="cb-name" name="name" type="text" autocomplete="name" autocapitalize="words" required bind:value={name} bind:this={nameEl}
          aria-invalid={tried && !!nameErr} aria-describedby={tried && nameErr ? 'cb-name-err' : undefined} />
        {#if tried && nameErr}<p class="cb-err" id="cb-name-err">{nameErr}</p>{/if}
      </div>
      <div class="cb-field" class:is-bad={tried && phoneErr}>
        <label for="cb-phone">Телефон</label>
        <input id="cb-phone" name="tel" type="tel" inputmode="tel" autocomplete="tel" placeholder="+7 900 123-45-67" required bind:value={phone} bind:this={phoneEl}
          aria-invalid={tried && !!phoneErr} aria-describedby={tried && phoneErr ? 'cb-phone-err' : undefined} />
        {#if tried && phoneErr}<p class="cb-err" id="cb-phone-err">{phoneErr}</p>{/if}
      </div>
      <div class="cb-field" class:is-bad={tried && !agree}>
        <label class="cb-agree"><input type="checkbox" name="agree" required bind:checked={agree} bind:this={agreeEl} aria-invalid={tried && !agree} aria-describedby={tried && !agree ? 'cb-agree-err' : undefined} />
          <span>Даю согласие на <a href={policyHref}>обработку персональных данных</a></span></label>
        {#if tried && !agree}<p class="cb-err" id="cb-agree-err">Отметьте согласие, без него мы не можем принять заявку.</p>{/if}
      </div>
      <button type="submit" class="c-btn c-btn--primary c-btn--big cb-submit">Перезвоните мне</button>
    </form>
  {/if}
</div>

<style>
  .cb-form { display: grid; gap: 16px; }
  .cb-field { display: grid; gap: 6px; }
  .cb-field label { font-weight: 600; font-size: 0.9375rem; }
  .cb-field input {
    width: 100%; min-height: 52px; padding: 0 18px; border: 0; border-radius: var(--c-r-s); background: var(--c-surface);
    box-shadow: inset 0 0 0 1.5px var(--c-line-strong); font-size: 1.0625rem; transition: box-shadow 0.15s ease, background-color 0.15s ease;
  }
  .cb-field input::placeholder { color: var(--c-muted); opacity: 1; }
  .cb-field input:hover { box-shadow: inset 0 0 0 1.5px var(--c-brand); }
  .cb-field input:focus-visible { outline: none; background: #fff; box-shadow: inset 0 0 0 2px var(--c-brand), 0 0 0 4px var(--c-brand-soft-2); }
  .cb-field.is-bad input { box-shadow: inset 0 0 0 2px var(--c-danger); background: #fff; }
  .cb-err { display: flex; gap: 8px; margin: 0; color: var(--c-danger); font-size: 0.875rem; font-weight: 500; }
  .cb-err::before { content: '!'; flex: none; display: grid; place-items: center; width: 18px; height: 18px; margin-top: 1px; border-radius: 50%; background: var(--c-danger); color: #fff; font-size: 0.75rem; font-weight: 700; }
  .cb-submit { justify-self: start; }
  .cb-field .cb-agree { display: flex; align-items: center; gap: 12px; min-height: 44px; font-weight: 400; cursor: pointer; }
  .cb-field .cb-agree input { flex: none; width: 24px; min-height: 24px; height: 24px; margin: 0; padding: 0; box-shadow: none !important; accent-color: var(--c-brand); cursor: pointer; }
  .cb-field .cb-agree input:focus-visible { outline: 3px solid var(--c-focus); outline-offset: 2px; }
  .cb-service { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 0 12px; margin: 0; padding: 12px 16px; border-radius: var(--c-r-s); background: var(--c-brand-soft); }
  .cb-service span { font-size: 0.875rem; color: var(--c-muted); } .cb-service b { grid-row: 2; font-weight: 600; }
  .cb-service button { grid-row: 1 / 3; grid-column: 2; min-height: 44px; padding: 0 8px; border: 0; background: none; color: var(--c-brand); font-weight: 600; cursor: pointer; }

  .cb-done { display: grid; gap: 10px; justify-items: start; padding: 4px 0; outline: none; }
  .cb-done:focus-visible { outline: 3px solid var(--c-focus); outline-offset: 6px; border-radius: 8px; }
  .cb-done__mark { display: grid; place-items: center; width: 48px; height: 48px; border-radius: 50%; background: var(--c-ok-bg); }
  .cb-done__mark svg { width: 26px; height: 26px; fill: none; stroke: var(--c-ok-ink); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
  .cb-done__t { margin: 6px 0 0; font-size: 1.25rem; font-weight: 600; letter-spacing: -0.01em; }
  .cb-done__s { margin: 0 0 8px; color: var(--c-muted); }
  @media (prefers-reduced-motion: no-preference) {
    .cb-done { animation: cb-in 0.32s var(--c-ease); }
  }
  @keyframes cb-in { from { opacity: 0; transform: translateY(8px); } }
  @media (max-width: 420px) { .cb-submit { justify-self: stretch; } }
</style>
