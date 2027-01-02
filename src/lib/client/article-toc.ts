import { scrollToTop, shouldShowBackToTop } from "../back-to-top";
import { smoothAnchorScroll } from "../log/smooth-anchor-scroll";
import { pulseHaptic } from "../log/toc-haptics";
import { getTocScrollIndicator } from "../log/toc-scroll-indicator";
import { getActiveHeadingId } from "../log/toc-visibility";
import { onPageLoad } from "./page-lifecycle";

function headingId(link: HTMLAnchorElement) {
  return link.hash.slice(1);
}

function prefersReducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function bindArticleToc() {
  const toc = document.querySelector<HTMLElement>(".toc");
  const sheet = document.querySelector<HTMLDialogElement>(".mobile-toc-sheet");
  if (!toc || !sheet) {
    return;
  }
  const desktopLinks = [
    ...toc.querySelectorAll<HTMLAnchorElement>("a[href^='#']"),
  ];
  const headingIds = desktopLinks.map(headingId);
  const list = sheet.querySelector<HTMLElement>(".mobile-toc-list");
  const mobileLinks = [
    ...(list?.querySelectorAll<HTMLAnchorElement>("a[href^='#']") ?? []),
  ];
  const pill = document.querySelector<HTMLElement>(".mobile-toc-pill");
  const tocButton = document.querySelector<HTMLButtonElement>(
    ".mobile-toc-pill-toc",
  );
  const topButton = document.querySelector<HTMLButtonElement>(
    ".mobile-toc-pill-top",
  );
  const divider = document.querySelector<HTMLElement>(
    ".mobile-toc-pill-divider",
  );
  const closeButton =
    sheet.querySelector<HTMLButtonElement>(".mobile-toc-close");
  const track = sheet.querySelector<HTMLElement>(".mobile-toc-scroll-track");
  const thumb = sheet.querySelector<HTMLElement>(".mobile-toc-scroll-thumb");

  let active = "";
  let frame = 0;
  let open = false;

  function applyActive() {
    for (const link of desktopLinks) {
      if (headingId(link) === active) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    }
    for (const link of mobileLinks) {
      const current = headingId(link) === active;
      link.classList.toggle("active", current);
      if (current) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    }
  }

  function updateActive() {
    if (frame) {
      return;
    }
    frame = requestAnimationFrame(() => {
      frame = 0;
      const positions = headingIds.flatMap((id) => {
        const element = document.getElementById(id);
        return element
          ? [{ id, top: element.getBoundingClientRect().top }]
          : [];
      });
      active = getActiveHeadingId({
        headingPositions: positions,
        viewportHeight: window.innerHeight,
      });
      applyActive();
    });
  }

  function updateScrollIndicator() {
    if (!list) {
      return;
    }
    const indicator = getTocScrollIndicator({
      clientHeight: list.clientHeight,
      scrollHeight: list.scrollHeight,
      scrollTop: list.scrollTop,
    });
    if (track && thumb) {
      track.hidden = !indicator.overflow;
      thumb.style.height = `${indicator.heightRatio * 100}%`;
      thumb.style.top = `${indicator.topRatio * 100}%`;
    }
    list.classList.toggle("can-scroll-down", indicator.canScrollDown);
  }

  function scrollActiveIntoView() {
    const link = list?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!list || !link) {
      return;
    }
    list.scrollTo({
      behavior: "instant",
      top: link.offsetTop - list.clientHeight / 2 + link.offsetHeight / 2,
    });
    updateScrollIndicator();
  }

  function openSheet() {
    pulseHaptic();
    open = true;
    tocButton?.setAttribute("aria-expanded", "true");
    sheet?.showModal();
    updateScrollIndicator();
    scrollActiveIntoView();
    closeButton?.focus({ preventScroll: true });
  }

  function closeSheet(returnFocus = true) {
    if (!open) {
      return;
    }
    open = false;
    tocButton?.setAttribute("aria-expanded", "false");
    sheet?.close();
    if (returnFocus) {
      tocButton?.focus({ preventScroll: true });
    }
  }

  function updatePill() {
    const showTop = shouldShowBackToTop(window.scrollY);
    if (topButton) {
      topButton.hidden = !showTop;
    }
    if (divider) {
      divider.hidden = !showTop;
    }
    pill?.classList.toggle("solo", !showTop);
  }

  function trapFocus(event: KeyboardEvent) {
    if (event.key !== "Tab" || !sheet) {
      return;
    }
    const focusable = [
      ...sheet.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"),
    ];
    const first = focusable[0];
    const last = focusable.at(-1);
    if (!first || !last) {
      return;
    }
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const controller = new AbortController();
  const { signal } = controller;

  tocButton?.addEventListener("click", openSheet, { signal });
  closeButton?.addEventListener("click", () => closeSheet(), { signal });
  topButton?.addEventListener(
    "click",
    () => {
      scrollToTop(prefersReducedMotion());
    },
    { signal },
  );
  sheet.addEventListener(
    "click",
    (event) => {
      if (event.target === sheet) {
        closeSheet();
      }
    },
    { signal },
  );
  sheet.addEventListener(
    "cancel",
    (event) => {
      event.preventDefault();
      closeSheet();
    },
    { signal },
  );
  sheet.addEventListener("keydown", trapFocus, { signal });
  list?.addEventListener("scroll", updateScrollIndicator, {
    passive: true,
    signal,
  });
  for (const link of desktopLinks) {
    link.addEventListener("click", smoothAnchorScroll, { signal });
  }
  for (const link of mobileLinks) {
    link.addEventListener(
      "click",
      () => {
        smoothAnchorScroll();
        closeSheet();
      },
      { signal },
    );
  }

  const mobileQuery = matchMedia("(width < 1150px)");
  mobileQuery.addEventListener(
    "change",
    () => {
      if (!mobileQuery.matches) {
        closeSheet();
      }
    },
    { signal },
  );

  window.addEventListener("scroll", updateActive, { passive: true, signal });
  window.addEventListener("scroll", updatePill, { passive: true, signal });
  window.addEventListener("resize", updateActive, { signal });

  updateActive();
  updatePill();

  return () => {
    controller.abort();
    if (frame !== 0) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    closeSheet(false);
  };
}

export function startArticleToc() {
  onPageLoad(bindArticleToc);
}
