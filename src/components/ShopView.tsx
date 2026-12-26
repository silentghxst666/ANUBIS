import type { ReactNode } from "react";
import Link from "next/link";

export type ShopViewProps = {
  base: string;
  text: { title: string; items: string; empty: string };
  /** Categories in use; the tab without an id shows everything. Empty while there is just one. */
  tabs: { id?: string; label: string }[];
  items: { slug: string; category: string; wide: boolean; card: ReactNode }[];
  active?: string;
};

export default function ShopView({ base, text, tabs, items, active }: ShopViewProps) {
  const shown = active ? items.filter((p) => p.category === active) : items;
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="flex items-end justify-between gap-4">
        <h1 className="font-display text-4xl leading-[1.1] sm:text-6xl">{text.title}</h1>
        <span className="label text-muted tabular-nums">
          {text.items}: {shown.length}
        </span>
      </div>

      {tabs.length > 0 && (
        <nav className="-mx-4 mt-8 flex gap-6 overflow-x-auto [scrollbar-width:none] border-b border-line px-4 sm:mx-0 sm:px-0">
          {tabs.map(({ id, label }) => (
            <Link
              key={id ?? "all"}
              href={id ? `${base}?c=${id}` : base}
              className={`label whitespace-nowrap border-b pb-3 transition-colors duration-150 ${id === active ? "border-fg" : "border-transparent text-muted hover:text-fg"}`}
            >
              {label}
            </Link>
          ))}
        </nav>
      )}

      {shown.length === 0 ? (
        <p className="py-24 text-center text-muted">{text.empty}</p>
      ) : (
        <div className="mt-8 grid grid-flow-dense grid-cols-2 gap-x-4 gap-y-12 sm:gap-x-6 lg:grid-cols-4">
          {shown.map((p) => (
            <div key={p.slug} className={p.wide ? "col-span-2" : undefined}>
              {p.card}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
