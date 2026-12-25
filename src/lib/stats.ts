import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDatabase, type Database } from "@/db";
import { isLocale } from "@/i18n/config";
import { SITE_URL } from "./site";

// The shop's own visit counter. A visitor is a hash of address + browser + a random salt that is
// replaced every day and then deleted, so people can be counted within a day but never followed
// across days or identified later. The address itself is never stored.

const KEEP_DAYS = 400;
/** More than any person does in a day; stops one address from flooding the table. */
const MAX_PER_VISITOR = 300;
const EVENTS = ["view", "cart", "instagram", "request"];
const BOTS = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp|telegram|curl|wget|python|axios|node/i;

const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Almaty" });
/** Calendar day in Almaty, "2026-12-25". */
export const almatyDay = (date = new Date()) => dayFormat.format(date);
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

let saltCache: { day: string; salt: string } | null = null;
async function dailySalt(db: Database, day: string): Promise<string> {
  if (saltCache?.day === day) return saltCache.salt;
  const fresh = randomBytes(24).toString("hex");
  const made = await db.execute(sql`INSERT INTO visit_salts (day, salt) VALUES (${day}, ${fresh}) ON CONFLICT DO NOTHING RETURNING salt`);
  if (made.rows.length) {
    // First visit of the day also does the housekeeping.
    await db.execute(sql`DELETE FROM visit_salts WHERE day < ${day}`);
    await db.execute(sql`DELETE FROM visits WHERE day < ${addDays(day, -KEEP_DAYS)}`);
    saltCache = { day, salt: fresh };
    return fresh;
  }
  const { rows } = await db.execute(sql`SELECT salt FROM visit_salts WHERE day = ${day}`);
  saltCache = { day, salt: String(rows[0].salt) };
  return saltCache.salt;
}

/** "https://l.instagram.com/?u=…" -> "instagram.com"; own pages and rubbish -> null. */
function sourceOf(referrer: string, utm: string, agent: string): string | null {
  const tag = utm.trim().toLowerCase();
  if (/^[a-z0-9._-]{1,40}$/.test(tag)) return tag === "ig" || tag === "instagram" ? "instagram.com" : tag;
  try {
    const host = new URL(referrer).hostname.toLowerCase().replace(/^(www|l|lm|m|out)\./, "");
    if (host && host !== new URL(SITE_URL).hostname && host.length <= 80) return host;
  } catch {}
  // Instagram's built-in browser often hides the referrer.
  return /instagram/i.test(agent) ? "instagram.com" : null;
}

export async function recordVisit(input: unknown, address: string, agent: string): Promise<void> {
  if (!agent || BOTS.test(agent) || typeof input !== "object" || input === null) return;
  const { event, path, referrer, utm, size } = input as Record<string, unknown>;
  if (typeof event !== "string" || !EVENTS.includes(event) || typeof path !== "string") return;
  const match = /^\/([a-z]{2})(?:\/(shop|cart|product\/([a-z0-9-]{1,80})))?\/?$/.exec(path);
  if (!match || !isLocale(match[1])) return;
  const page = match[3] ? "product" : (match[2] ?? "home");

  // A request is always about one size of one product.
  const asked = event === "request" ? String(size ?? "").slice(0, 20) : null;
  if (asked !== null && !match[3]) return;

  const ready = await getDatabase();
  if (!ready) return;
  const { db } = ready;
  const day = almatyDay();
  const visitor = createHash("sha256")
    .update(`${await dailySalt(db, day)}|${address}|${agent}`)
    .digest("hex")
    .slice(0, 20);
  const source = event === "view" ? sourceOf(String(referrer ?? "").slice(0, 500), String(utm ?? ""), agent) : null;
  const device = /mobile|android|iphone|ipad/i.test(agent) ? "phone" : "computer";
  // Unknown products and sizes are ignored rather than stored.
  await db.execute(sql`
    INSERT INTO visits (day, visitor, event, page, slug, lang, source, device, size)
    SELECT ${day}, ${visitor}, ${event}, ${page}, ${match[3] ?? null}, ${match[1]}, ${source}, ${device}, ${asked}
    WHERE (SELECT count(*) FROM visits WHERE day = ${day} AND visitor = ${visitor}) < ${MAX_PER_VISITOR}
      AND (${match[3] ?? null}::text IS NULL OR EXISTS (SELECT 1 FROM products WHERE slug = ${match[3] ?? null}
        AND (${asked}::text IS NULL OR stock @> ${JSON.stringify([{ size: asked }])}::jsonb)))
  `);
}

