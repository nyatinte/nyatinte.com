<script lang="ts">
  import clipboardIcon from "@tabler/icons/outline/clipboard.svg?url";
  import downloadIcon from "@tabler/icons/outline/download.svg?url";
  import photoIcon from "@tabler/icons/outline/photo.svg?url";
  import CopyButton from "./copy-button.svelte";

  let {
    name,
    png,
    webp,
    jpeg,
  }: { name: string; png: string; webp: string; jpeg: string } = $props();

  const menuId = $props.id();
</script>

<button
  class="share-action"
  popovertarget={menuId}
  style:anchor-name={`--${menuId}`}
  type="button"
>
  <span
    aria-hidden="true"
    class="share-action-icon"
    style:mask-image={`url("${photoIcon}")`}
  ></span>
  <span>画像としてコピー</span>
</button>
<div
  class="menu"
  id={menuId}
  popover="auto"
  style:position-anchor={`--${menuId}`}
>
  <CopyButton icon={clipboardIcon} image={png} label="PNG をコピー" />
  <a class="share-action" download={`${name}.webp`} href={webp}>
    <span
      aria-hidden="true"
      class="share-action-icon"
      style:mask-image={`url("${downloadIcon}")`}
    ></span>
    <span>WebP を保存</span>
  </a>
  <a class="share-action" download={`${name}.jpg`} href={jpeg}>
    <span
      aria-hidden="true"
      class="share-action-icon"
      style:mask-image={`url("${downloadIcon}")`}
    ></span>
    <span>JPEG を保存</span>
  </a>
</div>

<style>
  .menu {
    position: fixed;
    inset: auto;
    top: anchor(bottom);
    justify-self: anchor-center;
    min-inline-size: anchor-size(width);
    padding: 0.25rem;
    margin: 0;
    margin-block-start: 0.4rem;
    color: var(--home-foreground);
    background-color: var(--home-background);
    background-image: linear-gradient(
      var(--home-nav-background),
      var(--home-nav-background)
    );
    border: 1px solid var(--home-nav-border);
    border-radius: 0.35rem;
    position-try-fallbacks: flip-block;
  }

  .menu:popover-open {
    display: grid;
  }

  .menu[popover] :global(.share-action) {
    inline-size: 100%;
    color: inherit;
    text-align: start;
    text-decoration: none;
    background: transparent;
    border: 0;
  }

  .menu[popover] :global(.share-action:hover) {
    background: var(--home-nav-current);
  }
</style>
