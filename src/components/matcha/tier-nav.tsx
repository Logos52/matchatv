"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { isTiered, viewAt } from "@/lib/matcha/views";

export type TierLink = { id: string; name: string };

const linkClass =
  "press flex h-10 shrink-0 items-center rounded-lg px-2.5 text-[15px] text-muted hover:text-foreground aria-[current=page]:font-semibold aria-[current=page]:text-foreground";

/**
 * Home plus one link per tier. On a view built from the networks, a tier link keeps the view and
 * narrows it. Anywhere else (a view of the public library, a watch page) it opens the start view
 * narrowed to that tier, because there is nothing there for a tier to narrow.
 */
export function TierNav({ tiers, className = "" }: { tiers: TierLink[]; className?: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const view = viewAt(pathname);
  const onHome = view !== null;
  const stay = view !== null && isTiered(view);
  const current = stay ? params.get("tier") : null;
  const hrefFor = (tier?: string) => {
    const next = new URLSearchParams(stay ? params.toString() : "");
    next.delete("tier");
    if (tier) next.set("tier", tier);
    const text = next.toString();
    return `${stay ? pathname : "/"}${text ? `?${text}` : ""}`;
  };
  return (
    <nav aria-label="Tiers" className={`no-scrollbar items-center gap-1 overflow-x-auto ${className}`}>
      <Link href={hrefFor()} aria-current={onHome && !current ? "page" : undefined} className={linkClass}>
        Home
      </Link>
      {tiers.map((tier) => (
        <Link key={tier.id} href={hrefFor(tier.id)} aria-current={current === tier.id ? "page" : undefined} className={linkClass}>
          {tier.name}
        </Link>
      ))}
    </nav>
  );
}
