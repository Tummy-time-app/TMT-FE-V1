"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

/**
 * App-wide smooth scrolling (Lenis). It drives the native window scroll, so
 * sticky sections, scroll listeners and browser scroll restoration all keep
 * working. Mounted once in the root layout.
 *
 * - Honors prefers-reduced-motion (scroll tracks input 1:1).
 * - Inner scrollers (drawers, sheets, palette results) scroll natively.
 * - Pauses while a modal has locked the page (body overflow: hidden).
 * - Internal link clicks stop any glide, and Next's own scroll-to-top /
 *   back-button restoration still apply.
 */
export function SmoothScroll() {
  useEffect(() => {
    const lenis = new Lenis({
      lerp: 0.1,
      anchors: { offset: -96 },
      allowNestedScroll: true,
      stopInertiaOnNavigate: true,
      prevent: (node) => !!node.closest?.('[role="dialog"], [data-lenis-prevent]'),
      autoRaf: true,
    });

    // Modals and the command palette lock the page by setting body overflow.
    const sync = () => (document.body.style.overflow === "hidden" ? lenis.stop() : lenis.start());
    const mo = new MutationObserver(sync);
    mo.observe(document.body, { attributes: true, attributeFilter: ["style"] });

    return () => {
      mo.disconnect();
      lenis.destroy();
    };
  }, []);

  return null;
}
