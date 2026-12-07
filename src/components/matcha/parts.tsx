import Link from "next/link";

import { ShelfScroller } from "@/components/shelf-scroller";
import { mutedTextClass, sectionTitleClass, tileWidth } from "@/components/ui";
import { VideoCard, WatchFrom } from "@/components/video-card";
import { videos } from "@/lib/format";
import { networkColor } from "@/lib/matcha/look";
import type { Network } from "@/lib/matcha/schema";
import type { ResolvedNetwork, ResolvedShow } from "@/lib/matcha/select";
import { fromShow, languageName, networkHref, showHref } from "@/lib/matcha/views";
import type { FeedCard } from "@/lib/types";

import { NetworkIcon } from "./network-icon";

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

/** The 7px dot before "On now". */
export function OnNowDot() {
  return <span aria-hidden className="inline-block size-[7px] shrink-0 rounded-full bg-brand" />;
}

/**
 * "On now" and the show of the network's first video, linking to that video. It is a label for what
 * plays first, not a schedule.
 */
export function OnNow({ item }: { item: ResolvedNetwork }) {
  const first = item.cards[0];
  const show = first ? item.showOf.get(first.vid) : undefined;
  if (!first || !show) return null;
  return (
    <Link href={`/watch/${first.vid}?${fromShow(item.network.id, show.id)}`} prefetch={false} className="inline-flex min-w-0 items-center gap-1.5 text-[13px] leading-5 text-primary hover:underline">
      <OnNowDot />
      <span className="truncate">{`On now: ${show.title}`}</span>
    </Link>
  );
}

/** A network's icon and name, for a line above a video's title or a list of networks. */
export function NetworkLabel({ network, size = 18 }: { network: Network; size?: number }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <NetworkIcon network={network} size={size} />
      <span className="truncate">{network.name}</span>
    </span>
  );
}

/**
 * A show as one card in its network's colour: the network's icon top left and the show's name bottom
 * left, and under the card how much is in it. No thumbnail. A library playlist opens its own playlist
 * page. Every other show opens its page on the network.
 */
export function ShowTile({ show, network, className = tileWidth }: { show: ResolvedShow; network: Network; className?: string }) {
  return (
    <li className={className}>
      <Link href={show.playlist ? `/p/${show.id}` : showHref(network.id, show.id)} prefetch={false} className="press block rounded-lg">
        <div data-net={networkColor(network)} className="flex aspect-video flex-col justify-between overflow-hidden rounded-lg bg-(--net-card) p-2.5 text-(--net-on)">
          <NetworkIcon network={network} size={16} current />
          <h3 className="line-clamp-2 wrap-anywhere text-[19px] font-bold leading-[1.15] tracking-[-0.01em]">{show.title}</h3>
        </div>
        <p className="mt-1.5 text-xs text-muted">{showFacts(show)}</p>
      </Link>
    </li>
  );
}

/** The video after the one on now, as a tile at the end of a network's shelf: its thumbnail and "Up next on" the network. */
function UpNextTile({ item, card }: { item: ResolvedNetwork; card: FeedCard }) {
  const from = fromShow(item.network.id, item.showOf.get(card.vid)?.id ?? "");
  return (
    <li className={tileWidth}>
      <Link href={`/watch/${card.vid}?${from}`} prefetch={false} aria-label={`Up next on ${item.network.name}: ${card.title}`} className="press block rounded-lg">
        <div className="aspect-video overflow-hidden rounded-lg bg-surface">
          {/* eslint-disable-next-line @next/next/no-img-element -- remote ytimg thumbnails */}
          <img src={`https://i.ytimg.com/vi/${card.vid}/hqdefault.jpg`} alt="" width={480} height={360} loading="lazy" decoding="async" className="size-full object-cover" />
        </div>
        <p className="mt-1.5 text-xs text-muted">{`Up next on ${item.network.name}`}</p>
      </Link>
    </li>
  );
}

const SHELF = 12;

/** A network's lineup as a shelf: its first shows in order, then the video that is up next. */
export function Lineup({ item }: { item: ResolvedNetwork }) {
  if (!item.shows.length) return <p className={mutedTextClass}>No shows yet</p>;
  const next = item.cards[1];
  return (
    <ShelfScroller>
      {item.shows.slice(0, SHELF).map((show) => (
        <ShowTile key={show.id} show={show} network={item.network} />
      ))}
      {next ? <UpNextTile item={item} card={next} /> : null}
    </ShelfScroller>
  );
}

/**
 * The heading of a network wherever it is shown as a section: its icon and name, what is on now, then
 * one line about it, its facts, and the way in.
 */
export function NetworkHead({ item }: { item: ResolvedNetwork }) {
  const { network } = item;
  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="min-w-0">
          <Link href={networkHref(network.id)} prefetch={false} className="inline-flex max-w-full items-center gap-2.5 text-2xl font-bold leading-[30px] tracking-[-0.01em] hover:text-primary">
            <NetworkIcon network={network} size={22} />
            <span className="min-w-0 wrap-anywhere">{network.name}</span>
          </Link>
        </h2>
        <OnNow item={item} />
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        {network.about ? <p className={mutedTextClass}>{network.about}</p> : null}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <p className="text-xs text-muted">{networkFacts(item).join(", ")}</p>
          <Link href={networkHref(network.id)} prefetch={false} className={linkClass}>
            Open
          </Link>
        </div>
      </div>
    </div>
  );
}

export function networkAnchor(network: Network): string {
  return `network-${network.id}`;
}
