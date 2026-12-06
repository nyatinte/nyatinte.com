<script lang="ts">
  let enabled = $state(false);

  function isElement(target: EventTarget | null): target is Element {
    return target !== null && "closest" in target;
  }

  function handleClick(event: MouseEvent) {
    const target = event.target;
    if (event.altKey || !isElement(target)) {
      return;
    }
    if (target.closest('[class*="svelte-grab-"], [class*="sg-"]')) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    target.dispatchEvent(
      new MouseEvent("click", {
        altKey: true,
        bubbles: true,
        button: 0,
        cancelable: true,
        clientX: event.clientX,
        clientY: event.clientY,
        composed: true,
        screenX: event.screenX,
        screenY: event.screenY,
        view: window,
      }),
    );
  }

  $effect(() => {
    if (!enabled) {
      return;
    }

    window.addEventListener("click", handleClick, { capture: true });
    return () => {
      window.removeEventListener("click", handleClick, { capture: true });
    };
  });
</script>

<button
  aria-label="svelte-grab のタップ選択"
  aria-pressed={enabled}
  class="svelte-grab-touch-toggle"
  onclick={() => {
    enabled = !enabled;
  }}
  type="button"
>
  Grab
</button>

<style>
  @layer components {
    .svelte-grab-touch-toggle {
      position: fixed;
      inset-block-start: 50%;
      inset-inline-end: max(0.5rem, env(safe-area-inset-right));
      z-index: 9000;
      min-height: 44px;
      padding: 0.5rem 0.75rem;
      font: inherit;
      font-size: 0.8125rem;
      font-weight: 600;
      line-height: 1;
      color: var(--home-foreground);
      touch-action: manipulation;
      cursor: pointer;
      background: var(--home-nav-background);
      border: 1px solid var(--home-nav-border);
      border-radius: 9999px;
      transform: translateY(-50%);
      transition: none;
    }

    .svelte-grab-touch-toggle[aria-pressed="true"] {
      color: var(--home-background);
      background: var(--home-foreground);
      border-color: var(--home-foreground);
    }

    .svelte-grab-touch-toggle:focus-visible {
      outline: 2px solid currentcolor;
      outline-offset: 2px;
    }
  }

  :global(body .svelte-grab-overlay .svelte-grab-popup) {
    display: flex;
    flex-direction: column;
    min-width: 0;
    max-width: calc(100vw - 16px);
    max-height: calc(100dvh - 16px);
  }

  @media (width <= 600px) {
    :global(body .svelte-grab-overlay .svelte-grab-popup) {
      width: calc(100vw - 16px);
    }
  }

  :global(body .svelte-grab-overlay .svelte-grab-content) {
    flex: 1 1 auto;
    min-height: 0;
  }

  :global(body .svelte-grab-overlay .svelte-grab-footer) {
    flex-shrink: 0;
    flex-wrap: wrap;
  }

  :global(body .svelte-grab-overlay .svelte-grab-footer .svelte-grab-btn) {
    flex: 1 1 auto;
  }
</style>
