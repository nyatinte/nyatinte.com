<script lang="ts">
  import type { AdjacentWorks } from "../../works/works";

  let { adjacent }: { adjacent: AdjacentWorks } = $props();
</script>

<nav aria-label="展示の前後" class="pager">
  {#if adjacent.previous}
    <a class="pager-link" href={`/works/${adjacent.previous.slug}`}>
      <span class="hint">← 前の展示</span>
      <span class="name">{adjacent.previous.title}</span>
    </a>
  {/if}
  {#if adjacent.next}
    <a class="pager-link pager-next" href={`/works/${adjacent.next.slug}`}>
      <span class="hint">次の展示 →</span>
      <span class="name">{adjacent.next.title}</span>
    </a>
  {/if}
</nav>

<style>
  @layer components {
    .pager {
      display: flex;
      gap: 1rem;
      align-items: flex-start;
      justify-content: space-between;
      margin-block-start: 3.5rem;
      padding-block-start: 1.25rem;
      border-block-start: 1px solid var(--home-nav-border);
    }

    .pager-link {
      display: inline-flex;
      flex-direction: column;
      gap: 0.3rem;
      min-block-size: 2.75rem;
      color: inherit;
      text-decoration: none;
    }

    .pager-link:focus-visible {
      outline: 2px solid currentcolor;
      outline-offset: 4px;
    }

    .pager-next {
      align-items: flex-end;
      margin-inline-start: auto;
      text-align: end;
    }

    .hint {
      font-size: 0.7rem;
      letter-spacing: 0.14em;
      color: var(--works-muted);
    }

    .name {
      font-size: 0.9rem;
      font-weight: 600;
    }

    .pager-link:hover .name {
      color: var(--home-accent);
    }
  }
</style>
