import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { formatPrice } from "@/lib/format";
import { LOW_STOCK, totalStock, type Product } from "@/lib/products";
import ProductVisual from "./ProductVisual";

export default function ProductCard({
  product,
  lang,
  dict,
  featured = false,
}: {
  product: Product;
  lang: Locale;
  dict: Dictionary;
  /** Twice as wide: pieces with a 3D model. */
  featured?: boolean;
}) {
  const stock = totalStock(product);
  const status =
    stock === 0
      ? dict.product.soldOut
      : stock <= LOW_STOCK
        ? dict.product.limited.replace("{n}", String(stock))
        : product.isNew
          ? dict.product.new
          : null;

  return (
    <Link href={`/${lang}/product/${product.slug}`} className="group block" data-cursor="view">
      <ProductVisual
        product={product}
        swap
        priority={featured}
        className={featured ? "aspect-square lg:aspect-[5/4]" : "aspect-[4/5]"}
        sizes={featured ? "(min-width: 1024px) 50vw, 100vw" : undefined}
      />
      <div className={`mt-4 flex flex-col gap-1 ${featured ? "sm:flex-row sm:justify-between sm:gap-4" : ""}`}>
        <h3 className="text-base font-medium">{product.name[lang]}</h3>
        <p className="shrink-0 text-base tabular-nums">
          {product.price > 0 ? formatPrice(product.price) : dict.product.priceSoon}
        </p>
      </div>
      <p className="label mt-1 flex gap-3 text-muted">
        <span>{dict.product.colors[product.color]}</span>
        {status && <span>{status}</span>}
        {product.model && <span>3D</span>}
      </p>
    </Link>
  );
}
