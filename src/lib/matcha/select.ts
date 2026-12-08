// Turns network and show files into what the pages show. Pure: libraries are passed in.

import type { Card, FeedCard, Playlist } from "@/lib/types";

import type { KeepOut } from "./keep-out";
import type { ItemVideo, Network, Order, SelectRule, Show, ShowKind, Tier } from "./schema";

export type Library = {
  name: string;
  cards: Card[];
  byId: Map<string, Card>;
  /** Category id to its area id, for the "area" key in a select rule. */
  areaOf: (category: string) => string | undefined;
  playlists: Playlist[];
};

export type ResolvedShow = {
  id: string;
  title: string;
  about: string;
  kind: ShowKind;
  /** The creator's name. Empty for a series that names none. */
  creator: string;
  /** The creator's YouTube handle or id, when a show file gives one. */
  youtube: string;
  /** The creator's page in the library, when every video of the show is by one creator the library knows. */
  creatorSlug: string;
  /** A library playlist, which has its own page at /p/<id>. */
  playlist: boolean;
  /** The show that gathers creators with too few videos on the network to carry a show of their own. */
  specials: boolean;
  /** A creator show has one season with no title. */
  seasons: { title: string; cards: FeedCard[] }[];
  /** Every video of the show, in playing order. */
  cards: FeedCard[];
};

export type ResolvedNetwork = {
  network: Network;
  tier: Tier;
  /** The lineup, in order. */
  shows: ResolvedShow[];
  /** Every video once. The shows take turns, so no single show fills the front of the list. */
  cards: FeedCard[];
  /** Video id to the show it sits under on this network. */
  showOf: Map<string, ResolvedShow>;
};

/** A creator needs this many videos on a network to carry a show there. With fewer, their videos go to Specials. */
export const SHOW_MINIMUM = 3;
export const SPECIALS_ID = "specials";

const asList = (value: string | string[] | undefined): string[] => (value === undefined ? [] : Array.isArray(value) ? value : [value]);

/**
 * Every key in the rule must match. A list of values means any one of them. `area` and `topic` look
 * only at the video's main topic, its first category, so a video lands on one topic network, not on
 * every network one of its side topics touches.
 */
export function matches(card: Card, rule: SelectRule, areaOf: Library["areaOf"]): boolean {
  const fields = card as unknown as Record<string, unknown>;
  for (const [key, want] of Object.entries(rule)) {
    if (key === "library" || key === "playlists") continue;
    const wanted = asList(want);
    if (key === "area" || key === "topic") {
      const main = card.categories?.[0];
      if (!main || !wanted.includes(key === "area" ? (areaOf(main) ?? "") : main)) return false;
      continue;
    }
    const have = fields[key];
    const values = Array.isArray(have) ? have.map(String) : have === undefined || have === null ? [] : [String(have)];
    if (!values.some((value) => wanted.includes(value))) return false;
  }
  return true;
}

/** A video listed in a show file that no library knows: the entry itself carries what the card shows. */
export function stubCard(video: ItemVideo, creator = ""): Card {
  return {
    vid: video.vid,
    shard: "",
    title: video.title ?? video.vid,
    channel: video.creator ?? creator,
    channelSlug: "",
    contentType: video.type ?? "",
    level: "",
    shelfLife: "evergreen",
    primaryTopic: "",
    tags: [],
    categories: [],
    score: 0,
    recommenders: 0,
    recMonths: 0,
    strongRecs: 0,
    mentions: 0,
    firstYear: 0,
    lastYear: 0,
    whyHn: "",
    summary: video.note ?? "",
    quote: null,
  };
}

function cardFor(video: ItemVideo, libraries: readonly Library[], creator: string): FeedCard {
  let card: Card | undefined;
  for (const library of libraries) {
    card = library.byId.get(video.vid);
    if (card) break;
  }
  const base = card ?? stubCard(video, creator);
  return video.why ? { ...base, reason: video.why } : base;
}

/** A show id for a creator the library gives no slug for. */
export function slugOf(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return slug || "creator";
}

function inOrder(cards: FeedCard[], order: Order, levels: ReadonlyMap<string, number>): FeedCard[] {
  if (order === "ranked") return cards.toSorted((a, b) => b.score - a.score);
  if (order === "easiest") {
    return cards.toSorted((a, b) => {
      const x = levels.get(a.vid);
      const y = levels.get(b.vid);
      if (x === undefined || y === undefined) return x === y ? 0 : x === undefined ? 1 : -1;
      return x - y;
    });
  }
  return cards;
}

type KeptOutSets = Pick<KeepOut, "slugs" | "handles">;
const NONE: KeptOutSets = { slugs: new Set(), handles: new Set() };

