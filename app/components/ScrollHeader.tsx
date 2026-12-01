"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * iOS-style nav bar: transparent at the top of the page, glass material
 * fades in once content scrolls underneath it.
 */
export default function ScrollHeader({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      el.dataset.scrolled = window.scrollY > 4 ? "true" : "false";
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <header ref={ref} data-scrolled="false" className="nav-bar sticky top-0 z-20 pt-[env(safe-area-inset-top)]">
      {children}
    </header>
  );
}
