"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "@/lib/theme";
import type { HeroEye } from "./heroEye";

/** Set for this visit once the device proved too slow, so the next page view does not try again. */
const SLOW_KEY = "anubis-still-hero";

function knownSlow() {
  try {
    return sessionStorage.getItem(SLOW_KEY) !== null;
  } catch {
    return false;
  }
}

/** With data saving on, the still picture is all there is. */
function savesData() {
  return Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
}

/**
 * Backdrop of the hero. A still picture of the silver eye is part of the page from the first
 * paint; once everything else has loaded, the moving one takes its place in the same spot.
 */
export default function HeroScene() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const spot = useRef<HTMLDivElement>(null);
  const scene = useRef<HeroEye | null>(null);
  const [live, setLive] = useState(false);
  const theme = useTheme();
  const themeNow = useRef(theme);

  useEffect(() => {
    themeNow.current = theme;
    scene.current?.setTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (savesData() || knownSlow()) return;
    const abort = new AbortController();
    let visible = true;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      scene.current?.setActive(visible);
    });
    const start = async () => {
      if (!canvas.current || !spot.current) return;
      observer.observe(canvas.current);
      const { startHeroEye } = await import("./heroEye");
      if (abort.signal.aborted) return;
      const eye = await startHeroEye(canvas.current, spot.current, {
        theme: themeNow.current,
        signal: abort.signal,
        calm: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        onFirstFrame: () => setLive(true),
        onGiveUp: (tooSlow) => {
          setLive(false);
          try {
            if (tooSlow) sessionStorage.setItem(SLOW_KEY, "1");
          } catch {
            // Blocked storage: the next visit to this page simply measures again.
          }
        },
      });
      if (abort.signal.aborted) return eye?.destroy();
      scene.current = eye;
      eye?.setTheme(themeNow.current);
      eye?.setActive(visible);
    };

    // Text, photos and buttons come first.
    let timer = 0;
    const later = () => {
      timer = window.setTimeout(() => void start().catch(() => {}), 200);
    };
    if (document.readyState === "complete") later();
    else window.addEventListener("load", later, { once: true });

    return () => {
      abort.abort();
      window.removeEventListener("load", later);
      window.clearTimeout(timer);
      observer.disconnect();
      scene.current?.destroy();
      scene.current = null;
    };
  }, []);

  return (
    <div className="hero-stage absolute inset-0" aria-hidden>
      <div className="hero-halo" />
      <div ref={spot} className="hero-spot">
        {/* Both themes' pictures are in the page; CSS shows one and the browser loads only that one. */}
        <div className={`hero-still h-full w-full transition-opacity duration-300 ${live ? "opacity-0" : ""}`} />
      </div>
      <canvas ref={canvas} className={`absolute inset-0 h-full w-full ${live ? "" : "invisible"}`} />
    </div>
  );
}
