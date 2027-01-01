<script lang="ts">
  import check from "@tabler/icons/outline/check.svg?url";
  import { tick } from "svelte";
  import { copyFeedback, copyPng, copyText } from "../clipboard";

  let {
    icon,
    label,
    oncopied,
    ...source
  }: {
    icon: string;
    label: string;
    oncopied?: () => void;
  } & (
    | { image: string }
    | { text: string | (() => Promise<string | undefined>) }
  ) = $props();

  const resetDelay = 2000;
  let result = $state<{ key: string; message: string } | null>(null);
  const key = $derived.by(() => {
    if ("image" in source) {
      return source.image;
    }
    return typeof source.text === "string" ? source.text : "";
  });
  const message = $derived(result?.key === key ? result.message : "");
  const currentIcon = $derived(message === copyFeedback.success ? check : icon);
  const currentLabel = $derived(message || label);
  const labels = $derived([
    { key: "idle", text: label },
    { key: "success", text: copyFeedback.success },
    { key: "failure", text: copyFeedback.failure },
  ]);

  $effect(() => {
    if (result && result.key !== key) {
      result = null;
      return;
    }
    if (!message) {
      return;
    }
    const timer = setTimeout(() => {
      result = null;
    }, resetDelay);
    return () => {
      clearTimeout(timer);
    };
  });

  function write() {
    if ("image" in source) {
      return copyPng(source.image);
    }
    const { text } = source;
    return copyText(typeof text === "function" ? text() : text);
  }

  async function copy() {
    const requestedKey = key;
    const next = await write();
    if (key !== requestedKey) {
      return;
    }
    result = null;
    await tick();
    result = { key: requestedKey, message: next };
    if (next === copyFeedback.success) {
      oncopied?.();
    }
  }
</script>

<button class="share-action" onclick={copy} type="button">
  <span
    aria-hidden="true"
    class="share-action-icon"
    style:mask-image={`url("${currentIcon}")`}
  ></span>
  <span class="share-action-labels">
    {#each labels as candidate (candidate.key)}
      <span
        aria-hidden={candidate.text === currentLabel ? undefined : "true"}
        class="share-action-label"
        class:is-current={candidate.text === currentLabel}
        >{candidate.text}</span
      >
    {/each}
  </span>
</button>
<p aria-live="polite" class="share-action-status">{message}</p>

<style>
  .share-action-labels {
    display: grid;
  }

  .share-action-label {
    grid-area: 1 / 1;
    visibility: hidden;
  }

  .share-action-label.is-current {
    visibility: visible;
  }
</style>
