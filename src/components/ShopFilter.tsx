"use client";

import { useSearchParams } from "next/navigation";
import ShopView, { type ShopViewProps } from "./ShopView";

/** Shows only the category named in the address (?c=…), without asking the server again. */
export default function ShopFilter(props: Omit<ShopViewProps, "active">) {
  const wanted = useSearchParams().get("c");
  return <ShopView {...props} active={props.tabs.find((t) => t.id && t.id === wanted)?.id} />;
}
