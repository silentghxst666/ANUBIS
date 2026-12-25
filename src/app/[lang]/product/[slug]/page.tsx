import { Fragment } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { locales } from "@/i18n/config";
import { assertLocale, getDictionary } from "@/i18n/get-dictionary";
import { formatPrice } from "@/lib/format";
import { getProduct, getProducts, LOW_STOCK, totalStock } from "@/lib/products";
import { jsonLd, pageAlternates, SITE_URL } from "@/lib/site";
import ProductVisual from "@/components/ProductVisual";
import ProductModel from "@/components/ProductModel";
import AddToCart from "@/components/AddToCart";

export async function generateStaticParams() {
  // Development runs this in a separate process, and two processes opening the embedded database
  // at once corrupt it. Pages are rendered on request there anyway.
  if (process.env.NODE_ENV === "development") return [];
  const products = await getProducts();
  return locales.flatMap((lang) => products.map((p) => ({ lang, slug: p.slug })));
}

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/product/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  const product = await getProduct(slug);
  if (!product) return {};
  const locale = assertLocale(lang);
  return {
    title: product.name[locale],
    description: product.description[locale],
    alternates: pageAlternates(locale, `/product/${slug}`),
  };
}

export default async function ProductPage({ params }: PageProps<"/[lang]/product/[slug]">) {
  const { lang: rawLang, slug } = await params;
  const lang = assertLocale(rawLang);
  const product = await getProduct(slug);
  if (!product) notFound();
  const dict = await getDictionary(lang);
  const t = dict.product;

  const views = Math.max(product.images.length, 1);
  const stock = totalStock(product);
  const status =
    stock === 0 ? t.soldOut : stock <= LOW_STOCK ? t.limited.replace("{n}", String(stock)) : t.inStock;

  const allSections = [
    {
      title: t.material,
      show: Boolean(product.material[lang] || product.weight),
      body: (
        <p>
          {product.material[lang]}
          {product.weight && <span className="ml-2 text-fg">{product.weight}</span>}
        </p>
      ),
    },
    {
      title: t.features,
      show: product.features.length > 0,
      body: (
        <ul className="space-y-1">
          {product.features.map((f) => (
            <li key={f.en}>{f[lang]}</li>
          ))}
        </ul>
      ),
    },
    { title: t.care, show: Boolean(product.care[lang]), body: <p>{product.care[lang]}</p> },
    { title: t.delivery, show: true, body: <p>{t.deliveryText}</p> },
  ];
  // Details the owner has not filled in yet are left out rather than shown empty.
  const sections = allSections.filter((s) => s.show);

  const facts = [
    [t.color, t.colors[product.color]],
    [t.availability, status],
    [t.collection, product.collection.replace("ORIGINS", "Origins")],
    [t.sku, product.sku],
  ];

  const url = `${SITE_URL}/${lang}/product/${slug}`;
  const structured = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name[lang],
    description: product.description[lang],
    sku: product.sku,
    url,
    image: product.images.map((src) => new URL(src, SITE_URL).href),
    brand: { "@type": "Brand", name: "ANUBIS" },
    color: t.colors[product.color],
    // No offer until there is a real price.
    ...(product.price > 0 && {
      offers: {
        "@type": "Offer",
        url,
        price: product.price,
        priceCurrency: "KZT",
        availability: `https://schema.org/${stock > 0 ? "InStock" : "OutOfStock"}`,
      },
    }),
  };

  return (
    <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[61.8fr_38.2fr] lg:gap-12 lg:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(structured)} />
      <div className="grid grid-cols-2 gap-3 self-start sm:gap-4">
        {product.model && (
          <div className="col-span-2">
            <ProductModel url={product.model} name={product.name[lang]} labels={t.model}>
              <ProductVisual product={product} priority sizes="(min-width: 1024px) 45vw, 100vw" />
            </ProductModel>
          </div>
        )}
        {Array.from({ length: views }, (_, i) => (
          <div key={i} className={views === 1 ? "col-span-2" : i === 0 && !product.model ? "col-span-2 sm:col-span-1" : undefined}>
            <ProductVisual
              product={product}
              index={i}
              priority={i === 0 && !product.model}
              sizes="(min-width: 1024px) 45vw, 100vw"
            />
          </div>
        ))}
      </div>

      <div className="lg:sticky lg:top-24 lg:self-start">
        <Link href={`/${lang}/shop`} className="label text-muted transition-colors duration-150 hover:text-fg">
          {dict.shop.title}
        </Link>

        <h1 className="font-display mt-4 text-balance text-4xl leading-[1.1] sm:text-5xl">{product.name[lang]}</h1>

        <p className="mt-6 text-xl tabular-nums">{product.price > 0 ? formatPrice(product.price) : t.priceSoon}</p>
        {product.price > 0 && <p className="mt-1 text-sm text-muted">{t.priceNote}</p>}
        <p className="mt-6 leading-relaxed text-muted">{product.description[lang]}</p>

        <AddToCart
          slug={product.slug}
          stock={product.stock}
          cartHref={`/${lang}/cart`}
          requestText={`${(product.price > 0 ? t.request.text : t.request.textNoPrice).replace("{name}", `${product.name[lang]} (${product.sku})`)}\n${SITE_URL}/${lang}/product/${product.slug}`}
          labels={{
            size: t.size,
            selectSize: t.selectSize,
            soldOut: t.soldOut,
            addToCart: t.addToCart,
            added: t.added,
            viewCart: t.viewCart,
            request: t.request,
          }}
        />

        <dl className="mt-8 grid grid-cols-[38.2fr_61.8fr] gap-y-2 border-t border-line pt-4 text-sm">
          {facts.map(([name, value]) => (
            <Fragment key={name}>
              <dt className="text-muted">{name}</dt>
              <dd>{value}</dd>
            </Fragment>
          ))}
        </dl>

        <div className="mt-4 border-t border-line">
          {sections.map((s, i) => (
            <details key={s.title} className="group border-b border-line" open={i === 0}>
              <summary className="label flex cursor-pointer list-none items-center justify-between py-4 [&::-webkit-details-marker]:hidden">
                {s.title}
                <span className="text-base leading-none transition-transform duration-150 group-open:rotate-45">
                  +
                </span>
              </summary>
              <div className="pb-5 text-sm leading-relaxed text-muted">{s.body}</div>
            </details>
          ))}
        </div>
      </div>
    </div>
  );
}
