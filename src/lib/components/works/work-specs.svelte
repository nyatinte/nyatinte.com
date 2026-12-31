<script lang="ts">
  import type { Work } from "../../works/works";

  let { work }: { work: Work } = $props();
</script>

<dl class="specs">
  <div class="spec-row">
    <dt>制作年</dt>
    <dd>{work.year}</dd>
  </div>
  <div class="spec-row">
    <dt>分類</dt>
    <dd>
      <ul class="badges">
        {#each work.categories as category (category)}
          <li class="badge">{category}</li>
        {/each}
      </ul>
    </dd>
  </div>
  <div class="spec-row">
    <dt>技術</dt>
    <dd>
      <ul class="badges">
        {#each work.stack as item (item)}
          <li class="badge">{item}</li>
        {/each}
      </ul>
    </dd>
  </div>
  <div class="spec-row">
    <dt>状態</dt>
    <dd>{work.status}</dd>
  </div>
</dl>

<style>
  @layer components {
    .specs {
      margin: 2.5rem 0 0;
    }

    .spec-row {
      display: grid;
      grid-template-columns: 5.5rem 1fr;
      gap: 1rem;
      align-items: baseline;
      padding-block: 0.7rem;
      font-size: 0.82rem;
      line-height: 1.6;
      border-block-start: 1px solid var(--home-nav-border);
    }

    .spec-row:last-child {
      border-block-end: 1px solid var(--home-nav-border);
    }

    .spec-row dt {
      color: var(--works-muted);
      letter-spacing: 0.08em;
    }

    .spec-row dd {
      margin: 0;
    }

    .badges {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
      padding: 0;
      margin: 0;
      list-style: none;
    }

    .badge {
      padding: 0.2rem 0.65rem;
      font-size: 0.8rem;
      line-height: 1.5;
      background: var(--home-nav-background);
      border: 1px solid var(--home-nav-border);
      border-radius: 999px;
    }

    @media (width <= 700px) {
      .spec-row {
        grid-template-columns: 4.5rem 1fr;
      }
    }
  }
</style>
