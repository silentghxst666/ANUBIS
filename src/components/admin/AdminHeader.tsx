import Link from "next/link";
import { databaseMode } from "@/db";
import { logout } from "@/app/admin/actions";

const TABS = [
  { key: "products", href: "/admin", title: "Товары" },
  { key: "stats", href: "/admin/stats", title: "Статистика" },
] as const;

export default function AdminHeader({ active }: { active: (typeof TABS)[number]["key"] }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-6 border-b border-line">
      <div>
        <p className="font-display text-lg font-normal leading-none tracking-[0.08em]">ANUBIS</p>
        <nav className="mt-6 flex gap-6" aria-label="Разделы админки">
          {TABS.map((tab) => (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={tab.key === active ? "page" : undefined}
              className={`-mb-px border-b pb-4 text-lg font-medium ${
                tab.key === active ? "border-fg" : "border-transparent text-muted hover:text-fg"
              }`}
            >
              {tab.title}
            </Link>
          ))}
        </nav>
      </div>
      <div className="flex items-center gap-3 pb-4">
        <Link href="/" className="label mr-2 text-muted hover:text-fg" target="_blank">
          Открыть сайт
        </Link>
        <form action={logout}>
          <button className="label border border-line px-4 py-3 hover:border-fg">Выйти</button>
        </form>
        {databaseMode !== "none" && active === "products" && (
          <Link href="/admin/products/new" className="label border border-fg bg-fg px-5 py-3 text-bg hover:opacity-85">
            Новый товар
          </Link>
        )}
      </div>
    </header>
  );
}
