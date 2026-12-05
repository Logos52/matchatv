import Link from "next/link";

import { ShelfScroller } from "@/components/shelf-scroller";
import { mutedTextClass, sectionTitleClass, tileWidth } from "@/components/ui";
import { VideoCard, WatchFrom } from "@/components/video-card";
import { videos } from "@/lib/format";
import type { Network } from "@/lib/matcha/schema";
import type { ResolvedNetwork, ResolvedShow } from "@/lib/matcha/select";
import { fromShow, languageName, networkHref, showHref } from "@/lib/matcha/views";
import type { FeedCard } from "@/lib/types";

export const linkClass = "text-sm text-primary hover:underline";

const FILL_LABEL = { hand: "Picked by hand", ai: "Filled by AI", both: "Picked by hand, filled by AI" } as const;

const count = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** The small line of facts next to a network's name. */
export function networkFacts({ network, cards, shows }: ResolvedNetwork): string[] {
  const facts = [count(shows.length, "show", "shows"), videos(cards.length)];
  if (network.fill) facts.push(FILL_LABEL[network.fill]);
  if (network.language) facts.push(languageName(network.language));
  if (network.reader) facts.push("Reader on");
  return facts;
}

/** How much is in a show: a series counts episodes and seasons, a creator counts videos. */
export function showFacts(show: ResolvedShow): string {
  if (show.kind !== "series") return videos(show.cards.length);
  const episodes = count(show.cards.length, "episode", "episodes");
  return show.seasons.length > 1 ? `${show.seasons.length} seasons, ${episodes}` : episodes;
}

/** `href` makes the title a link and adds a short link on the right, both to the same place. */
export function SectionHead({ title, about, aside, href, hrefLabel }: { title: string; about?: string; aside?: string; href?: string; hrefLabel?: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
      <div className="min-w-0">
        <h2 className={sectionTitleClass}>
          {href ? (
            <Link href={href} prefetch={false} className="hover:text-primary">
              {title}
            </Link>
          ) : (
            title
          )}
        </h2>
        {about ? <p className={mutedTextClass}>{about}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {aside ? <p className="text-xs text-muted">{aside}</p> : null}
        {href ? (
          <Link href={href} prefetch={false} className={linkClass}>
            {hrefLabel ?? "See all"}
          </Link>
        ) : null}
      </div>
    </div>
  );
}

/** Videos that all belong to one show, as a shelf. Each opens knowing the show it came from. */
export function CardRow({ items, network, show }: { items: FeedCard[]; network: string; show: string }) {
  return (
    <WatchFrom query={fromShow(network, show)}>
      <ShelfScroller>
        {items.map((item) => (
          <li key={item.vid} className={tileWidth}>
            <VideoCard item={item} />
          </li>
        ))}
      </ShelfScroller>
    </WatchFrom>
  );
}

/** One video of a network, opened knowing the show it sits under there. */
export function NetworkCard({ item, card, priority = false }: { item: ResolvedNetwork; card: FeedCard; priority?: boolean }) {
  return (
    <WatchFrom query={fromShow(item.network.id, item.showOf.get(card.vid)?.id ?? "")}>
      <VideoCard item={card} priority={priority} />
    </WatchFrom>
  );
}

/**
 * A show as one tile: a picture from its first video, its title, and how much is in it. A library
 * playlist opens its own playlist page. Every other show opens its page on the network.
 */
export function ShowTile({ show, network }: { show: ResolvedShow; network: string }) {
  const first = show.cards[0];
  return (
    <li className={tileWidth}>
      <Link href={show.playlist ? `/p/${show.id}` : showHref(network, show.id)} prefetch={false} className="press block rounded-xl">
        <div className="relative aspect-video overflow-hidden rounded-xl bg-surface">
          {/* eslint-disable-next-line @next/next/no-img-element -- remote ytimg thumbnails */}
          {first ? <img src={`https://i.ytimg.com/vi/${first.vid}/hqdefault.jpg`} alt="" width={480} height={360} loading="lazy" decoding="async" className="size-full object-cover" /> : null}
        </div>
        <h3 className="mt-3 line-clamp-2 wrap-anywhere text-base font-medium leading-[22px]">{show.title}</h3>
        <p className="mt-1 text-sm text-muted">{showFacts(show)}</p>
      </Link>
    </li>
  );
}

const SHELF = 12;

/** A network's lineup as a shelf: its first shows, in order. */
export function Lineup({ item }: { item: ResolvedNetwork }) {
  if (!item.shows.length) return <p className={mutedTextClass}>No shows yet</p>;
  return (
    <ShelfScroller>
      {item.shows.slice(0, SHELF).map((show) => (
        <ShowTile key={show.id} show={show} network={item.network.id} />
      ))}
    </ShelfScroller>
  );
}

/** The heading of a network wherever it is shown as a section: name, one line about it, facts, and the way in. */
export function NetworkHead({ item }: { item: ResolvedNetwork }) {
  return <SectionHead title={item.network.name} about={item.network.about} aside={networkFacts(item).join(", ")} href={networkHref(item.network.id)} hrefLabel="Open" />;
}

export function networkAnchor(network: Network): string {
  return `network-${network.id}`;
}
