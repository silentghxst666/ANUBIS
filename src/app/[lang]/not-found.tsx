import Link from "next/link";

// not-found.tsx receives no params, so it is bilingual rather than localized.
export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col items-start gap-6 px-4 py-32 sm:px-6">
      <p className="label text-muted">404</p>
      <h1 className="font-display text-4xl leading-[1.1] sm:text-6xl">
        Page not found
        <br />
        <span className="text-muted">Страница не найдена</span>
      </h1>
      <Link href="/" className="label inline-flex h-12 items-center bg-fg px-6 text-bg transition-colors duration-150 hover:bg-fg/85">
        ANUBIS
      </Link>
    </div>
  );
}
