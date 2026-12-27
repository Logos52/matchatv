// The HackerTube library, as files in data/catalog. The index holds every video in one line each.
// The longer text is split over 16 shards, read one at a time when a video's page asks for it.

import fs from "node:fs";
import path from "node:path";

import { readKeepOut } from "@/lib/matcha/keep-out";

const ROOT = path.join(process.cwd(), "data", "catalog");

export type Entry = {
  vid: string;
  shard: string;
  title: string;
  channel: string;
  channelSlug: string;
  shelfLife: string;
  primaryTopic: string;
  score: number;
  recommenders: number;
  lastYear: number;
  whyHn: string;
};

let entries: Entry[] | null = null;
let byVid: Map<string, Entry> | null = null;

/** Every video, without the creators on the keep-out list. */
export function library(): Entry[] {
  if (entries) return entries;
  const { keepOut } = readKeepOut();
  const all = JSON.parse(fs.readFileSync(path.join(ROOT, "index.json"), "utf8")) as Entry[];
  return (entries = all.filter((entry) => !keepOut.slugs.has(entry.channelSlug)));
}

export function entry(vid: string): Entry | undefined {
  byVid ??= new Map(library().map((item) => [item.vid, item]));
  return byVid.get(vid);
}

/** What a video is about: a few sentences, or nothing when the library has none. */
export function summary(vid: string): string | undefined {
  const item = entry(vid);
  if (!item || !/^\d{2}$/.test(item.shard)) return undefined;
  const shard = JSON.parse(fs.readFileSync(path.join(ROOT, "shards", `${item.shard}.json`), "utf8")) as { videos: { vid: string; summary?: string }[] };
  return shard.videos.find((video) => video.vid === vid)?.summary || undefined;
}

const words = (text: string) => text.toLowerCase().normalize("NFKC").split(/[^\p{L}\p{N}+#]+/u).filter(Boolean);

/** Videos that hold every word of the search, in the title, the channel, the topic or the note. Best match first. */
export function search(text: string, limit = 12): Entry[] {
  const query = text.trim().toLowerCase().slice(0, 80);
  const terms = words(query);
  if (!terms.length) return [];
  const found: { item: Entry; rank: number }[] = [];
  for (const item of library()) {
    if (item.shelfLife === "news") continue;
    const title = item.title.toLowerCase();
    const channel = item.channel.toLowerCase();
    const rest = `${item.primaryTopic} ${item.whyHn}`.toLowerCase();
    let rank = title.includes(query) ? 50 : 0;
    let all = true;
    for (const term of terms) {
      const hit = title.includes(term) ? 8 : channel.includes(term) ? 6 : rest.includes(term) ? 2 : 0;
      if (!hit) {
        all = false;
        break;
      }
      rank += hit;
    }
    if (all) found.push({ item, rank: rank + Math.min(item.score, 20) / 5 });
  }
  return found
    .sort((a, b) => b.rank - a.rank || b.item.score - a.item.score)
    .slice(0, limit)
    .map(({ item }) => item);
}
