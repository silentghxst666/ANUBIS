import { Fragment, type CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { assertLocale, getDictionary } from "@/i18n/get-dictionary";
import { formatPrice } from "@/lib/format";
import { INSTAGRAM_PROFILE_URL } from "@/lib/contact";
import { getProducts, type Product } from "@/lib/products";
import { jsonLd, pageAlternates, SITE_URL } from "@/lib/site";
import Image from "next/image";
import GoldenLines from "@/components/GoldenLines";
import ProductCard from "@/components/ProductCard";
import Reveal from "@/components/Reveal";
import HeroScene from "@/components/experience/HeroScene";
import ScrollWords from "@/components/ScrollWords";

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  return { alternates: pageAlternates(assertLocale((await params).lang)) };
}

export default async function Home({ params }: PageProps<"/[lang]">) {
  const lang = assertLocale((await params).lang);
  const dict = await getDictionary(lang);
  // Only pieces that have photos: the first two sit in the golden rectangle, others follow below.
  const [lead, second, ...others] = (await getProducts()).filter((p) => p.images.length > 0);
  const more = others.slice(0, 4);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "ANUBIS",
          url: SITE_URL,
          logo: `${SITE_URL}/brand/icon-512.png`,
          sameAs: [INSTAGRAM_PROFILE_URL],
        })}
      />
      {/* HERO: the silver eye in space. */}
      <section className="relative flex h-[calc(100svh-3.5rem)] min-h-[560px] flex-col overflow-hidden bg-bg text-fg">
        <HeroScene />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,color-mix(in_srgb,var(--bg)_85%,transparent)_100%)]" />

        <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-end px-4 pb-10 sm:px-6 sm:pb-14">
          <p className="intro label text-muted" style={{ "--intro-delay": "200ms" } as CSSProperties}>
            {dict.home.kicker}
          </p>
          <h1
            className="font-display mt-4 max-w-4xl text-balance text-[clamp(3rem,7.4vw,6.75rem)] leading-[1]"
            aria-label={dict.home.heroTitle}
          >
            {dict.home.heroTitle.split(" ").map((word, i) => (
              <Fragment key={i}>
                {i > 0 && " "}
                <span className="word" aria-hidden>
                  <span style={{ "--word-delay": `${250 + i * 70}ms` } as CSSProperties}>{word}</span>
                </span>
              </Fragment>
            ))}
          </h1>
          <div
            className="intro mt-10"
            style={{ "--intro-delay": "600ms" } as CSSProperties}
          >
            <Link
              href={`/${lang}/shop`}
              className="label flex h-12 w-fit shrink-0 items-center bg-fg px-6 text-bg transition-colors duration-150 hover:bg-fg/85"
            >
              {dict.home.heroCta}
            </Link>
          </div>
        </div>
      </section>

      {/* COLLECTION: always on paper, laid out on the golden section. */}
      <section data-scheme="paper" className="bg-bg text-fg">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="mb-8 flex items-baseline justify-between gap-6">
            <h2 className="font-display text-4xl leading-none sm:text-6xl">{dict.home.collectionTitle}</h2>
            <Link href={`/${lang}/shop`} className="label shrink-0 underline underline-offset-4 transition-colors duration-150 hover:text-muted">
              {dict.home.viewAll}
            </Link>
          </div>

          {lead && (
            <Reveal className="relative aspect-[1000/1618] lg:aspect-[1618/1000]">
              <GoldenLines />
              <GoldenPiece
                product={lead}
                href={`/${lang}/product/${lead.slug}`}
                name={lead.name[lang]}
                price={lead.price > 0 ? formatPrice(lead.price) : dict.product.priceSoon}
                className="left-0 top-0 h-[61.8%] w-full lg:h-full lg:w-[61.8%]"
                sizes="(min-width: 1024px) 60vw, 100vw"
                captionClass="inset-x-0 bottom-0"
              />
              {second && (
                <GoldenPiece
                  product={second}
                  href={`/${lang}/product/${second.slug}`}
                  name={second.name[lang]}
                  price={second.price > 0 ? formatPrice(second.price) : dict.product.priceSoon}
                  className="left-0 top-[61.8%] h-[38.2%] w-[61.8%] lg:left-[61.8%] lg:top-0 lg:h-[61.8%] lg:w-[38.2%]"
                  sizes="(min-width: 1024px) 38vw, 62vw"
                  photoClass="scale-120"
                  captionClass="bottom-0 left-full w-[61.8%] lg:left-0 lg:w-full"
                />
              )}
            </Reveal>
          )}

          {more.length > 0 && (
            <div className="mt-16 grid grid-cols-2 gap-x-4 gap-y-12 sm:gap-x-6 lg:grid-cols-4">
              {more.map((p) => (
                <ProductCard key={p.slug} product={p} lang={lang} dict={dict} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* MANIFESTO: always black. */}
      <section data-scheme="ink" className="bg-bg text-fg">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-20 sm:px-6 sm:py-32 lg:grid-cols-[38.2fr_61.8fr] lg:gap-12">
          <h2 className="font-display text-balance text-4xl leading-[1.1] sm:text-5xl">{dict.home.manifestoTitle}</h2>
          <ScrollWords text={dict.home.manifesto} className="text-xl leading-relaxed text-fg sm:text-3xl sm:leading-[1.45]" />
        </div>
        <div className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 sm:pb-24">
          <div className="grid gap-8 border-t border-line pt-8 sm:grid-cols-3 sm:gap-12">
            {dict.home.pillars.map((pillar) => (
              <div key={pillar.title}>
                <h3 className="text-base font-medium">{pillar.title}</h3>
                <p className="mt-2 max-w-xs text-base leading-relaxed text-muted">{pillar.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

/** One square of the golden rectangle: the whole square is the link, the caption sits in its corner. */
function GoldenPiece({
  product,
  href,
  name,
  price,
  className,
  sizes,
  captionClass,
  photoClass = "",
}: {
  product: Product;
  href: string;
  name: string;
  price: string;
  className: string;
  sizes: string;
  captionClass: string;
  photoClass?: string;
}) {
  const [front, back] = product.images;
  const photo = `object-contain contrast-125 p-[2%] pb-[7%] transition-opacity duration-300 ${photoClass}`;
  return (
    <Link href={href} data-cursor="view" className={`group absolute ${className}`}>
      <Image
        src={front}
        alt={name}
        fill
        sizes={sizes}
        className={`${photo} ${back ? "pointer-fine:group-hover:opacity-0" : ""}`}
      />
      {back && (
        <Image src={back} alt="" fill sizes={sizes} className={`${photo} opacity-0 pointer-fine:group-hover:opacity-100`} />
      )}
      <span className={`label absolute flex flex-col gap-0.5 p-3 sm:p-4 ${captionClass}`}>
        <span className="sm:text-base">{name}</span>
        <span className="font-normal text-muted">{price}</span>
      </span>
    </Link>
  );
}
