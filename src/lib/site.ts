import type { Metadata } from "next";
import { defaultLocale, locales, type Locale } from "@/i18n/config";

export const SITE_URL = "https://sibuna.net";

/** Canonical address plus the same page in the other language. `path` is without the language: "/shop". */
export function pageAlternates(lang: Locale, path = ""): Metadata["alternates"] {
  return {
    canonical: `/${lang}${path}`,
    languages: {
      ...Object.fromEntries(locales.map((l) => [l, `/${l}${path}`])),
      "x-default": `/${defaultLocale}${path}`,
    },
  };
}

/** Structured data for search engines. "<" is escaped so product text can never close the script tag. */
export function jsonLd(data: object) {
  return { __html: JSON.stringify(data).replaceAll("<", "\\u003c") };
}