export type Totals = { visitors: number; views: number; cart: number; instagram: number };
export type Stats = {
  from: string;
  to: string;
  totals: Totals;
  /** Same length of time just before; null while there is no data that old. */
  previous: Totals | null;
  days: { day: string; visitors: number; views: number }[];
  products: { slug: string; visitors: number; cart: number }[];
  /** People who asked about a size that is out of stock. */
  requests: { slug: string; size: string; visitors: number }[];
  sources: { source: string | null; visitors: number }[];
  devices: Record<string, number>;
  languages: Record<string, number>;
};

export async function getStats(length: number): Promise<Stats | null> {
  const ready = await getDatabase();
  if (!ready) return null;
  const { db } = ready;
  const to = almatyDay();
  const from = addDays(to, 1 - length);
  const before = addDays(from, -length);
  const n = (v: unknown) => Number(v ?? 0);

  // One person coming back on another day counts again: that is what the daily salt allows.
  const totals = (a: string, b: string) => db.execute(sql`
    SELECT count(DISTINCT (day, visitor)) AS visitors,
      count(*) FILTER (WHERE event = 'view') AS views,
      count(DISTINCT (day, visitor)) FILTER (WHERE event = 'cart') AS cart,
      count(DISTINCT (day, visitor)) FILTER (WHERE event = 'instagram') AS instagram
    FROM visits WHERE day BETWEEN ${a} AND ${b}`);
  const group = (column: "device" | "lang") => db.execute(sql`
    SELECT ${sql.raw(column)} AS key, count(DISTINCT (day, visitor)) AS visitors
    FROM visits WHERE day BETWEEN ${from} AND ${to} GROUP BY 1`);

  const [now, prev, first, days, products, requests, sources, devices, languages] = await Promise.all([
    totals(from, to),
    totals(before, addDays(from, -1)),
    db.execute(sql`SELECT min(day) AS day FROM visits`),
    db.execute(sql`
      SELECT day, count(DISTINCT visitor) AS visitors, count(*) FILTER (WHERE event = 'view') AS views
      FROM visits WHERE day BETWEEN ${from} AND ${to} GROUP BY day`),
    db.execute(sql`
      SELECT slug, count(DISTINCT (day, visitor)) FILTER (WHERE event = 'view') AS visitors,
        count(DISTINCT (day, visitor)) FILTER (WHERE event = 'cart') AS cart
      FROM visits WHERE slug IS NOT NULL AND day BETWEEN ${from} AND ${to}
      GROUP BY slug ORDER BY 2 DESC, slug LIMIT 20`),
    db.execute(sql`
      SELECT slug, size, count(DISTINCT (day, visitor)) AS visitors
      FROM visits WHERE event = 'request' AND day BETWEEN ${from} AND ${to}
      GROUP BY slug, size ORDER BY 3 DESC, slug, size LIMIT 40`),
    // Each visitor belongs to the first named source of their day, or to none.
    db.execute(sql`
      SELECT source, count(*) AS visitors FROM (
        SELECT (array_agg(source ORDER BY id) FILTER (WHERE source IS NOT NULL))[1] AS source
        FROM visits WHERE day BETWEEN ${from} AND ${to} GROUP BY day, visitor
      ) s GROUP BY source ORDER BY 2 DESC LIMIT 8`),
    group("device"),
    group("lang"),
  ]);

  const read = (r: Record<string, unknown>): Totals => ({
    visitors: n(r.visitors), views: n(r.views), cart: n(r.cart), instagram: n(r.instagram),
  });
  const byDay = new Map(days.rows.map((r) => [String(r.day), r]));
  const keyed = (rows: Record<string, unknown>[]) => Object.fromEntries(rows.map((r) => [String(r.key), n(r.visitors)]));
  const firstDay = first.rows[0]?.day;
  return {
    from,
    to,
    totals: read(now.rows[0]),
    previous: firstDay && String(firstDay) <= before ? read(prev.rows[0]) : null,
    days: Array.from({ length }, (_, i) => {
      const day = addDays(from, i);
      const row = byDay.get(day);
      return { day, visitors: n(row?.visitors), views: n(row?.views) };
    }),
    products: products.rows.map((r) => ({ slug: String(r.slug), visitors: n(r.visitors), cart: n(r.cart) })),
    requests: requests.rows.map((r) => ({ slug: String(r.slug), size: String(r.size), visitors: n(r.visitors) })),
    sources: sources.rows.map((r) => ({ source: r.source === null ? null : String(r.source), visitors: n(r.visitors) })),
    devices: keyed(devices.rows),
    languages: keyed(languages.rows),
  };
}
