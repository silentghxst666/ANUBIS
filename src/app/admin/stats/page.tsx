import type { ReactNode } from "react";
import Link from "next/link";
import AdminHeader from "@/components/admin/AdminHeader";
import { requireAdmin } from "@/lib/admin-session";
import { getAllProducts } from "@/lib/products";
import { getStats, type Stats } from "@/lib/stats";

export const metadata = { title: "Статистика" };

const PERIODS = [7, 30, 90];
const number = new Intl.NumberFormat("ru-RU");
const dayMonth = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", timeZone: "UTC" });
const date = (day: string) => dayMonth.format(new Date(`${day}T00:00:00Z`)).replace(".", "");

const SOURCE_RU: Record<string, string> = {
  "instagram.com": "Instagram",
  "google.com": "Google",
  "google.kz": "Google",
  "ya.ru": "Яндекс",
  "yandex.ru": "Яндекс",
  "yandex.kz": "Яндекс",
  "t.me": "Telegram",
  telegram: "Telegram",
  tiktok: "TikTok",
  // QR codes in tools/print-kit
  tag: "QR на бирке",
  card: "QR на карточке",
  "web.telegram.org": "Telegram",
  "web.whatsapp.com": "WhatsApp",
  "facebook.com": "Facebook",
  "tiktok.com": "TikTok",
};

export default async function AdminStats({ searchParams }: PageProps<"/admin/stats">) {
  await requireAdmin();
  const asked = Number((await searchParams).days);
  const length = PERIODS.includes(asked) ? asked : 30;
  const [stats, products] = await Promise.all([getStats(length), getAllProducts()]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="sr-only">Статистика</h1>
      <AdminHeader active="stats" />
      {!stats ? (
        <p className="mt-8 text-sm text-muted">База данных не подключена, поэтому посещения не считаются.</p>
      ) : (
        <Report stats={stats} length={length} names={Object.fromEntries(products.map((p) => [p.slug, p.name.ru]))} />
      )}
    </div>
  );
}

