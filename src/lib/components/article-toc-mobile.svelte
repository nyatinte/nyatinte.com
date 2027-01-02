<script lang="ts">
  import { smoothAnchorScroll } from "../log/smooth-anchor-scroll";
  import arrowUp from "@tabler/icons/outline/arrow-up.svg?url";
  import listIcon from "@tabler/icons/outline/list.svg?url";
  import closeIcon from "@tabler/icons/outline/x.svg?url";
  import { onMount } from "svelte";
  import "../styles/article-toc-mobile.css";
  import { scrollToTop, shouldShowBackToTop } from "../back-to-top";
  import { pulseHaptic } from "../log/toc-haptics";
  import { getTocScrollIndicator } from "../log/toc-scroll-indicator";
  import type { TocHeading } from "../log/toc";

  let { headings, active }: { headings: Array<TocHeading>; active: string } =
    $props();

  const sheetId = "article-toc-sheet";
  const titleId = "article-toc-sheet-title";

  let scrollY = $state(0);
  let open = $state(false);
  let indicator = $state(
    getTocScrollIndicator({
      scrollTop: 0,
      clientHeight: 0,
      scrollHeight: 0,
    }),
  );

  let dialogEl: HTMLDialogElement | undefined;
  let tocButtonEl: HTMLButtonElement | undefined;
  let closeButtonEl: HTMLButtonElement | undefined;
  let listEl: HTMLElement | undefined;

  const showTop = $derived(shouldShowBackToTop(scrollY));

  function prefersReducedMotion() {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function updateScrollIndicator() {
    if (!listEl) {
      return;
    }
    indicator = getTocScrollIndicator({
      scrollTop: listEl.scrollTop,
      clientHeight: listEl.clientHeight,
      scrollHeight: listEl.scrollHeight,
    });
  }

  function scrollActiveIntoView() {
    const link = listEl?.querySelector<HTMLElement>(
      '[aria-current="location"]',
    );
    if (!listEl || !link) {
      return;
    }
    listEl.scrollTo({
      behavior: "instant",
      top: link.offsetTop - listEl.clientHeight / 2 + link.offsetHeight / 2,
    });
    updateScrollIndicator();
  }

  function openSheet() {
    pulseHaptic();
    open = true;
    if (!dialogEl) {
      return;
    }
    dialogEl.showModal();
    updateScrollIndicator();
    scrollActiveIntoView();
    closeButtonEl?.focus({ preventScroll: true });
  }

  function closeSheet(returnFocus = true) {
    if (!open) {
      return;
    }
    open = false;
    dialogEl?.close();
    if (returnFocus) {
      tocButtonEl?.focus({ preventScroll: true });
    }
  }

  function onScrimClick(event: MouseEvent) {
    if (event.target === dialogEl) {
      closeSheet();
    }
  }

  function trapFocus(event: KeyboardEvent) {
    if (event.key !== "Tab" || !dialogEl) {
      return;
    }
    const focusable = Array.from(
      dialogEl.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"),
    );
    const first = focusable[0];
    const last = focusable.at(-1);
    if (!first || !last) {
      return;
    }
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  onMount(() => {
    const mobileQuery = matchMedia("(width < 1150px)");
    const onWidthChange = () => {
      if (!mobileQuery.matches) {
        closeSheet();
      }
    };
    mobileQuery.addEventListener("change", onWidthChange);
    return () => {
      mobileQuery.removeEventListener("change", onWidthChange);
      dialogEl?.close();
    };
  });
</script>

<svelte:window bind:scrollY />

<div class="mobile-toc-pill" class:solo={!showTop}>
  {#if showTop}
    <button
      aria-label="ページの先頭へ戻る"
      class="mobile-toc-pill-btn mobile-toc-pill-top"
      onclick={() => scrollToTop(prefersReducedMotion())}
      title="ページの先頭へ戻る"
      type="button"
    >
      <span
        aria-hidden="true"
        class="mobile-toc-icon"
        style:mask-image={`url("${arrowUp}")`}
      ></span>
    </button>
    <span aria-hidden="true" class="mobile-toc-pill-divider"></span>
  {/if}
  <button
    aria-controls={sheetId}
    aria-expanded={open}
    aria-haspopup="dialog"
    bind:this={tocButtonEl}
    class="mobile-toc-pill-btn mobile-toc-pill-toc"
    onclick={openSheet}
    type="button"
  >
    <span
      aria-hidden="true"
      class="mobile-toc-icon"
      style:mask-image={`url("${listIcon}")`}
    ></span>
    <span>目次</span>
  </button>
</div>

<dialog
  aria-labelledby={titleId}
  bind:this={dialogEl}
  class="mobile-toc-sheet"
  id={sheetId}
  oncancel={(event) => {
    event.preventDefault();
    closeSheet();
  }}
  onclick={onScrimClick}
  onkeydown={trapFocus}
>
  <div class="mobile-toc-panel">
    <span aria-hidden="true" class="mobile-toc-handle"></span>
    <div class="mobile-toc-head">
      <h2 id={titleId}>目次</h2>
      <button
        aria-label="目次を閉じる"
        bind:this={closeButtonEl}
        class="mobile-toc-close"
        onclick={() => closeSheet()}
        type="button"
      >
        <span
          aria-hidden="true"
          class="mobile-toc-icon"
          style:mask-image={`url("${closeIcon}")`}
        ></span>
      </button>
    </div>
    <div class="mobile-toc-list-wrap">
      <nav
        aria-label="記事の目次"
        bind:this={listEl}
        class="mobile-toc-list"
        class:can-scroll-down={indicator.canScrollDown}
        onscroll={updateScrollIndicator}
      >
        {#each headings as heading (heading.id)}
          <a
            aria-current={active === heading.id ? "location" : undefined}
            class:active={active === heading.id}
            class:level-2={heading.depth === 2}
            class:level-3={heading.depth === 3}
            href="#{heading.id}"
            onclick={() => {
              smoothAnchorScroll();
              closeSheet();
            }}>{heading.title}</a
          >
        {/each}
      </nav>
      {#if indicator.overflow}
        <div aria-hidden="true" class="mobile-toc-scroll-track">
          <div
            class="mobile-toc-scroll-thumb"
            style:height={`${indicator.heightRatio * 100}%`}
            style:top={`${indicator.topRatio * 100}%`}
          ></div>
        </div>
      {/if}
    </div>
  </div>
</dialog>
