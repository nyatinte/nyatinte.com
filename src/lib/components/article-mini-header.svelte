<script lang="ts">
  import arrowLeft from "@tabler/icons/outline/arrow-left.svg?url";

  let { heading, title }: { heading?: HTMLElement; title: string } = $props();

  // X の widgets.js は読み込み後に埋め込みの高さを変えるため、実際の高さで数えると読み込みのたびに線が前後する
  const assumedPostHeight = 600;

  let visible = $state(false);
  let progress = $state(0);

  function updateProgress() {
    const posts = Array.from(document.querySelectorAll(".x-post"), (post) =>
      post.getBoundingClientRect(),
    );
    const distanceTo = (line: number) =>
      posts.reduce((distance, { height, top }) => {
        const passed = Math.min(Math.max(line - top, 0), height);
        return height > 0
          ? distance - passed + (passed / height) * assumedPostHeight
          : distance;
      }, window.scrollY + line);
    const { clientHeight, scrollHeight } = document.documentElement;
    const end = distanceTo(scrollHeight - clientHeight - window.scrollY);
    progress = end > 0 ? Math.min(Math.max(distanceTo(0) / end, 0), 1) : 0;
  }

  $effect(() => {
    if (!heading) {
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      const entry = entries.at(-1);
      visible =
        entry !== undefined &&
        !entry.isIntersecting &&
        entry.boundingClientRect.top < 0;
      updateProgress();
    });
    observer.observe(heading);
    return () => {
      observer.disconnect();
      visible = false;
    };
  });
</script>

<svelte:window onresize={updateProgress} onscroll={updateProgress} />

<nav
  aria-label="一覧に戻る"
  class="mini-header"
  data-visible={visible ? "" : undefined}
  inert={!visible || undefined}
  style:--reading-progress={progress}
>
  <div class="article-columns">
    <div class="inner">
      <a class="back" href="/log">
        <span
          aria-hidden="true"
          class="icon"
          style:mask-image={`url("${arrowLeft}")`}
        ></span>
        <span>ログ</span>
      </a>
      <span class="title">{title}</span>
    </div>
  </div>
</nav>

<style>
  @layer components {
    :global(html:has(.mini-header)) {
      scroll-padding-block-start: 3rem;
    }
    .mini-header {
      position: fixed;
      inset: 0 0 auto;
      z-index: 3;
      block-size: 3rem;
      view-transition-name: article-mini-header;
      color: var(--home-foreground);
      background: color-mix(in oklch, var(--home-background) 82%, transparent);
      border-block-end: 1px solid var(--home-nav-border);
      backdrop-filter: blur(12px);
      opacity: 0;
      visibility: hidden;
      transform: translateY(-100%);
      transition:
        opacity 160ms ease,
        transform 160ms ease,
        visibility 0s linear 160ms;
    }
    .mini-header[data-visible] {
      opacity: 1;
      visibility: visible;
      transform: none;
      transition:
        opacity 160ms ease,
        transform 160ms ease;
    }
    .mini-header::after {
      position: absolute;
      inset-inline: 0;
      inset-block-end: 0;
      block-size: 2px;
      content: "";
      background: var(--home-accent);
      transform: scaleX(var(--reading-progress));
      transform-origin: left;
    }
    .inner {
      display: flex;
      gap: 0.5rem;
      align-items: center;
      grid-column: 2;
      block-size: 3rem;
      min-inline-size: 0;
    }
    .back {
      display: inline-flex;
      flex: none;
      gap: 0.25rem;
      align-items: center;
      justify-content: center;
      min-inline-size: 2.75rem;
      min-block-size: 2.75rem;
      padding-inline: 0.5rem;
      margin-inline-start: -0.5rem;
      font-size: 0.82rem;
      color: inherit;
      text-decoration: none;
      border-radius: 999px;
    }
    .back:hover,
    .back:focus-visible {
      background: var(--home-nav-current);
    }
    .back:focus-visible {
      outline: 2px solid currentcolor;
      outline-offset: -2px;
    }
    .icon {
      flex: none;
      inline-size: 1rem;
      block-size: 1rem;
      background: currentcolor;
      mask-repeat: no-repeat;
      mask-position: center;
      mask-size: contain;
    }
    .title {
      flex: 1;
      min-inline-size: 0;
      overflow: hidden;
      font-size: 0.82rem;
      font-weight: 500;
      line-height: 1.4;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    @media (height <= 420px) and (width >= 500px) {
      .mini-header {
        display: none;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .mini-header,
      .mini-header[data-visible] {
        transition: none;
      }
    }
    @media (forced-colors: active) {
      .mini-header {
        background: Canvas;
        border-block-end-color: CanvasText;
      }
      .icon {
        forced-color-adjust: none;
        background: CanvasText;
      }
      .mini-header::after {
        forced-color-adjust: none;
        background: CanvasText;
      }
    }
  }
</style>