function Report({ stats, length, names }: { stats: Stats; length: number; names: Record<string, string> }) {
  const { totals, previous } = stats;
  const sources = new Map<string, number>();
  for (const { source, visitors } of stats.sources) {
    const name = source === null ? "Напрямую или неизвестно" : (SOURCE_RU[source] ?? source);
    sources.set(name, (sources.get(name) ?? 0) + visitors);
  }

  return (
    <>
      <nav className="mt-8 flex gap-2" aria-label="Период">
        {PERIODS.map((p) => (
          <Link
            key={p}
            href={`/admin/stats?days=${p}`}
            aria-current={p === length ? "true" : undefined}
            className={`label border px-4 py-2 ${p === length ? "border-fg bg-fg text-bg" : "border-line text-muted hover:border-fg hover:text-fg"}`}
          >
            {p} дней
          </Link>
        ))}
      </nav>

      <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
        <Figure title="Посетители" value={totals.visitors} before={previous?.visitors} />
        <Figure title="Просмотры страниц" value={totals.views} before={previous?.views} />
        <Figure title="Добавили в корзину" value={totals.cart} before={previous?.cart} />
        <Figure title="Перешли в Instagram" value={totals.instagram} before={previous?.instagram} />
      </dl>

      {totals.visitors === 0 ? (
        <p className="mt-12 border-t border-line pt-8 text-muted">За этот период посещений ещё нет. Первые появятся здесь сразу.</p>
      ) : (
        <>
          <Days days={stats.days} />
          <div className="mt-16 grid gap-x-12 gap-y-12 lg:grid-cols-[61.8fr_38.2fr]">
            <Section title="Товары">
              {stats.products.length === 0 ? (
                <p className="text-sm text-muted">Страницы товаров пока не открывали.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-muted">
                    <tr className="border-b border-line">
                      <th className="pb-3 text-left font-normal">Название</th>
                      <th className="pb-3 pl-4 text-right font-normal">Смотрели</th>
                      <th className="pb-3 pl-4 text-right font-normal">В корзину</th>
                    </tr>
                  </thead>
                  <tbody className="tabular-nums">
                    {stats.products.map((p) => (
                      <tr key={p.slug} className="border-b border-line">
                        <td className="py-3">{names[p.slug] ?? p.slug}</td>
                        <td className="py-3 pl-4 text-right">{number.format(p.visitors)}</td>
                        <td className="py-3 pl-4 text-right">{number.format(p.cart)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Section>
            <Section title="Откуда пришли">
              <Shares rows={[...sources].sort((a, b) => b[1] - a[1])} total={totals.visitors} />
            </Section>
          </div>
          <div className="mt-16 max-w-2xl">
            <Section title="Спрашивали размер, которого нет">
              {stats.requests.length === 0 ? (
                <p className="text-sm text-muted">
                  Пока никто. Здесь появятся вещи и размеры, о которых написали в Instagram с кнопки на странице товара.
                </p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-muted">
                    <tr className="border-b border-line">
                      <th className="pb-3 text-left font-normal">Название</th>
                      <th className="pb-3 pl-4 text-right font-normal">Размер</th>
                      <th className="pb-3 pl-4 text-right font-normal">Человек</th>
                    </tr>
                  </thead>
                  <tbody className="tabular-nums">
                    {stats.requests.map((r) => (
                      <tr key={`${r.slug} ${r.size}`} className="border-b border-line">
                        <td className="py-3">{names[r.slug] ?? r.slug}</td>
                        <td className="py-3 pl-4 text-right">{r.size}</td>
                        <td className="py-3 pl-4 text-right">{number.format(r.visitors)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Section>
          </div>
          <p className="mt-12 text-sm text-muted">
            С телефона {percent(stats.devices.phone, totals.visitors)}, с компьютера{" "}
            {percent(stats.devices.computer, totals.visitors)}. На русском {percent(stats.languages.ru, totals.visitors)}, на
            английском {percent(stats.languages.en, totals.visitors)}.
          </p>
        </>
      )}

      <p className="mt-12 max-w-2xl border-t border-line pt-6 text-sm leading-relaxed text-muted">
        Дни считаются по времени Алматы. Человек, который зашёл в разные дни, считается каждый день отдельно. Роботы и ваши
        визиты, пока вы вошли в админку, не учитываются.
      </p>
    </>
  );
}

const percent = (part: number | undefined, total: number) => `${Math.round(((part ?? 0) / Math.max(total, 1)) * 100)}%`;

function Figure({ title, value, before }: { title: string; value: number; before?: number }) {
  const diff = before === undefined ? null : value - before;
  return (
    <div className="border-t border-fg pt-4">
      <dt className="text-sm text-muted">{title}</dt>
      <dd className="mt-2">
        <span className="font-display block text-5xl leading-none tabular-nums">{number.format(value)}</span>
        {diff !== null && (
          <span className="mt-3 block text-sm text-muted">
            {diff === 0 ? "Как в прошлый период" : `${diff > 0 ? "+" : "−"}${number.format(Math.abs(diff))} к прошлому периоду`}
          </span>
        )}
      </dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-6 text-lg font-medium">{title}</h2>
      {children}
    </section>
  );
}

/** Round axis top with at least two whole steps: 1 -> 2, 7 -> 8, 43 -> 50. */
function axisTop(max: number): number {
  const power = 10 ** Math.floor(Math.log10(Math.max(max, 1)));
  return Math.max(2, [1, 2, 4, 6, 8, 10].map((m) => m * power).find((v) => v >= max) ?? max);
}

function Days({ days }: { days: Stats["days"] }) {
  const top = axisTop(Math.max(...days.map((d) => d.visitors)));
  const every = days.length <= 7 ? 1 : days.length <= 30 ? 7 : 21;
  return (
    <section className="mt-16">
      <h2 className="mb-6 text-lg font-medium">Посетители по дням</h2>
      <div className="grid grid-cols-[2.5rem_1fr]">
        <div className="relative h-56 text-xs tabular-nums text-muted" aria-hidden>
          {[top, top / 2, 0].map((v, i) => (
            <span key={v} className="absolute right-3 -translate-y-1/2" style={{ top: `${i * 50}%` }}>
              {number.format(v)}
            </span>
          ))}
        </div>
        <div className="relative h-56" aria-hidden>
          {["0%", "50%", "100%"].map((y) => (
            <div key={y} className="absolute inset-x-0 border-t border-line" style={{ top: y }} />
          ))}
          <div className="relative flex h-full gap-0.5">
            {days.map((d, i) => (
              <div key={d.day} className="group relative flex h-full flex-1 items-end justify-center">
                <div
                  className="w-full max-w-6 rounded-t-[4px] bg-fg transition-opacity duration-150 group-hover:opacity-60"
                  style={{ height: `${(d.visitors / top) * 100}%` }}
                />
                <div
                  className={`pointer-events-none absolute top-0 z-10 hidden whitespace-nowrap border border-line bg-bg px-3 py-2 text-sm shadow-sm group-hover:block ${
                    i < days.length / 2 ? "left-full ml-1" : "right-full mr-1"
                  }`}
                >
                  <span className="block text-muted">{date(d.day)}</span>
                  <span className="block tabular-nums">Посетители: {number.format(d.visitors)}</span>
                  <span className="block tabular-nums">Просмотры: {number.format(d.views)}</span>
                </div>
                {(days.length - 1 - i) % every === 0 && (
                  <span
                    className={`absolute top-full mt-2 whitespace-nowrap text-xs text-muted ${
                      i === days.length - 1 && days.length > 7 ? "right-0" : ""
                    }`}
                  >
                    {date(d.day)}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      <details className="mt-12 text-sm">
        <summary className="w-fit cursor-pointer text-muted hover:text-fg">Показать таблицей</summary>
        <table className="mt-4 w-full max-w-md tabular-nums">
          <thead className="text-muted">
            <tr className="border-b border-line">
              <th className="pb-2 text-left font-normal">День</th>
              <th className="pb-2 text-right font-normal">Посетители</th>
              <th className="pb-2 text-right font-normal">Просмотры</th>
            </tr>
          </thead>
          <tbody>
            {[...days].reverse().map((d) => (
              <tr key={d.day} className="border-b border-line">
                <td className="py-2">{date(d.day)}</td>
                <td className="py-2 text-right">{number.format(d.visitors)}</td>
                <td className="py-2 text-right">{number.format(d.views)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

function Shares({ rows, total }: { rows: [string, number][]; total: number }) {
  return (
    <ul className="space-y-4 text-sm">
      {rows.map(([name, visitors]) => (
        <li key={name}>
          <div className="flex justify-between gap-4">
            <span className="min-w-0 break-words">{name}</span>
            <span className="tabular-nums">{number.format(visitors)}</span>
          </div>
          <div className="mt-2 h-1 bg-surface">
            <div className="h-full bg-fg" style={{ width: percent(visitors, total) }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
