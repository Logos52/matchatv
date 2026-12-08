import "server-only";

import fs from "node:fs";
import path from "node:path";

import { buildEngine, type Engine } from "@/lib/engine";
import { KEEP_OUT_FILE, readKeepOut } from "@/lib/matcha/keep-out";
import { rankTrending, type Trending } from "@/lib/trending";
import type { Area, Card, Category, Mention, Playlist, RelatedEdge } from "@/lib/types";

const ROOT = path.join(process.cwd(), "data", "catalog");

type Shard = {
  id: string;
  videos: {
    vid: string;
    summary?: string;
    tags?: string[];
  }[];
  mentions: Mention[];
  related: { vid: string; related: RelatedEdge[] }[];
};

type Cache = {
  /** The catalog's manifest and the keep-out list, as file times: either changing rebuilds the cache. */
  stamp: string;
  /** Videos by creators on the keep-out list. The whole app leaves them out, the browser's copy of the library included. */
  gone: ReadonlySet<string>;
  /** What the browser downloads: the library with those videos taken out. */
  served: { index: string; playlists: string; shards: Map<string, string> };
  engine: Engine;
  mentions: Map<string, Mention[]>;
  manifest: {
    version: string;
    shardCount: number;
    shards: { id: string; bytes: number; videos: number }[];
    counts: {
      videos: number;
      mentions: number;
      related: number;
      categories: number;
      areas: number;
      playlists: number;
      channels: number;
    };
  };
};

let cache: Cache | null = null;

export function getEngine(): Engine {
  return load().engine;
}

export function getMentions(vid: string): Mention[] {
  return load().mentions.get(vid) ?? [];
}

type AuthorIndex = { stamp: string; byAuthor: Map<string, Mention[]>; top: { author: string; count: number }[] };
let authors: AuthorIndex | null = null;

// ponytail: built on first call (one pass over ~40k mentions), memoized per catalog mtime.
function authorIndex(): AuthorIndex {
  const c = load();
  if (authors && authors.stamp === c.stamp) return authors;
  const byAuthor = new Map<string, Mention[]>();
  for (const list of c.mentions.values())
    for (const m of list) {
      const a = byAuthor.get(m.author);
      if (a) a.push(m);
      else byAuthor.set(m.author, [m]);
    }
  const top = [...byAuthor].map(([author, l]) => ({ author, count: l.length })).sort((a, b) => b.count - a.count || a.author.localeCompare(b.author));
  return (authors = { stamp: c.stamp, byAuthor, top });
}

export function getAuthorMentions(author: string): Mention[] {
  return authorIndex().byAuthor.get(author) ?? [];
}

/** Top curators by recommendation count (for a future "HN curators" shelf). */
export function getTopAuthors(limit = 20) {
  return authorIndex().top.slice(0, limit);
}

let trending: { stamp: string; list: Trending[] } | null = null;

/** Ranked trending videos (all of them with recent activity), memoized per catalog mtime. */
export function getTrending(): Trending[] {
  const c = load();
  if (trending && trending.stamp === c.stamp) return trending.list;
  return (trending = { stamp: c.stamp, list: rankTrending([...c.mentions.values()].flat()) }).list;
}

export function getManifest() {
  return load().manifest;
}

/** A catalog file as the browser gets it: the index and the playlists leave out the kept-out videos. */
export function readCatalogFile(name: "index.json" | "taxonomy.json" | "playlists.json"): string {
  const c = load();
  if (name === "index.json") return c.served.index;
  if (name === "playlists.json") return c.served.playlists;
  return fs.readFileSync(path.join(ROOT, name), "utf8");
}

/** One shard as the browser gets it, without the kept-out videos, their comments and the related links to them. */
export function readShard(id: string): string {
  if (!/^\d{2}$/.test(id)) throw new Error("Unknown shard");
  const c = load();
  const done = c.served.shards.get(id);
  if (done !== undefined) return done;
  const text = fs.readFileSync(path.join(ROOT, "shards", `${id}.json`), "utf8");
  const served = c.gone.size ? JSON.stringify(withoutGone(JSON.parse(text) as Shard, c.gone)) : text;
  c.served.shards.set(id, served);
  return served;
}

