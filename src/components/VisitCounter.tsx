"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { track } from "@/lib/track";

/** Counts page views and taps on any Instagram link. Shown to the owner at /admin/stats. */
export default function VisitCounter() {
  const pathname = usePathname();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (last.current === pathname) return;
    // Where the visitor came from is only known on the first page they open.
    track("view", { referrer: last.current === null ? document.referrer : "" });
    last.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest("a") : null;
      if (link && /^(www\.instagram\.com|ig\.me)$/.test(link.hostname)) track("instagram");
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}
