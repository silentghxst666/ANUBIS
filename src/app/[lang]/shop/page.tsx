import type { Metadata } from "next";
import Link from "next/link";
import { assertLocale, getDictionary } from "@/i18n/get-dictionary";
import { categories, getProducts, isCategory } from "@/lib/products";
import { pageAlternates } from "@/lib/site";
import ProductCard from "@/components/ProductCard";

export async function generateMetadata({ params }: PageProps<"/[lang]/shop">): Promise<Metadata> {
  const lang = assertLocale((await params).lang);
  const dict = await getDictionary(lang);
  return { title: dict.shop.title, alternates: pageAlternates(lang, "/shop") };
}

export default async function Shop({ params, searchParams }: PageProps<"/[lang]/shop">) {
  const lang = assertLocale((await params).lang);
  const dict = await getDictionary(lang);
  const c = (await searchParams).c;
  const active = typeof c === "string" && isCategory(c) ? c : undefined;
  const all = await getProducts();
  const products = active ? all.filter((p) => p.category === active) : all;
  // Only categories that have something in them; no tabs at all while there is just one.
  const used = categories.filter((cat) => all.some((p) => p.category === cat));

  const tab = (selected: boolean) =>
    `label whitespace-nowrap border-b pb-3 transition-colors duration-150 ${selected ? "border-fg" : "border-transparent text-muted hover:text-fg"}`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="flex items-end justify-between gap-4">
        <h1 className="font-display text-4xl leading-[1.1] sm:text-6xl">{dict.shop.title}</h1>
        <span className="label text-muted tabular-nums">
          {dict.shop.items}: {products.length}
        </span>
      </div>

      {used.length > 1 && (
        <nav className="-mx-4 mt-8 flex gap-6 overflow-x-auto [scrollbar-width:none] border-b border-line px-4 sm:mx-0 sm:px-0">
          <Link href={`/${lang}/shop`} className={tab(!active)}>
            {dict.shop.all}
          </Link>
          {used.map((cat) => (
            <Link key={cat} href={`/${lang}/shop?c=${cat}`} className={tab(active === cat)}>
              {dict.shop.categories[cat]}
            </Link>
          ))}
        </nav>
      )}

      {products.length === 0 ? (
        <p className="py-24 text-center text-muted">{dict.shop.empty}</p>
      ) : (
        <div className="mt-8 grid grid-flow-dense grid-cols-2 gap-x-4 gap-y-12 sm:gap-x-6 lg:grid-cols-4">
          {products.map((p) => (
            <div key={p.slug} className={p.model ? "col-span-2" : undefined}>
              <ProductCard product={p} lang={lang} dict={dict} featured={Boolean(p.model)} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