/** A video by a creator on the keep-out list. A video no library knows is matched by its creator's name. */
export function isKeptOut(card: Pick<Card, "channel" | "channelSlug">, keepOut: KeptOutSets): boolean {
  if (!keepOut.slugs.size) return false;
  if (card.channelSlug) return keepOut.slugs.has(card.channelSlug);
  return card.channel ? keepOut.slugs.has(slugOf(card.channel)) : false;
}

/** A show file written for a creator on the keep-out list: same id as a listed slug, or same YouTube handle. */
export function isKeptOutShow(show: Pick<Show, "id" | "youtube">, keepOut: KeptOutSets): boolean {
  return keepOut.slugs.has(show.id) || (!!show.youtube && keepOut.handles.has(show.youtube.toLowerCase()));
}

/** The library page of the one creator behind these videos, or "" when they are by several or by none it knows. */
function oneCreator(cards: readonly FeedCard[]): string {
  const slug = cards[0]?.channelSlug ?? "";
  return slug && cards.every((card) => card.channelSlug === slug) ? slug : "";
}

type Draft = Omit<ResolvedShow, "cards" | "creatorSlug">;

const finish = (draft: Draft): ResolvedShow => {
  const cards = draft.seasons.flatMap((season) => season.cards);
  // Specials gathers many creators by design, so it never stands for one, even when one is all it holds.
  return { ...draft, cards, creatorSlug: draft.specials ? "" : oneCreator(cards) };
};

/**
 * One network with its lineup. Shows come from three places, in this order: the show files written
 * for it, then the creators its own `select` rules pull from a library (one show per creator), then
 * library playlists. Creators with too few videos share the Specials show, which comes last.
 * Nothing by a creator on the keep-out list gets in, from any of the three.
 */
