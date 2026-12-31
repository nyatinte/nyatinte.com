<script lang="ts">
  import brandGithub from "@tabler/icons/outline/brand-github.svg?url";
  import brandNpm from "@tabler/icons/outline/brand-npm.svg?url";
  import brandX from "@tabler/icons/outline/brand-x.svg?url";
  import download from "@tabler/icons/outline/download.svg?url";
  import notebook from "@tabler/icons/outline/notebook.svg?url";
  import playerPlay from "@tabler/icons/outline/player-play.svg?url";
  import presentation from "@tabler/icons/outline/presentation.svg?url";
  import type { WorkLink, WorkLinkIcon } from "../../works/works";

  let { links }: { links: Array<WorkLink> } = $props();

  const icons: Record<WorkLinkIcon, string> = {
    download,
    github: brandGithub,
    log: notebook,
    npm: brandNpm,
    play: playerPlay,
    slide: presentation,
    x: brandX,
  };
</script>

{#if links.length > 0}
  <div class="actions">
    {#each links as link (link.href)}
      {@const external = link.href.startsWith("https://")}
      <a
        class="action"
        data-sveltekit-reload={link.reload ? true : undefined}
        href={link.href}
        rel={external ? "noopener noreferrer" : undefined}
        style:--action-icon={`url("${icons[link.icon]}")`}
        target={external ? "_blank" : undefined}
      >
        <span aria-hidden="true" class="icon"></span>
        {link.label}
      </a>
    {/each}
  </div>
{/if}

<style>
  @layer components {
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.625rem;
      margin-block-start: 2.25rem;
    }

    .action {
      display: inline-flex;
      gap: 0.45rem;
      align-items: center;
      min-block-size: 2.75rem;
      padding-inline: 1.1rem;
      font-size: 0.85rem;
      font-weight: 500;
      color: var(--home-foreground);
      text-decoration: none;
      border: 1px solid var(--home-nav-border);
      border-radius: 999px;
    }

    .action:hover {
      background: var(--home-nav-current);
      border-color: var(--home-foreground);
    }

    .action:focus-visible {
      outline: 2px solid currentcolor;
      outline-offset: 4px;
    }

    .icon {
      inline-size: 1rem;
      block-size: 1rem;
      background-color: currentcolor;
      mask-image: var(--action-icon);
      mask-repeat: no-repeat;
      mask-position: center;
      mask-size: contain;
    }

    @media (forced-colors: active) {
      .icon {
        forced-color-adjust: none;
        background-color: CanvasText;
      }
    }
  }
</style>
