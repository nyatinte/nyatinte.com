<script lang="ts">
  import clipUrl from "../../../static/slides/pogostuck/clip01.mp4";

  const slides = [
    { id: "first", deferred: false },
    { id: "second", deferred: true },
    { id: "third", deferred: true },
    { id: "fourth", deferred: true },
  ];
</script>

{#each slides as slide (slide.id)}
  <section class="slide" data-layout="pogo">
    <div class="pg">
      {#if slide.deferred}
        <video data-src={clipUrl} id={slide.id} loop muted preload="none"
        ></video>
      {:else}
        <video id={slide.id} loop muted src={clipUrl}></video>
      {/if}
    </div>
  </section>
{/each}
