import type { TocHeading } from "./toc";
import { pulseHaptic } from "./toc-haptics";
import { getTocVisibility } from "./toc-visibility";

export { pulseHaptic };

interface TocClientInput {
  headings: Array<TocHeading>;
  isDragging: () => boolean;
  onActive: (id: string) => void;
  onVisible: (visible: boolean) => void;
}

export function observeToc({
  headings,
  isDragging,
  onActive,
  onVisible,
}: TocClientInput) {
  let frame = 0;
  const update = () => {
    if (frame) {
      return;
    }
    frame = requestAnimationFrame(() => {
      frame = 0;
      const positions = headings.flatMap((heading) => {
        const element = document.getElementById(heading.id);
        return element
          ? [{ id: heading.id, top: element.getBoundingClientRect().top }]
          : [];
      });
      const next = getTocVisibility({
        headingPositions: positions,
        viewportHeight: window.innerHeight,
      });
      onVisible(next.visible);
      if (!isDragging()) {
        onActive(next.activeId);
      }
    });
  };
  update();
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  return () => {
    window.removeEventListener("scroll", update);
    window.removeEventListener("resize", update);
    cancelAnimationFrame(frame);
  };
}
