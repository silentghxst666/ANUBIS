"use client";

import { useEffect, useRef } from "react";

/**
 * Paragraph whose words light up one by one as it scrolls through the viewport.
 * The full text is always in the DOM (readable by screen readers and search engines);
 * only the colour of a word changes, and only when its turn comes, so scrolling stays light.
 */
export default function ScrollWords({ text, className = "" }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const words = text.split(" ");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let lit = 0;
    const light = (count: number) => {
      for (let i = Math.min(lit, count); i < Math.max(lit, count); i++) el.children[i]?.classList.toggle("text-fg/25", i >= count);
      lit = count;
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      light(el.children.length);
      return;
    }

    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 when the paragraph's top reaches 85% of the viewport, 1 when its bottom reaches 45%.
      const start = vh * 0.85;
      const end = vh * 0.45;
      const progress = (start - rect.top) / (start - end + rect.height);
      light(Math.round(Math.min(Math.max(progress, 0), 1) * el.children.length));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <p ref={ref} className={className}>
      {words.map((word, i) => (
        <span
          key={i}
          className="text-fg/25 transition-colors duration-500"
        >
          {word}{" "}
        </span>
      ))}
    </p>
  );
}
