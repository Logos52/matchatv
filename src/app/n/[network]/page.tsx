import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { NetworkIcon } from "@/components/matcha/network-icon";
import { NetworkCard, OnNow, ShowTile, networkFacts } from "@/components/matcha/parts";
import { gridClass, headerGapClass, mutedTextClass, pillClass, sectionTitleClass } from "@/components/ui";
import { videos } from "@/lib/format";
import { getNetwork } from "@/lib/matcha/store";
import { networkHref, viewHref } from "@/lib/matcha/views";

export const dynamic = "force-dynamic";

/** Videos added by each "Show more". */
const STEP = 48;

export async function generateMetadata({ params }: PageProps<"/n/[network]">): Promise<Metadata> {
  const item = getNetwork((await params).network);
  return item ? { title: item.network.name, description: item.network.about || undefined } : { title: "Not found" };
}

/** One network: its lineup of shows first, then every video on it, the shows taking turns, a page at a time. */
export default async function NetworkPage({ params, searchParams }: PageProps<"/n/[network]">) {
  const item = getNetwork((await params).network);
  if (!item) notFound();
  const { network, tier, shows, cards } = item;
  const asked = Number((await searchParams).n);
  const shown = Math.min(cards.length, Number.isFinite(asked) && asked > STEP ? Math.floor(asked) : STEP);
  return (
    <div>
      <header className={headerGapClass}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h1 className="inline-flex min-w-0 items-center gap-3 text-[36px] font-bold leading-[44px] tracking-[-0.01em] text-balance wrap-anywhere">
            <NetworkIcon network={network} size={30} />
            {network.name}
          </h1>
          <OnNow item={item} />
        </div>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          <Link href={viewHref("networks", { tier: tier.id })} prefetch={false} className="hover:underline">
            {tier.name}
          </Link>
          {network.about ? `. ${network.about}` : ""}
          <span className="mt-1 block text-xs">{networkFacts(item).join(", ")}</span>
        </p>
      </header>

      <section aria-labelledby="lineup">
        <h2 id="lineup" className={`${sectionTitleClass} mb-4`}>
          Shows
        </h2>
        {shows.length ? (
          <ul className="flex flex-wrap gap-x-4 gap-y-8">
            {shows.map((show) => (
              <ShowTile key={show.id} show={show} network={network} />
            ))}
          </ul>
        ) : (
          <p className={mutedTextClass}>No shows yet. A show file in shows/{network.id}/ puts one here.</p>
        )}
      </section>

      {cards.length ? (
        <section aria-labelledby="all-videos" className="mt-10 border-t border-line pt-6">
          <h2 id="all-videos" className={`${sectionTitleClass} mb-4`}>
            All videos
          </h2>
          <ul className={gridClass}>
            {cards.slice(0, shown).map((card) => (
              <li key={card.vid} className="min-w-0">
                <NetworkCard item={item} card={card} />
              </li>
            ))}
          </ul>
          {shown < cards.length ? (
            <div className="mt-10 flex flex-col items-center gap-3">
              <p className="text-xs text-muted">{`Showing ${shown.toLocaleString("en-US")} of ${videos(cards.length)}`}</p>
              <Link href={`${networkHref(network.id)}?n=${shown + STEP}`} prefetch={false} scroll={false} className={pillClass}>
                Show more
              </Link>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
