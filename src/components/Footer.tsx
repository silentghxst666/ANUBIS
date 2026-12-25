import type { Dictionary } from "@/i18n/dictionaries/en";
import { INSTAGRAM_PROFILE_URL } from "@/lib/contact";

export default function Footer({ dict }: { dict: Dictionary }) {
  return (
    <footer data-scheme="ink" className="overflow-hidden border-t border-line bg-bg text-fg">
      <div className="mx-auto max-w-7xl px-4 pb-8 pt-12 sm:px-6">
        <div className="label flex flex-col gap-3 text-muted sm:flex-row sm:justify-between">
          <span className="text-fg">{dict.footer.tagline}</span>
          <a
            href={INSTAGRAM_PROFILE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-fg transition-colors duration-150 hover:text-muted"
          >
            {dict.footer.instagram}
          </a>
          <span>{dict.footer.city}</span>
          <span>© {new Date().getFullYear()} ANUBIS</span>
        </div>
        {/* The wordmark spans the full column at every width. Its line box is taller than the letters
            and overlaps the links above, so it must not take clicks. */}
        <div className="@container pointer-events-none mt-16 sm:mt-24">
          <p aria-label="ANUBIS" className="font-display whitespace-nowrap -ml-[0.031em] text-[29.2cqw] leading-[0.8]">
            ANUBIS
          </p>
        </div>
      </div>
    </footer>
  );
}
