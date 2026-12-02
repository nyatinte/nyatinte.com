<script lang="ts">
  import gamepad from "@tabler/icons/outline/device-gamepad-2.svg?url";
  import type { Favorite } from "../favorites/favorites";

  let { image }: { image: Favorite["image"] } = $props();
</script>

<div class="frame">
  {#if image}
    <img
      alt={image.alt}
      height={image.height}
      src={image.src}
      width={image.width}
    />
  {:else}
    <span
      aria-hidden="true"
      class="placeholder"
      style:mask-image={`url("${gamepad}")`}
    ></span>
  {/if}
</div>

<style>
  .frame {
    display: grid;
    place-items: center;
    aspect-ratio: 616 / 353;
    overflow: hidden;
    background: var(--home-nav-background);
    border: 1px solid var(--home-nav-border);
    border-radius: 0.65rem;
  }

  img {
    display: block;
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
  }

  .placeholder {
    inline-size: 2.5rem;
    block-size: 2.5rem;
    background-color: var(--home-foreground);
    opacity: 0.55;
    mask-repeat: no-repeat;
    mask-position: center;
    mask-size: contain;
  }

  @media (forced-colors: active) {
    .placeholder {
      forced-color-adjust: none;
      background-color: CanvasText;
    }
  }
</style>
