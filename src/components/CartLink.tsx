"use client";

import Link from "next/link";
import { useCart } from "@/lib/cart";

export default function CartLink({ href, label }: { href: string; label: string }) {
  const count = useCart().reduce((n, i) => n + i.qty, 0);
  return (
    <Link href={href} className="label whitespace-nowrap transition-colors duration-150 hover:text-muted">
      {label}{" "}
      {count > 0 && <span className="ml-0.5 tabular-nums">{count}</span>}
    </Link>
  );
}
