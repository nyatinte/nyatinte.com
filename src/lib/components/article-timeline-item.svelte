<script lang="ts">
  import type { Snippet } from "svelte";

  let { children }: { children: Snippet } = $props();

  function splitDate(node: HTMLLIElement) {
    const heading = node.querySelector<HTMLHeadingElement>(
      ":scope > .timeline-content > h3:first-child",
    );
    if (!heading) {
      return;
    }
    const textNode = Array.from(heading.childNodes).find(
      (child) =>
        child.nodeType === Node.TEXT_NODE &&
        (child.textContent ?? "").includes("　"),
    );
    if (!textNode) {
      return;
    }
    const text = textNode.textContent ?? "";
    const separator = text.indexOf("　");
    const dateText = text.slice(0, separator);
    textNode.textContent = text.slice(separator + 1);
    const [datePart, ...timeParts] = dateText.split(" ");
    const dashIndex = datePart.indexOf("-");
    const date = document.createElement("span");
    date.className = "timeline-date";
    const year = document.createElement("span");
    year.className = "timeline-date-year";
    year.textContent = datePart.slice(0, dashIndex);
    const day = document.createElement("span");
    day.className = "timeline-date-day";
    day.textContent = datePart.slice(dashIndex + 1);
    (date as ParentNode).append(year, " ", day);
    const timeText = timeParts.join(" ");
    if (timeText) {
      const time = document.createElement("span");
      time.className = "timeline-date-time";
      time.textContent = timeText;
      (date as ParentNode).append(" ", time);
    }
    (node as ParentNode).prepend(date);
    node.dataset.timelineDate = "";
  }
</script>

<li class="timeline-item" use:splitDate>
  <div class="timeline-content">
    {@render children()}
  </div>
</li>

<style>
  .timeline-item {
    position: relative;
    min-inline-size: 0;
    padding-block-end: 2rem;
  }
  .timeline-item:last-child {
    padding-block-end: 0;
  }
  .timeline-content {
    min-inline-size: 0;
    max-inline-size: 100%;
    overflow-wrap: break-word;
  }
  .timeline-content > :global(h3:first-child) {
    margin-block-start: 0;
  }
  .timeline-content > :global(:last-child) {
    margin-block-end: 0;
  }
  .timeline-content :global(ul) {
    padding-inline-start: 1.25rem;
  }
  .timeline-content :global(.x-post) {
    max-inline-size: 100%;
  }
  .timeline-item :global(.timeline-date) {
    display: flex;
    flex-wrap: wrap;
    gap: 0.2rem 0.4rem;
    align-items: baseline;
    min-inline-size: 0;
    margin-block-end: 0.35rem;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .timeline-item :global(.timeline-date-year),
  .timeline-item :global(.timeline-date-time) {
    font-size: 0.7rem;
    opacity: 0.72;
  }
  .timeline-item :global(.timeline-date-day) {
    font-size: 0.98rem;
    font-weight: 600;
    letter-spacing: -0.02em;
  }
  .timeline-item :global(.timeline-date-time) {
    word-break: keep-all;
  }
  @media (width >= 641px) {
    :global(.timeline-item[data-timeline-date]) {
      display: grid;
      grid-template-columns: 8rem minmax(0, 1fr);
      padding-block-end: 0;
    }
    :global(.timeline-item[data-timeline-date])::before {
      position: absolute;
      inset-block: 0;
      inset-inline-start: 8rem;
      inline-size: 1px;
      content: "";
      background: var(--home-nav-border);
    }
    :global(.timeline-item[data-timeline-date]) > :global(.timeline-date) {
      position: sticky;
      inset-block-start: 1.5rem;
      align-self: start;
      flex-direction: column;
      gap: 0.12rem;
      align-items: flex-end;
      margin-block-end: 0;
      padding-inline-end: 0.75rem;
      text-align: end;
      white-space: normal;
    }
    :global(.timeline-item[data-timeline-date] > .timeline-content) {
      padding-block-end: 2.25rem;
      padding-inline-start: 1.25rem;
    }
    :global(.timeline-item[data-timeline-date]:last-child > .timeline-content) {
      padding-block-end: 0;
    }
  }
</style>
