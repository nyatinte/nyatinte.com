<script lang="ts">
  import arrowUpRight from "@tabler/icons/outline/arrow-up-right.svg?url";
  import brandGithub from "@tabler/icons/outline/brand-github.svg?url";
  import star from "@tabler/icons/outline/star.svg?url";
  import type { WorkRepo } from "../../works/works";

  let { repo }: { repo: WorkRepo } = $props();
</script>

<a
  class="repo"
  href={repo.url}
  rel="noopener noreferrer"
  style:--arrow-icon={`url("${arrowUpRight}")`}
  style:--github-icon={`url("${brandGithub}")`}
  style:--star-icon={`url("${star}")`}
  target="_blank"
>
  <span class="head">
    <span aria-hidden="true" class="icon github"></span>
    <span class="name">{repo.owner} / {repo.name}</span>
    <span aria-hidden="true" class="icon arrow"></span>
  </span>
  <span class="description">{repo.description}</span>
  <span class="facts">
    <span class="fact">{repo.language}</span>
    <span class="fact">{repo.license}</span>
    {#if repo.stars !== undefined}
      <span class="fact">
        <span aria-hidden="true" class="icon star"></span>
        <span class="sr-only">スター</span>
        {repo.stars}
      </span>
    {/if}
  </span>
</a>

<style>
  @layer components {
    .repo {
      display: block;
      padding: 1.1rem 1.25rem;
      margin-block-start: 1.25rem;
      color: inherit;
      text-decoration: none;
      background: var(--works-mat);
      border: 1px solid var(--home-nav-border);
      border-radius: 2px;
    }

    .repo:hover {
      border-color: var(--home-foreground);
    }

    .repo:focus-visible {
      outline: 2px solid currentcolor;
      outline-offset: 4px;
    }

    .head {
      display: flex;
      gap: 0.5rem;
      align-items: center;
      font-size: 0.86rem;
      font-weight: 600;
    }

    .name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .description {
      display: block;
      margin-block-start: 0.5rem;
      font-size: 0.82rem;
      line-height: 1.65;
      color: var(--works-muted);
    }

    .facts {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem 0.9rem;
      align-items: center;
      margin-block-start: 0.75rem;
      font-size: 0.75rem;
      color: var(--works-muted);
    }

    .fact {
      display: inline-flex;
      gap: 0.3rem;
      align-items: center;
    }

    .icon {
      display: inline-block;
      flex-shrink: 0;
      inline-size: 1rem;
      block-size: 1rem;
      background-color: currentcolor;
      mask-position: center;
      mask-repeat: no-repeat;
      mask-size: contain;
    }

    .github {
      mask-image: var(--github-icon);
    }

    .arrow {
      margin-inline-start: auto;
      color: var(--works-muted);
      mask-image: var(--arrow-icon);
    }

    .star {
      inline-size: 0.8rem;
      block-size: 0.8rem;
      mask-image: var(--star-icon);
    }

    .sr-only {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      white-space: nowrap;
      clip-path: inset(50%);
    }

    @media (forced-colors: active) {
      .icon {
        forced-color-adjust: none;
        background-color: CanvasText;
      }
    }
  }
</style>
