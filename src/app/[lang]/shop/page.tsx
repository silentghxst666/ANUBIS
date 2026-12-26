import { Suspense } from "react";
import type { Metadata } from "next";
import { assertLocale, getDictionary } from "@/i18n/get-dictionary";
import { categories, getProducts } from "@/lib/products";
import { pageAlternates } from "@/lib/site";
import ProductCard from "@/components/ProductCard";
import ShopView from "@/components/ShopView";
import ShopFilter from "@/components/ShopFilter";

export async function generateMetadata({ params }: PageProps<"/[lang]/shop">): Promise<Metadata> {
  const lang = assertLocale((await params).lang);
  const dict = await getDictionary(lang);
  return { title: dict.shop.title, alternates: pageAlternates(lang, "/shop") };
}

export default async function Shop({ params }: PageProps<"/[lang]/shop">) {
  const lang = assertLocale((await params).lang);
  const dict = await getDictionary(lang);
  const all = await getProducts();
  // Only categories that have something in them; no tabs at all while there is just one.
  const used = categories.filter((cat) => all.some((p) => p.category === cat));

  const view = {
    base: `/${lang}/shop`,
    text: { title: dict.shop.title, items: dict.shop.items, empty: dict.shop.empty },
    tabs: used.length > 1 ? [{ label: dict.shop.all }, ...used.map((id) => ({ id, label: dict.shop.categories[id] }))] : [],
    items: all.map((p) => ({
      slug: p.slug,
      category: p.category,
      wide: Boolean(p.model),
      card: <ProductCard product={p} lang={lang} dict={dict} featured={Boolean(p.model)} />,
    })),
  };

  // The page is prepared in advance and served at once; the category from the address is applied in the browser.
  return (
    <Suspense fallback={<ShopView {...view} />}>
      <ShopFilter {...view} />
    </Suspense>
  );
}
