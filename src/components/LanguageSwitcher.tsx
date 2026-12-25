"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { locales, type Locale } from "@/i18n/config";

export default function LanguageSwitcher({ current, label }: { current: Locale; label: string }) {
  const pathname = usePathname();
  // "/ru/shop" -> "/en/shop"
  const hrefFor = (locale: Locale) => pathname.replace(/^\/[^/]+/, `/${locale}`);

  return (
    <div className="label flex items-center gap-2 uppercase" role="group" aria-label={label}>
      {locales.map((locale) => (
        <span key={locale}>
          {locale === current ? (
            <span aria-current="true">{locale}</span>
          ) : (
            <Link href={hrefFor(locale)} className="text-muted transition-colors duration-150 hover:text-fg" hrefLang={locale}>
              {locale}
            </Link>
          )}
        </span>
      ))}
    </div>
  );
}
