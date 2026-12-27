<script lang="ts">
  import calendarIcon from "@tabler/icons/outline/calendar.svg?url";
  import { onMount } from "svelte";
  import { formatLogDate, formatRelativeDate } from "../log/format-date";

  let { date, transitionName }: { date: string; transitionName?: string } =
    $props();

  let now = $state<Date | null>(null);
  onMount(() => {
    now = new Date();
  });
  const relative = $derived(now ? formatRelativeDate(date, now) : "");
</script>

<time class="date" datetime={date} style:view-transition-name={transitionName}>
  <span
    aria-hidden="true"
    class="icon"
    style:--date-icon={`url("${calendarIcon}")`}
  ></span><span>{formatLogDate(date)}</span>{#if relative}<span
      aria-hidden="true"
      class="relative">{relative}</span
    ><span class="sr-only">（{relative}）</span>{/if}
</time>

<style>
  @layer components {
    .date {
      position: relative;
      display: inline-block;
      font-size: 0.9rem;
      letter-spacing: 0.01em;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .icon {
      display: inline-block;
      inline-size: 1em;
      block-size: 1em;
      margin-inline-end: 0.3em;
      vertical-align: -0.14em;
      background-color: color-mix(
        in oklch,
        var(--home-accent),
        var(--home-foreground) 35%
      );
      mask-image: var(--date-icon);
      mask-repeat: no-repeat;
      mask-position: center;
      mask-size: contain;
      transition: transform 0.25s ease;
    }

    .date:hover .icon {
      transform: translateY(-1px) scale(1.08);
    }

    .sr-only {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      white-space: nowrap;
      clip-path: inset(50%);
    }

    .relative {
      position: absolute;
      inset-inline-start: 50%;
      inset-block-end: calc(100% + 0.45rem);
      z-index: 1;
      display: inline-flex;
      gap: 0.35rem;
      align-items: center;
      padding: 0.24rem 0.58rem;
      font-size: 0.72rem;
      font-weight: 700;
      line-height: 1.4;
      letter-spacing: 0.05em;
      color: var(--home-background);
      white-space: nowrap;
      pointer-events: none;
      user-select: none;
      background: var(--home-foreground);
      border-radius: 0.34rem;
      opacity: 0;
      transform: translate(-50%, 5px);
      transition:
        opacity 0.22s ease,
        transform 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.2);
    }

    .relative::before {
      content: "";
      inline-size: 0.34rem;
      block-size: 0.34rem;
      background: var(--home-background);
      border-radius: 50%;
    }

    .relative::after {
      position: absolute;
      inset-inline-start: 50%;
      inset-block-end: -3px;
      inline-size: 0.42rem;
      block-size: 0.42rem;
      content: "";
      background: var(--home-foreground);
      border-radius: 1px;
      transform: translateX(-50%) rotate(45deg);
    }

    .date:hover .relative {
      opacity: 1;
      transform: translate(-50%, 0);
    }

    @media (prefers-reduced-motion: reduce) {
      .icon,
      .relative {
        transition: none;
      }
    }

    @media (forced-colors: active) {
      .icon {
        forced-color-adjust: none;
        background-color: CanvasText;
      }

      .relative {
        border: 1px solid CanvasText;
      }

      .relative::before,
      .relative::after {
        forced-color-adjust: none;
        background: CanvasText;
      }
    }
  }
</style>
