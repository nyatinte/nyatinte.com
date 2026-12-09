import { createSignal, For, onSettled, Show } from "solid-js";
import type { TocHeading } from "../log/toc";
import "./article-toc.css";

const triggers = ["scroll", "pointerdown", "focusin", "keydown"] as const;

export function ArticleToc(props: { headings: Array<TocHeading> }) {
  const [active, setActive] = createSignal("");
  const [visible, setVisible] = createSignal(false);
  const [dragging, setDragging] = createSignal(false);
  const [labelIndex, setLabelIndex] = createSignal(-1);
  const [labelY, setLabelY] = createSignal(0);
  const [scrubber, setScrubber] = createSignal<HTMLDivElement>();
  let pulse: (() => void) | undefined;
  let stopObserving: (() => void) | undefined;
  let disposed = false;

  function loadTocClient() {
    if (disposed) {
      return;
    }
    void import("../log/toc-client").then((client) => {
      if (disposed) {
        return;
      }
      pulse = client.pulseHaptic;
      stopObserving = client.observeToc({
        headings: props.headings,
        isDragging: dragging,
        onActive: setActive,
        onVisible: setVisible,
      });
    });
  }

  function jump(index: number) {
    const heading = props.headings[index];
    if (!heading) {
      return;
    }
    document.getElementById(heading.id)?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
    // oxlint-disable-next-line react/immutability -- location.hash is the browser API the article TOC links to.
    location.hash = heading.id;
  }

  function setIndex(index: number) {
    const heading = props.headings[index];
    if (!heading) {
      return;
    }
    if (active() !== heading.id) {
      pulse?.();
    }
    setActive(heading.id);
    setLabelIndex(index);
  }

  function selectAt(event: PointerEvent) {
    const rect = scrubber()?.getBoundingClientRect();
    if (!rect) {
      return;
    }
    setLabelY(event.clientY - rect.top);
    setIndex(
      Math.min(
        props.headings.length - 1,
        Math.floor(
          Math.max(0, (event.clientY - rect.top) / rect.height) *
            props.headings.length,
        ),
      ),
    );
  }

  onSettled(() => {
    const start = () => {
      for (const trigger of triggers) {
        window.removeEventListener(trigger, start);
      }
      loadTocClient();
    };
    for (const trigger of triggers) {
      window.addEventListener(trigger, start, { passive: true });
    }
    return () => {
      disposed = true;
      for (const trigger of triggers) {
        window.removeEventListener(trigger, start);
      }
      stopObserving?.();
    };
  });

  return (
    <>
      <input
        {...{ switch: true }}
        aria-hidden="true"
        class="haptic-switch"
        id="toc-haptic-switch"
        tabindex="-1"
        type="checkbox"
      />
      <nav aria-label="目次" class="toc">
        <h2>目次</h2>
        <For each={props.headings}>
          {(heading) => (
            <a
              aria-current={active() === heading.id ? "location" : undefined}
              class={{ nested: heading.depth === 3 }}
              href={`#${heading.id}`}
            >
              {heading.title}
            </a>
          )}
        </For>
      </nav>
      <div
        aria-hidden="true"
        class={{ scrubber: true, visible: visible() }}
        onPointerCancel={() => {
          setDragging(false);
        }}
        onPointerDown={(event) => {
          setDragging(true);
          event.currentTarget.setPointerCapture(event.pointerId);
          selectAt(event);
        }}
        onPointerMove={(event) => {
          if (dragging()) {
            selectAt(event);
          }
        }}
        onPointerUp={() => {
          if (dragging()) {
            jump(labelIndex());
          }
          setDragging(false);
        }}
        ref={setScrubber}
      >
        <For each={props.headings}>
          {(heading) => (
            <div
              class={{
                active: active() === heading.id,
                short: heading.depth === 3,
              }}
            />
          )}
        </For>
        <Show when={dragging() && props.headings[labelIndex()]}>
          {(heading) => (
            <span class="label" style={{ top: `${labelY()}px` }}>
              {heading().title}
            </span>
          )}
        </Show>
      </div>
    </>
  );
}
