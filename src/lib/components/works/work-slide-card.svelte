<script lang="ts">
  import presentation from "@tabler/icons/outline/presentation.svg?url";
  import type { WorkSlide } from "../../works/works";

  let { slide }: { slide: WorkSlide } = $props();
</script>

<a
  class="slide"
  href={slide.href}
  style:--presentation-icon={`url("${presentation}")`}
>
  <span class="thumb">
    <img
      alt={slide.image.alt}
      height={slide.image.height}
      loading="lazy"
      src={slide.image.src}
      width={slide.image.width}
    />
  </span>
  <span class="text">
    <span class="eyebrow">
      <span aria-hidden="true" class="icon"></span>
      スライド
    </span>
    <span class="title">{slide.title}</span>
    <span class="description">{slide.description}</span>
  </span>
</a>

<style>
  @layer components {
    .slide {
      display: flex;
      gap: 1rem;
      align-items: center;
      padding: 0.85rem;
      margin-block-start: 2rem;
      color: inherit;
      text-decoration: none;
      background: var(--works-mat);
      border: 1px solid var(--home-nav-border);
      border-radius: 2px;
    }

    .slide:hover {
      border-color: var(--home-foreground);
    }

    .slide:focus-visible {
      outline: 2px solid currentcolor;
      outline-offset: 4px;
    }

    .thumb {
      flex: 0 0 7.5rem;
      overflow: clip;
      background: var(--works-mat);
      border: 1px solid var(--home-nav-border);
      border-radius: 2px;
      aspect-ratio: 1200 / 630;
    }

    .thumb img {
      display: block;
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
    }

    .text {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
      min-inline-size: 0;
    }

    .eyebrow {
      display: inline-flex;
      gap: 0.35rem;
      align-items: center;
      font-size: 0.7rem;
      letter-spacing: 0.12em;
      color: var(--works-muted);
    }

    .icon {
      inline-size: 0.9rem;
      block-size: 0.9rem;
      background-color: currentcolor;
      mask-image: var(--presentation-icon);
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

    .title {
      font-size: 0.95rem;
      font-weight: 600;
      line-height: 1.4;
    }

    .description {
      font-size: 0.8rem;
      line-height: 1.6;
      color: var(--works-muted);
    }
  }
</style>
