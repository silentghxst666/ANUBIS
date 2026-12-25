import Image from "next/image";
import type { Product } from "@/lib/products";
import { Sigil } from "./Logo";

/** Photos prepared in code are cut-outs on transparency; uploaded ones are ordinary full-frame photos. */
const isCutout = (src: string) => src.startsWith("/products/");

/** Product photo on the light stage, or the sigil on a quiet tile until photos are uploaded. */
export default function ProductVisual({
  product,
  index = 0,
  priority = false,
  sizes = "(min-width: 1024px) 25vw, 50vw",
  swap = false,
  className = "aspect-[4/5]",
}: {
  product: Product;
  index?: number;
  priority?: boolean;
  sizes?: string;
  /** Show the second photo while the surrounding `group` is hovered. */
  swap?: boolean;
  /** Shape of the tile. */
  className?: string;
}) {
  const src = product.images[index];
  const second = swap ? product.images[index + 1] : undefined;

  if (!src) {
    return (
      <div className={`flex w-full items-center justify-center bg-surface text-fg/15 ${className}`}>
        <Sigil className="w-[34%]" />
      </div>
    );
  }

  const fit = (s: string) => (isCutout(s) ? "object-contain contrast-125" : "object-cover");
  return (
    <div className={`relative w-full overflow-hidden bg-stage ${className}`}>
      <Image
        src={src}
        alt={product.name.en}
        fill
        sizes={sizes}
        priority={priority}
        className={`${fit(src)} ${second ? "transition-opacity duration-300 pointer-fine:group-hover:opacity-0" : ""}`}
      />
      {second && (
        <Image
          src={second}
          alt=""
          fill
          sizes={sizes}
          className={`${fit(second)} opacity-0 transition-opacity duration-300 pointer-fine:group-hover:opacity-100`}
        />
      )}
    </div>
  );
}
