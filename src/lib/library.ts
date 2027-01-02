// The HackerTube library, as files in data/catalog. The index holds every video in one line each.
// The longer text is split over 16 shards, read one at a time when a video's page asks for it.

import fs from "node:fs";
import path from "node:path";

import { cutVideos } from "@/lib/cut-videos";
import { fit } from "@/lib/match";
import { readKeepOut } from "@/lib/matcha/keep-out";
import type { Said } from "@/lib/shelf-types";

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
  contentType: string;
  level: string;
  /** Narrower topics, by id. */
  categories: string[];
};

let entries: Entry[] | null = null;
let byVid: Map<string, Entry> | null = null;

/** Every video, without the creators on the keep-out list, without what is gone from YouTube, and without the videos cut by curation. */
export function library(): Entry[] {
  if (entries) return entries;
  const { keepOut } = readKeepOut();
  const all = JSON.parse(fs.readFileSync(path.join(ROOT, "index.json"), "utf8")) as Entry[];
  const gone = new Set((JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "matcha", "gone.json"), "utf8")) as { videos: string[] }).videos);
  const cut = cutVideos();
  return (entries = all.filter((entry) => !keepOut.slugs.has(entry.channelSlug) && !gone.has(entry.vid) && !cut.has(entry.vid)));
}

export function entry(vid: string): Entry | undefined {
  byVid ??= new Map(library().map((item) => [item.vid, item]));
  return byVid.get(vid);
}

/** What a video is about in a few sentences, and what someone on Hacker News said about it. Either can be missing. */
export function texts(vid: string): { about?: string; said?: Said } {
  const item = entry(vid);
  if (!item || !/^\d{2}$/.test(item.shard)) return {};
  type Long = { vid: string; summary?: string; quote?: { text?: string; year?: string; hn_comment_id?: number } };
  const shard = JSON.parse(fs.readFileSync(path.join(ROOT, "shards", `${item.shard}.json`), "utf8")) as { videos: Long[] };
  const { summary, quote } = shard.videos.find((video) => video.vid === vid) ?? {};
  return { ...(summary ? { about: summary } : {}), ...(quote?.text ? { said: { x: quote.text, ...(quote.year ? { year: quote.year } : {}), ...(quote.hn_comment_id ? { id: quote.hn_comment_id } : {}) } } : {}) };
}

/** Videos that hold every word of the search, in the title, the channel, the topic or the note. Best match first. */
export function search(text: string, limit = 12): Entry[] {
  const query = text.trim().slice(0, 80);
  return library()
    .flatMap((item) => {
      if (item.shelfLife === "news") return [];
      const rank = fit(query, item.title, item.channel, `${item.primaryTopic} ${item.whyHn}`);
      return rank ? [{ item, rank: rank + Math.min(item.score, 20) / 5 }] : [];
    })
    .sort((a, b) => b.rank - a.rank || b.item.score - a.item.score)
    .slice(0, limit)
    .map(({ item }) => item);
}
