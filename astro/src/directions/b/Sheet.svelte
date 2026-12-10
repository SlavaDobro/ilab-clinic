<script lang="ts">
  // Bottom sheet on phones, centred panel on wide screens. Built on <dialog>: focus stays inside,
  // Escape closes, the page behind is inert. The close animation plays before the dialog closes.
  import type { Snippet } from 'svelte';
  let {
    open = $bindable(false),
    title,
    id = 'b-sheet-' + Math.random().toString(36).slice(2, 8),
    wide = false,
    children,
    footer,
  }: { open?: boolean; title: string; id?: string; wide?: boolean; children: Snippet; footer?: Snippet } = $props();

  let dlg: HTMLDialogElement;
  let closing = $state(false);
  let opener: Element | null = null;

  $effect(() => {
    if (!dlg) return;
    if (open && !dlg.open) {
      opener = document.activeElement;
      closing = false;
      dlg.showModal();
      document.documentElement.classList.add('b-locked');
    } else if (!open && dlg.open && !closing) {
      closing = true;
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      setTimeout(() => {
        dlg.close();
        closing = false;
        document.documentElement.classList.remove('b-locked');
        if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
      }, reduce ? 0 : 200);
    }
  });

  function onCancel(e: Event) { e.preventDefault(); open = false; }
  function onClick(e: MouseEvent) { if (e.target === dlg) open = false; }
</script>

<dialog bind:this={dlg} class="b-sheet" class:is-closing={closing} class:is-wide={wide} aria-labelledby="{id}-t" oncancel={onCancel} onclick={onClick}>
  <div class="b-sheet__inner">
    <div class="b-sheet__grab" aria-hidden="true"></div>
    <header class="b-sheet__head">
      <h2 class="b-sheet__title" id="{id}-t">{title}</h2>
      <button type="button" class="b-iconbtn b-sheet__close" aria-label="Закрыть" onclick={() => (open = false)}>
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></svg>
      </button>
    </header>
    <div class="b-sheet__body">{@render children()}</div>
    {#if footer}<footer class="b-sheet__foot">{@render footer()}</footer>{/if}
  </div>
</dialog>
