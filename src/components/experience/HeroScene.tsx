"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "@/lib/theme";
import type { HeroEye } from "./heroEye";

/** Set once the device proved too slow; forgotten when the page is opened anew. */
let provedSlow = false;

/** With data saving on, the still picture is all there is. */
function savesData() {
  return Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
}

/**
 * Backdrop of the hero. A still picture of the silver eye is part of the page from the first
 * paint; once everything else has loaded, the moving one takes its place in the same spot.
 */
export default function HeroScene() {
  const stage = useRef<HTMLDivElement>(null);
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
    if (savesData() || provedSlow) return;
    const abort = new AbortController();
    let visible = true;
    let timer = 0;
    let restarts = 0;
    const observer = new IntersectionObserver((entries) => {
      // Quick scrolling can deliver several changes at once; only the latest is true now.
      visible = entries[entries.length - 1].isIntersecting;
      scene.current?.setActive(visible);
    });

    const start = async () => {
      const { startHeroEye } = await import("./heroEye");
      if (abort.signal.aborted || !stage.current || !spot.current) return;
      // A fresh canvas each time: one that lost its graphics context can't be used again.
      const canvas = document.createElement("canvas");
      canvas.className = "absolute inset-0 h-full w-full";
      stage.current.append(canvas);
      const drop = () => {
        scene.current?.destroy();
        scene.current = null;
        canvas.remove();
      };
      abort.signal.addEventListener("abort", drop);
      const eye = await startHeroEye(canvas, spot.current, {
        theme: themeNow.current,
        signal: abort.signal,
        calm: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        onFirstFrame: () => setLive(true),
        onStop: (reason) => {
          setLive(false);
          drop();
          if (reason === "slow") provedSlow = true;
          // The graphics card was reset (sleep, driver update): start over.
          else if (restarts++ < 5) begin(1000);
        },
      }).catch(() => null);
      if (abort.signal.aborted) return eye?.destroy();
      if (!eye) return canvas.remove();
      scene.current = eye;
      eye.setTheme(themeNow.current);
      eye.setActive(visible);
    };
    const begin = (delay: number) => {
      timer = window.setTimeout(() => void start().catch(() => {}), delay);
    };

    // Text, photos and buttons come first.
    const later = () => begin(200);
    if (stage.current) observer.observe(stage.current);
    if (document.readyState === "complete") later();
    else window.addEventListener("load", later, { once: true });

    return () => {
      abort.abort();
      window.removeEventListener("load", later);
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={stage} className="hero-stage absolute inset-0" aria-hidden>
      <div className="hero-halo" />
      <div ref={spot} className="hero-spot">
        {/* Both themes' pictures are in the page; CSS shows one and the browser loads only that one. */}
        <div className={`hero-still h-full w-full transition-opacity duration-300 ${live ? "opacity-0" : ""}`} />
      </div>
    </div>
  );
}
