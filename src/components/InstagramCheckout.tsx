"use client";

import { useState } from "react";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { INSTAGRAM_DM_URL } from "@/lib/contact";

/**
 * Copies during the click itself. The modern clipboard API finishes later, and by then the new tab
 * has taken the focus and the browser refuses to copy.
 */
function copyNow(text: string): boolean {
  const field = document.createElement("textarea");
  field.value = text;
  field.readOnly = true;
  field.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
  document.body.append(field);
  const focused = document.activeElement;
  field.select();
  field.setSelectionRange(0, text.length);
  let done = false;
  try {
    done = document.execCommand("copy");
  } catch {}
  field.remove();
  if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  return done;
}

/**
 * Temporary checkout until online payment exists: copies a ready-made order summary and
 * opens the brand's Instagram direct messages, where payment and delivery are agreed.
 * Instagram can't prefill a DM, so the summary goes through the clipboard (and is shown
 * on screen in case the browser blocks clipboard access). Product pages use it the same way
 * to ask about a size that is out of stock.
 */
export default function InstagramCheckout({
  orderText,
  labels,
  onOpen,
}: {
  orderText: string;
  labels: Pick<Dictionary["cart"], "checkout" | "checkoutNote" | "copied" | "copyFailed" | "copyAgain">;
  onOpen?: () => void;
}) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    if (copyNow(orderText)) {
      setStatus("copied");
      return;
    }
    try {
      await navigator.clipboard.writeText(orderText);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <div className="mt-6">
      {/* A real link (not window.open after an await) so pop-up blockers and the
          Instagram app hand-off both treat it as a direct tap. */}
      <a
        href={INSTAGRAM_DM_URL}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => {
          void copy();
          onOpen?.();
        }}
        className="label flex h-12 w-full items-center justify-center bg-fg text-bg transition-colors duration-150 hover:bg-fg/85"
      >
        {labels.checkout}
      </a>
      <p className="mt-3 text-sm leading-relaxed text-muted">{labels.checkoutNote}</p>

      <div aria-live="polite">
        {status !== "idle" && (
          <div className="mt-4 border border-line p-4">
            <p className="text-sm">{status === "copied" ? labels.copied : labels.copyFailed}</p>
            <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-muted">
              {orderText}
            </pre>
            <button type="button" onClick={() => void copy()} className="label mt-3 underline underline-offset-4 hover:text-muted">
              {labels.copyAgain}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
