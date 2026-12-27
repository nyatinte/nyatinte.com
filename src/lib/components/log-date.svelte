<script lang="ts">
  import calendarIcon from "@tabler/icons/outline/calendar.svg?url";
  import { onMount } from "svelte";
  import { formatLogDate, formatRelativeDate } from "../log/format-date";

  let {
    date,
    transitionName,
    showRelative = false,
  }: {
    date: string;
    transitionName?: string;
    showRelative?: boolean;
  } = $props();

  let now = $state<Date | null>(null);
  onMount(() => {
    now = new Date();
  });
  const relative = $derived(
    showRelative && now ? formatRelativeDate(date, now) : "",
  );
</script>

<time class="date" datetime={date} style:view-transition-name={transitionName}>
  <span
    aria-hidden="true"
    class="icon"
    style:--date-icon={`url("${calendarIcon}")`}
  ></span><span>{formatLogDate(date)}</span>{#if relative}<span class="relative"
      >（{relative}）</span
    >{/if}
</time>

<style>
  @layer components {
    .date {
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

    .relative {
      font-size: 0.82em;
      color: color-mix(
        in oklch,
        var(--home-foreground) 78%,
        var(--home-background)
      );
    }

    @media (prefers-reduced-motion: reduce) {
      .icon {
        transition: none;
      }
    }

    @media (forced-colors: active) {
      .icon {
        forced-color-adjust: none;
        background-color: CanvasText;
      }
    }
  }
</style>