function withoutGone(shard: Shard, gone: ReadonlySet<string>): Shard {
  return {
    ...shard,
    videos: shard.videos.filter((video) => !gone.has(video.vid)),
    mentions: shard.mentions.filter((mention) => !gone.has(mention.vid)),
    related: shard.related.filter((entry) => !gone.has(entry.vid)).map((entry) => ({ ...entry, related: entry.related.filter((edge) => !gone.has(edge.vid)) })),
  };
}

function withoutGonePlaylists(playlists: Playlist[], gone: ReadonlySet<string>): Playlist[] {
  return playlists.flatMap((playlist) => {
    const items = playlist.items.filter((item) => !gone.has(item.vid));
    // A playlist made only of kept-out videos goes too.
    if (playlist.items.length && !items.length) return [];
    return [{ ...playlist, items, cover: playlist.cover.filter((vid) => !gone.has(vid)) }];
  });
}

function load(): Cache {
  const keepOutTime = fs.existsSync(KEEP_OUT_FILE) ? fs.statSync(KEEP_OUT_FILE).mtimeMs : 0;
  const stamp = `${fs.statSync(path.join(ROOT, "manifest.json")).mtimeMs}:${keepOutTime}`;
  if (cache && cache.stamp === stamp) return cache;
  const { keepOut } = readKeepOut();
  const indexText = fs.readFileSync(path.join(ROOT, "index.json"), "utf8");
  const fullIndex = JSON.parse(indexText) as Card[];
  const gone = new Set(fullIndex.filter((card) => keepOut.slugs.has(card.channelSlug)).map((card) => card.vid));
  const index = gone.size ? fullIndex.filter((card) => !gone.has(card.vid)) : fullIndex;
  const taxonomy = JSON.parse(fs.readFileSync(path.join(ROOT, "taxonomy.json"), "utf8")) as {
    areas: Area[];
    categories: Category[];
  };
  const playlistText = fs.readFileSync(path.join(ROOT, "playlists.json"), "utf8");
  const fullPlaylists = JSON.parse(playlistText) as Playlist[];
  const playlists = gone.size ? withoutGonePlaylists(fullPlaylists, gone) : fullPlaylists;
  const fileManifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8")) as Cache["manifest"];
  const cards: Card[] = index.map((card) => ({ ...card, tags: card.tags ?? [], summary: card.summary ?? "" }));
  const byId = new Map(cards.map((card) => [card.vid, card]));
  const mentions = new Map<string, Mention[]>();
  const related: { vid: string; related: RelatedEdge[] }[] = [];
  let mentionsGone = 0;
  for (const shard of fileManifest.shards) {
    const full = JSON.parse(fs.readFileSync(path.join(ROOT, "shards", `${shard.id}.json`), "utf8")) as Shard;
    const file = gone.size ? withoutGone(full, gone) : full;
    mentionsGone += full.mentions.length - file.mentions.length;
    for (const video of file.videos) {
      const card = byId.get(video.vid);
      if (!card) continue;
      card.summary = video.summary ?? "";
      card.tags = video.tags ?? [];
    }
    for (const mention of file.mentions) {
      const list = mentions.get(mention.vid);
      if (list) list.push(mention);
      else mentions.set(mention.vid, [mention]);
    }
    related.push(...file.related);
  }
  // The version changes with the list, so a browser holding the old copy of the library downloads it again.
  // The counts on the About page drop by what was taken out.
  const channelsGone = new Set(fullIndex.filter((card) => gone.has(card.vid)).map((card) => card.channelSlug)).size;
  const manifest: Cache["manifest"] = gone.size
    ? {
        ...fileManifest,
        version: `${fileManifest.version}+keep-out-${keepOut.stamp}`,
        counts: {
          ...fileManifest.counts,
          videos: fileManifest.counts.videos - gone.size,
          mentions: fileManifest.counts.mentions - mentionsGone,
          playlists: fileManifest.counts.playlists - (fullPlaylists.length - playlists.length),
          channels: fileManifest.counts.channels - channelsGone,
        },
      }
    : fileManifest;
  cache = {
    stamp,
    gone,
    served: { index: gone.size ? JSON.stringify(index) : indexText, playlists: gone.size ? JSON.stringify(playlists) : playlistText, shards: new Map() },
    engine: buildEngine({ cards, areas: taxonomy.areas, categories: taxonomy.categories, playlists, related }),
    mentions,
    manifest,
  };
  return cache;
}
