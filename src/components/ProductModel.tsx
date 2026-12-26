"use client";

import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { isSoftwareRenderer } from "@/lib/webgl";
import type { ModelCommand } from "./experience/ModelScene";

// three.js and the model are downloaded only on product pages that have one.
const ModelScene = dynamic(() => import("./experience/ModelScene"), { ssr: false });

/** If the model can't load (offline, no WebGL), the photo underneath simply stays. */
class KeepPoster extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** False without graphics acceleration too: drawn by the processor, 3D would freeze the page. */
function supportsWebGL() {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    const able = gl !== null && !isSoftwareRenderer(gl);
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return able;
  } catch {
    return false;
  }
}

export default function ProductModel({
  url,
  name,
  labels,
  children,
}: {
  url: string;
  name: string;
  labels: Dictionary["product"]["model"];
  /** The product's main photo: shown while loading and whenever 3D is unavailable. */
  children: ReactNode;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [setup, setSetup] = useState<{ calm: boolean } | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [active, setActive] = useState(true);
  const [command, setCommand] = useState<ModelCommand | null>(null);

  useEffect(() => {
    // After the page has fully loaded, so the photo and the buy button are never delayed by 3D.
    let id = 0;
    const later = () => {
      id = window.setTimeout(() => {
        if (supportsWebGL()) setSetup({ calm: window.matchMedia("(prefers-reduced-motion: reduce)").matches });
        else setState("failed");
      }, 300);
    };
    if (document.readyState === "complete") later();
    else window.addEventListener("load", later, { once: true });
    const observer = new IntersectionObserver((entries) => setActive(entries[entries.length - 1].isIntersecting));
    if (wrap.current) observer.observe(wrap.current);
    return () => {
      window.removeEventListener("load", later);
      window.clearTimeout(id);
      observer.disconnect();
    };
  }, []);

  const onReady = useCallback(() => setState("ready"), []);
  const onFail = useCallback(() => setState("failed"), []);
  const send = (kind: ModelCommand["kind"]) => setCommand({ kind, at: Date.now() });
  const ready = state === "ready";
  const button = "label h-11 min-w-11 px-3 transition-colors duration-150 hover:text-ink/60";

  return (
    <div
      ref={wrap}
      role="group"
      aria-label={`${name} — ${labels.title}`}
      className="relative aspect-[3/4] w-full overflow-hidden lg:aspect-auto lg:h-[min(calc(100dvh-8.5rem),60rem)] bg-stage text-ink"
    >
      <div
        // The photo fills the same stage as the model, so the hand-over is seamless.
        className={`absolute inset-0 transition-opacity duration-700 [&>div]:!aspect-auto [&>div]:h-full [&>div]:!bg-transparent [&_img]:!object-contain ${ready ? "opacity-0" : "opacity-100"}`}>
        {children}
      </div>

      {setup && state !== "failed" && (
        // touch-pan-y: vertical swipes keep scrolling the page, horizontal ones turn the garment.
        <div
          className={`absolute inset-0 cursor-grab [&_canvas]:!touch-pan-y transition-opacity duration-700 active:cursor-grabbing ${ready ? "opacity-100" : "opacity-0"}`}
        >
          <KeepPoster onFail={onFail}>
            <ModelScene url={url} active={active} calm={setup.calm} command={command} onReady={onReady} />
          </KeepPoster>
        </div>
      )}

      {state !== "failed" && (
        <div className="pointer-events-none absolute inset-x-0 top-0 p-4">
          <span className="label text-ink/65" aria-live="polite">
            {ready ? labels.hint : labels.loading}
          </span>
        </div>
      )}
      {ready && (
        <div className="absolute inset-x-0 bottom-0 flex justify-between p-2">
          <div className="flex">
            <button type="button" onClick={() => send("front")} className={button}>
              {labels.front}
            </button>
            <button type="button" onClick={() => send("back")} className={button}>
              {labels.back}
            </button>
          </div>
          <div className="flex">
            <button type="button" onClick={() => send("out")} aria-label={labels.zoomOut} className={button}>
              −
            </button>
            <button type="button" onClick={() => send("in")} aria-label={labels.zoomIn} className={button}>
              +
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
