"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

/**
 * Smooth page scrolling via Lenis (https://github.com/darkroomengineering/lenis).
 * - Touch devices keep native scrolling (smoothWheel only).
 * - Respects prefers-reduced-motion (Lenis default).
 * - Inner scroll areas scroll natively (allowNestedScroll).
 * - Anything marked `data-lenis-prevent` (e.g. the project window) is ignored.
 */
const LERP = 0.1; // 0–1, lower = smoother / longer glide

export function SmoothScroll() {
  useEffect(() => {
    const lenis = new Lenis({
      lerp: LERP,
      smoothWheel: true,
      autoRaf: true,
      anchors: true,
      allowNestedScroll: true,
      stopInertiaOnNavigate: true,
    });
    return () => lenis.destroy();
  }, []);

  return null;
}
