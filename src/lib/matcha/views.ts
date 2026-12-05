// The views of the home and the "group by and layout" builder. Pure.

import type { FeedCard } from "@/lib/types";

import type { ResolvedNetwork, ResolvedShow } from "./select";

/**
 * `tiered` views are built from the networks, so a tier narrows them. The others show the public
 * library as it is (they were separate pages in HTube) and have no tiers to narrow by.
 */
export const VIEWS = [
  { id: "modes", label: "Modes", tiered: true },
  { id: "networks", label: "Networks", tiered: true },
  { id: "feed", label: "Feed", tiered: false },
  { id: "trending", label: "Trending", tiered: false },
  { id: "topics", label: "Topics", tiered: false },
  { id: "playlists", label: "Playlists", tiered: false },
  { id: "subscriptions", label: "Subscriptions", tiered: false },
  { id: "custom", label: "Custom", tiered: true },
] as const;
export type ViewId = (typeof VIEWS)[number]["id"];
export const START_VIEW: ViewId = "modes";
export const isView = (value: string): value is ViewId => VIEWS.some((view) => view.id === value);
export const isTiered = (view: ViewId): boolean => VIEWS.some((item) => item.id === view && item.tiered);

/** The view a path shows, or null when the path is not the home. */
export function viewAt(pathname: string): ViewId | null {
  if (pathname === "/") return START_VIEW;
  const id = pathname.startsWith("/v/") ? pathname.slice(3) : "";
  return isView(id) ? id : null;
}

export const GROUPS = [
  { id: "tier", label: "Tier" },
  { id: "network", label: "Network" },
  { id: "show", label: "Show" },
  { id: "type", label: "Type" },
  { id: "language", label: "Language" },
  { id: "none", label: "Nothing" },
] as const;
export const LAYOUTS = [
  { id: "rows", label: "Rows" },
  { id: "list", label: "List" },
  { id: "grid", label: "Grid" },
] as const;
export type GroupId = (typeof GROUPS)[number]["id"];
export type LayoutId = (typeof LAYOUTS)[number]["id"];
export const asGroup = (value: string | undefined): GroupId => GROUPS.find((group) => group.id === value)?.id ?? "network";
export const asLayout = (value: string | undefined): LayoutId => LAYOUTS.find((layout) => layout.id === value)?.id ?? "rows";

type Query = Record<string, string | undefined>;

/** Link to a view. The start view lives at "/", the rest under "/v/". Empty values are left out. */
export function viewHref(view: ViewId, query: Query = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) params.set(key, value);
  const text = params.toString();
  return `${view === START_VIEW ? "/" : `/v/${view}`}${text ? `?${text}` : ""}`;
}

/** One video with everything it can be grouped by, and the network and show it was taken from. */
export type Entry = { card: FeedCard; networkId: string; network: string; showId: string; show: string; tier: string; type: string; language: string };

const languageNames = new Intl.DisplayNames(["en"], { type: "language" });

export function languageName(code: string | undefined): string {
  if (!code) return "Not set";
  try {
    return languageNames.of(code) ?? code;
  } catch {
    return code;
  }
}

export const typeName = (type: string): string => (type ? type[0].toUpperCase() + type.slice(1) : "Other");

/** When the groups are shows: how many shows each network brings, and how many videos each show. */
const SHOWS_EACH = 2;
const VIDEOS_EACH = 6;

/**
 * The videos the builder works with, each labelled with what it can be grouped by. Normally the first
 * few of every network, where the shows take turns. Grouped by show that would give one video per
 * show, so then it is the first few videos of each network's leading shows.
 */
export function entriesOf(networks: readonly ResolvedNetwork[], perNetwork: number, by: GroupId = "network"): Entry[] {
  const entry = ({ network, tier }: ResolvedNetwork, card: FeedCard, show: ResolvedShow | undefined): Entry => ({
    card,
    networkId: network.id,
    network: network.name,
    showId: show?.id ?? "",
    show: show?.title ?? "",
    tier: tier.name,
    type: typeName(card.contentType),
    language: languageName(network.language),
  });
  if (by === "show") {
    return networks.flatMap((item) =>
      item.shows
        .filter((show) => !show.specials)
        .slice(0, SHOWS_EACH)
        .flatMap((show) => show.cards.slice(0, VIDEOS_EACH).map((card) => entry(item, card, show))),
    );
  }
  return networks.flatMap((item) => item.cards.slice(0, perNetwork).map((card) => entry(item, card, item.showOf.get(card.vid))));
}

/**
 * Groups keep the order they first appear in. A video on two networks shows under both when grouping
 * by tier, network or show. Under any other grouping it shows once.
 */
export function groupEntries(entries: readonly Entry[], by: GroupId): { name: string; items: Entry[] }[] {
  const perPlace = by === "network" || by === "tier" || by === "show";
  const seen = new Set<string>();
  const groups = new Map<string, Entry[]>();
  for (const entry of entries) {
    // A creator can have a show on two networks. Those are two shows, so the network is part of the name.
    const name = by === "none" ? "Everything" : by === "show" ? `${entry.show} on ${entry.network}` : entry[by];
    const key = perPlace ? `${name}\n${entry.card.vid}` : entry.card.vid;
    if (seen.has(key)) continue;
    seen.add(key);
    const list = groups.get(name);
    if (list) list.push(entry);
    else groups.set(name, [entry]);
  }
  return [...groups].map(([name, items]) => ({ name, items }));
}

export function recipe(layout: LayoutId, group: GroupId): string {
  const name = LAYOUTS.find((item) => item.id === layout)?.label ?? "";
  return group === "none" ? `${name}, no groups` : `${name} by ${group}`;
}

/** Combinations that already exist as a named view. */
export function sameAs(layout: LayoutId, group: GroupId): { label: string; view: ViewId } | null {
  if (layout === "rows" && group === "network") return { label: "Close to the Networks view", view: "networks" };
  if (layout === "rows" && group === "tier") return { label: "Close to the Modes view", view: "modes" };
  if (layout === "grid" && group === "none") return { label: "Close to the Feed view", view: "feed" };
  return null;
}

/** A network's own page: its lineup of shows, then its videos. */
export function networkHref(id: string): string {
  return `/n/${id}`;
}

/** A show's page on its network. */
export function showHref(network: string, show: string): string {
  return `/n/${network}/${show}`;
}

/**
 * What a link to a video carries when it is opened from a show: `on=<network>/<show>`. The watch page
 * reads it back with `cameFrom`, to show the show beside the player and play on in it.
 */
export function fromShow(network: string, show: string): string {
  return `on=${encodeURIComponent(network)}/${encodeURIComponent(show)}`;
}

export function cameFrom(value: string | undefined): { network?: string; show?: string } {
  if (!value) return {};
  const [network, show] = value.split("/");
  return network && show ? { network, show } : {};
}

/** The creator's page on YouTube, from a handle ("@name") or a channel id ("UC..."). Anything else gives no link. */
export function youtubeHref(value: string): string | null {
  if (/^@[\w.-]{3,30}$/.test(value)) return `https://www.youtube.com/${value}`;
  if (/^UC[\w-]{22}$/.test(value)) return `https://www.youtube.com/channel/${value}`;
  return null;
}
