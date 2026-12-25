"use client";

import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { setQty, useCart } from "@/lib/cart";
import { formatPrice, toUsd } from "@/lib/format";
import InstagramCheckout from "./InstagramCheckout";

export type CartProduct = {
  slug: string;
  sku: string;
  name: string;
  price: number;
  color: "black" | "white";
  image?: string;
};

export default function CartView({
  lang,
  catalog,
  labels,
}: {
  lang: Locale;
  catalog: Record<string, CartProduct>;
  labels: Dictionary["cart"];
}) {
  // Items whose product was removed from the catalog are silently skipped.
  const lines = useCart().flatMap((item) =>
    catalog[item.slug] ? [{ ...item, product: catalog[item.slug] }] : [],
  );
  const subtotal = lines.reduce((sum, l) => sum + l.product.price * l.qty, 0);
  const subtotalUsd = lines.reduce((sum, l) => sum + toUsd(l.product.price) * l.qty, 0);

  // Plain-text order for the Instagram message: one line per item, then the total.
  const orderText = [
    labels.orderIntro,
    "",
    ...lines.map(
      (l, i) =>
        `${i + 1}. ${l.product.name} (${l.product.sku}) — ${labels.size} ${l.size} × ${l.qty} — ${formatPrice(l.product.price * l.qty, toUsd(l.product.price) * l.qty)}`,
    ),
    "",
    `${labels.orderTotal}: ${formatPrice(subtotal, subtotalUsd)}`,
    "sibuna.net",
  ].join("\n");

  if (lines.length === 0) {
    return (
      <div className="py-20 text-center">
        <p className="text-muted">{labels.empty}</p>
        <Link
          href={`/${lang}/shop`}
          className="label mt-6 inline-flex h-12 items-center bg-fg px-6 text-bg transition-colors duration-150 hover:bg-fg/85"
        >
          {labels.continue}
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-10">
      <ul className="divide-y divide-line border-y border-line">
        {lines.map(({ product, size, qty }) => (
          <li key={`${product.slug}-${size}`} className="flex gap-4 py-5">
            <Link
              href={`/${lang}/product/${product.slug}`}
              className={`relative aspect-[4/5] w-20 shrink-0 overflow-hidden sm:w-24 ${product.image ? "bg-stage" : "bg-surface"}`}
            >
              {product.image && (
                <Image src={product.image} alt={product.name} fill sizes="96px" className={product.image.startsWith("/products/") ? "object-contain" : "object-cover"} />
              )}
            </Link>
            <div className="flex flex-1 flex-col justify-between gap-2">
              <div className="flex justify-between gap-4">
                <div>
                  <Link href={`/${lang}/product/${product.slug}`} className="font-medium hover:text-muted">
                    {product.name}
                  </Link>
                  <p className="label mt-1 text-muted">
                    {product.sku} · {labels.size} {size}
                  </p>
                </div>
                <span className="text-sm tabular-nums">{formatPrice(product.price * qty, toUsd(product.price) * qty)}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center border border-line">
                  <button
                    type="button"
                    className="h-9 w-9 hover:bg-surface"
                    onClick={() => setQty(product.slug, size, qty - 1)}
                    aria-label={labels.decrease}
                  >
                    −
                  </button>
                  <span className="w-8 text-center text-sm tabular-nums">{qty}</span>
                  <button
                    type="button"
                    className="h-9 w-9 hover:bg-surface"
                    onClick={() => setQty(product.slug, size, qty + 1)}
                    aria-label={labels.increase}
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  className="label text-muted hover:text-fg"
                  onClick={() => setQty(product.slug, size, 0)}
                >
                  {labels.remove}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-8 ml-auto max-w-sm">
        <div className="flex justify-between text-lg font-medium">
          <span>{labels.subtotal}</span>
          <span className="tabular-nums">{formatPrice(subtotal, subtotalUsd)}</span>
        </div>
        <p className="mt-2 text-sm text-muted">{labels.deliveryNote}</p>
        <InstagramCheckout orderText={orderText} labels={labels} />
      </div>
    </div>
  );
}
