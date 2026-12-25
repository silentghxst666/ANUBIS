"use client";

import Link from "next/link";
import { useState } from "react";
import { addToCart } from "@/lib/cart";
import { track } from "@/lib/track";
import type { Dictionary } from "@/i18n/dictionaries/en";
import InstagramCheckout from "./InstagramCheckout";

type Labels = {
  size: string;
  selectSize: string;
  soldOut: string;
  addToCart: string;
  added: string;
  viewCart: string;
  request: Dictionary["product"]["request"];
};

export default function AddToCart({
  slug,
  stock,
  cartHref,
  requestText,
  labels,
}: {
  slug: string;
  stock: Record<string, number>;
  cartHref: string;
  /** Message about an unavailable size; "{size}" is filled in here. */
  requestText: string;
  labels: Labels;
}) {
  const sizes = Object.keys(stock);
  const [size, setSize] = useState<string | null>(sizes.length === 1 ? sizes[0] : null);
  const [added, setAdded] = useState(false);
  const soldOut = sizes.every((s) => stock[s] === 0);
  // Sizes that are out of stock can be picked too: instead of the cart they lead to a message.
  const request = size !== null && stock[size] === 0;

  function add() {
    if (!size || request) return;
    addToCart(slug, size);
    track("cart");
    setAdded(true);
  }

  return (
    <div className="mt-8">
      <p className="label mb-3" id="size-label">
        {labels.size}
      </p>
      <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-labelledby="size-label">
        {sizes.map((s) => {
          const unavailable = stock[s] === 0;
          const selected = size === s;
          return (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={unavailable ? `${s}, ${labels.soldOut}` : undefined}
              onClick={() => {
                setSize(s);
                setAdded(false);
              }}
              className={`h-12 border text-sm transition-colors duration-150 ${
                selected
                  ? "border-fg bg-fg text-bg"
                  : `border-line hover:border-fg ${unavailable ? "text-muted" : ""}`
              } ${unavailable && !soldOut ? "line-through" : ""}`}
            >
              {s}
            </button>
          );
        })}
      </div>

      {request ? (
        // Keyed by size so the "copied" note never belongs to another size.
        <InstagramCheckout
          key={size}
          orderText={requestText.replace("{size}", size)}
          labels={labels.request}
          onOpen={() => track("request", { size })}
        />
      ) : (
        <button
          type="button"
          onClick={add}
          disabled={!size}
          className="label mt-6 h-12 w-full bg-fg text-bg transition-colors duration-150 hover:bg-fg/85 disabled:cursor-not-allowed disabled:bg-surface disabled:text-muted"
        >
          {size ? labels.addToCart : labels.selectSize}
        </button>
      )}

      <div aria-live="polite" className="min-h-6">
        {added && (
          <p className="label mt-3 flex items-center justify-between">
            <span>{labels.added}</span>
            <Link href={cartHref} className="underline underline-offset-4 hover:text-muted">
              {labels.viewCart}
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
