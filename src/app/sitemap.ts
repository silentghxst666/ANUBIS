import type { MetadataRoute } from "next";
import { locales } from "@/i18n/config";
import { getProducts } from "@/lib/products";
import { SITE_URL } from "@/lib/site";

// Also refreshed on every save in the admin.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await getProducts();
  const pages: { path: string; images?: string[] }[] = [
    { path: "" },
    { path: "/shop" },
    ...products.map((p) => ({
      path: `/product/${p.slug}`,
      images: p.images.map((src) => new URL(src, SITE_URL).href),
    })),
  ];
  return pages.flatMap(({ path, images }) =>
    locales.map((lang) => ({
      url: `${SITE_URL}/${lang}${path}`,
      images,
      alternates: { languages: Object.fromEntries(locales.map((l) => [l, `${SITE_URL}/${l}${path}`])) },
    })),
  );
}
