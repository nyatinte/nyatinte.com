<script lang="ts">
  import clipUrl from "../../../static/slides/pogostuck/clip01.mp4";
</script>

{#each ["first", "second"] as id (id)}
  <section class="slide" data-layout="pogo">
    <div class="pg"><video {id} loop muted src={clipUrl}></video></div>
  </section>
{/each}