export function resolveNetwork(
  network: Network,
  tier: Tier,
  files: readonly Show[],
  libraries: ReadonlyMap<string, Library>,
  levels: ReadonlyMap<string, number> = new Map(),
  keepOut: KeptOutSets = NONE,
): ResolvedNetwork {
  const all = [...libraries.values()];
  const banned = new Set((network.excluded ?? []).map((entry) => entry.vid));
  const drafts: Draft[] = [];
  const claimed = new Set<string>();
  /** What each show file keeps out of its own show. */
  const keptOut = new Map<string, Set<string>>();

  // 1. Show files.
  const ordered = files.filter((file) => !isKeptOutShow(file, keepOut)).toSorted((a, b) => (a.position ?? 100) - (b.position ?? 100) || a.title.localeCompare(b.title));
  for (const file of ordered) {
    const out = new Set([...banned, ...(file.excluded ?? []).map((entry) => entry.vid)]);
    const creator = file.creator ?? (file.kind === "creator" ? file.title : "");
    const seen = new Set<string>();
    const take = (videos: readonly ItemVideo[]): FeedCard[] =>
      videos.flatMap((video) => {
        if (out.has(video.vid) || seen.has(video.vid)) return [];
        const card = cardFor(video, all, creator);
        if (isKeptOut(card, keepOut)) return [];
        seen.add(video.vid);
        return [card];
      });
    const seasons = (file.seasons ?? []).map((season) => ({ title: season.title, cards: take(season.episodes) }));
    const listed = take(file.videos ?? []);
    const picked: FeedCard[] = [];
    for (const rule of file.select ?? []) {
      const library = libraries.get(rule.library);
      if (!library) continue;
      for (const card of library.cards) {
        if (out.has(card.vid) || seen.has(card.vid) || isKeptOut(card, keepOut) || !matches(card, rule, library.areaOf)) continue;
        seen.add(card.vid);
        picked.push(card);
      }
    }
    // Listed videos keep the order they were written in. What a rule pulls from a library is ranked.
    const order = file.order ?? network.order ?? "listed";
    const loose = order === "listed" ? [...listed, ...inOrder(picked, "ranked", levels)] : inOrder([...listed, ...picked], order, levels);
    if (loose.length || !seasons.length) seasons.push({ title: seasons.length ? "More" : "", cards: loose });
    for (const vid of seen) claimed.add(vid);
    keptOut.set(file.id, out);
    drafts.push({
      id: file.id,
      title: file.title,
      about: file.about ?? "",
      kind: file.kind,
      creator,
      youtube: file.youtube ?? "",
      playlist: false,
      specials: false,
      seasons,
    });
  }

  // 2. What the network's own rules pull from a library, one show per creator.
  const pool: Card[] = [];
  const pooled = new Set<string>();
  const playlists: Draft[] = [];
  for (const rule of network.select ?? []) {
    const library = libraries.get(rule.library);
    if (!library) continue;
    if (rule.playlists !== undefined) {
      const wanted = rule.playlists === "all" ? null : new Set(rule.playlists);
      for (const playlist of library.playlists) {
        if ((wanted && !wanted.has(playlist.slug)) || drafts.some((draft) => draft.id === playlist.slug) || playlists.some((draft) => draft.id === playlist.slug)) continue;
        const listed = playlist.items.map((item) => library.byId.get(item.vid)).filter((card): card is Card => !!card && !banned.has(card.vid));
        const cards = listed.filter((card) => !isKeptOut(card, keepOut));
        // A playlist made only of kept-out videos leaves no show behind.
        if (listed.length && !cards.length) continue;
        playlists.push({ id: playlist.slug, title: playlist.title, about: playlist.pitch ?? "", kind: "series", creator: "", youtube: "", playlist: true, specials: false, seasons: [{ title: "", cards }] });
      }
      continue;
    }
    for (const card of library.cards) {
      if (banned.has(card.vid) || claimed.has(card.vid) || pooled.has(card.vid) || isKeptOut(card, keepOut) || !matches(card, rule, library.areaOf)) continue;
      pooled.add(card.vid);
      pool.push(card);
    }
  }
  const order = network.order ?? "ranked";
  const byCreator = new Map<string, Card[]>();
  for (const card of pool) {
    const key = card.channelSlug || slugOf(card.channel);
    const list = byCreator.get(key);
    if (list) list.push(card);
    else byCreator.set(key, [card]);
  }
  const creators: Draft[] = [];
  const specials: Card[] = [];
  for (const [id, cards] of byCreator) {
    const written = drafts.find((draft) => draft.id === id);
    if (written) {
      // A show file for this creator already exists. The library's videos join it, after what the file
      // lists, except the ones that file keeps out.
      const out = keptOut.get(id);
      written.seasons[written.seasons.length - 1].cards.push(...inOrder(cards.filter((card) => !out?.has(card.vid)), order, levels));
    } else if (cards.length >= SHOW_MINIMUM && id !== SPECIALS_ID) {
      creators.push({ id, title: cards[0].channel, about: "", kind: "creator", creator: cards[0].channel, youtube: "", playlist: false, specials: false, seasons: [{ title: "", cards: inOrder(cards, order, levels) }] });
    } else specials.push(...cards);
  }
  creators.sort((a, b) => b.seasons[0].cards.length - a.seasons[0].cards.length || a.title.localeCompare(b.title));
  if (specials.length && !drafts.some((draft) => draft.id === SPECIALS_ID)) {
    creators.push({
      id: SPECIALS_ID,
      title: "Specials",
      about: `One-off videos from creators with fewer than ${SHOW_MINIMUM} on ${network.name}`,
      kind: "creator",
      creator: "",
      youtube: "",
      playlist: false,
      specials: true,
      seasons: [{ title: "", cards: inOrder(specials, order, levels) }],
    });
  }

  const shows = [...drafts, ...creators.filter((show) => !show.specials), ...playlists, ...creators.filter((show) => show.specials)].map(finish).filter((show) => show.cards.length > 0 || !show.specials);

  // The network's own list: the shows take turns, one video each, until every video is in.
  const showOf = new Map<string, ResolvedShow>();
  let cards: FeedCard[] = [];
  const longest = Math.max(0, ...shows.map((show) => show.cards.length));
  for (let depth = 0; depth < longest; depth += 1) {
    for (const show of shows) {
      const card = show.cards[depth];
      if (!card || showOf.has(card.vid)) continue;
      showOf.set(card.vid, show);
      cards.push(card);
    }
  }
  if (network.order === "easiest") cards = inOrder(cards, "easiest", levels);
  return { network, tier, shows, cards, showOf };
}

/** Where a video sits: its network, its show there, and the show's videos in playing order. */
export type Placement = { card: FeedCard; network: ResolvedNetwork; show: ResolvedShow; list: FeedCard[] };

/** Finds a video on the networks. `prefer` is the network and show the viewer came from, tried first. */
export function findVideo(networks: readonly ResolvedNetwork[], vid: string, prefer: { network?: string; show?: string } = {}): Placement | undefined {
  const first = <T,>(list: readonly T[], wanted: (item: T) => boolean): T[] => [...list.filter(wanted), ...list.filter((item) => !wanted(item))];
  for (const item of first(networks, (network) => network.network.id === prefer.network)) {
    if (!item.showOf.has(vid)) continue;
    const shows = item.network.id === prefer.network ? first(item.shows, (show) => show.id === prefer.show) : item.shows;
    for (const show of shows) {
      const card = show.cards.find((entry) => entry.vid === vid);
      if (card) return { card, network: item, show, list: show.cards };
    }
  }
  return undefined;
}
