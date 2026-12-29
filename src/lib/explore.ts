// The library by topic, and its ready-made series. Read from files, on the server and in tests:
//   data/catalog/taxonomy.json   which narrower topics belong to a topic
//   data/catalog/playlists.json  the series, with a line for each video
//   data/matcha/topics.json      the topics in their order here, each with a name, an icon and a color,
//                                shorter names for the narrower ones, and other words for a series that
//                                lost a video to the keep-out list

import fs from "node:fs";
import path from "node:path";

import { library, type Entry } from "@/lib/library";
import type { Series, Topic } from "@/lib/shelf-types";

const read = <T>(...name: string[]): T => JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", ...name), "utf8")) as T;

type Words = { name?: string; about?: string; intro?: string; notes?: Record<string, string> };
const ours = () => read<{ topics: { id: string; name: string; icon: string; color: string }[]; names: Record<string, string>; series: Record<string, Words> }>("matcha", "topics.json");

/** What people look for. News is about one moment, and is not shown. */
export const lasting = (): Entry[] => library().filter((item) => item.shelfLife !== "news");
export const bestFirst = (a: Entry, b: Entry) => b.score - a.score || b.recommenders - a.recommenders;

/** "Software (other)" stands under Software already. */
const plainName = (name: string) => (/\(other\)$/.test(name) ? "Other" : name);

let kept: { topics: Topic[]; areaOf: Map<string, string> } | null = null;

function load() {
  if (kept) return kept;
  const { areas } = read<{ areas: { id: string; categories: { id: string; name: string }[] }[] }>("catalog", "taxonomy.json");
  const areaOf = new Map(areas.flatMap((area) => area.categories.map((topic) => [topic.id, area.id] as const)));
  const count = new Map<string, number>();
  for (const { categories } of lasting()) for (const id of new Set([...categories, ...categories.map((topic) => areaOf.get(topic) ?? "")])) count.set(id, (count.get(id) ?? 0) + 1);
  const { topics: named, names } = ours();
  const topics = named.map(({ id, name, icon, color }): Topic => {
    const narrower = (areas.find((area) => area.id === id)?.categories ?? []).map((topic) => ({ id: topic.id, name: names[topic.id] ?? plainName(topic.name), count: count.get(topic.id) ?? 0 }));
    // The most common first, and what fits nowhere last.
    return { id, name, icon, color, count: count.get(id) ?? 0, topics: narrower.filter((topic) => topic.count).sort((a, b) => Number(a.name === "Other") - Number(b.name === "Other") || b.count - a.count) };
  });
  return (kept = { topics, areaOf });
}

/** Every topic, with the narrower ones in it. */
export const topics = (): Topic[] => load().topics;

/** The library's videos on a topic, best first. */
export function inTopic(id: string): Entry[] {
  const { areaOf } = load();
  return lasting()
    .filter((item) => item.categories.some((topic) => areaOf.get(topic) === id))
    .sort(bestFirst);
}

/** The page of all topics changes every day, and starts over after this many. */
const DAYS = 4;

/** A few of the best on each topic, from different channels and each video only once. Others every day. */
export function bestOf(most: number, day: number): Record<string, Entry[]> {
  const used = new Set<string>();
  return Object.fromEntries(
    topics().map(({ id }) => {
      const from = new Set<string>();
      const best = inTopic(id)
        .filter((item) => !used.has(item.vid) && !from.has(item.channelSlug) && from.add(item.channelSlug))
        .slice(0, most * DAYS);
      best.forEach((item) => used.add(item.vid));
      const at = (day % DAYS) * most;
      return [id, [...best.slice(at), ...best.slice(0, at)].slice(0, most)];
    }),
  );
}

type Written = { slug: string; title: string; pitch: string; intro: string; tier: string; cover: string[]; items: { vid: string; note?: string }[] };
export type FullSeries = Series & { intro: string; notes: string[]; items: Entry[]; /** How many of its videos are not here. */ gone: number };

let lists: FullSeries[] | null = null;

/** The ready-made series, without videos of creators who are kept out. */
export function allSeries(): FullSeries[] {
  if (lists) return lists;
  const byVid = new Map(library().map((item) => [item.vid, item]));
  const { series: words } = ours();
  return (lists = read<Written[]>("catalog", "playlists.json").flatMap(({ slug, title, pitch, intro, tier, cover, items }) => {
    const own = words[slug] ?? {};
    const here = items.filter(({ vid }) => byVid.has(vid));
    if (here.length < 3) return [];
    const videos = here.map(({ vid }) => vid);
    return [
      {
        id: slug,
        name: own.name ?? title,
        about: own.about ?? pitch,
        intro: own.intro ?? intro,
        first: tier === "start",
        cover: cover.find((vid) => videos.includes(vid)) ?? videos[0],
        videos,
        notes: here.map(({ vid, note }) => own.notes?.[vid] ?? note ?? ""),
        items: videos.map((vid) => byVid.get(vid)!),
        gone: items.length - here.length,
      },
    ];
  }));
}

export const series = (): Series[] => allSeries().map(({ id, name, about, first, cover, videos }) => ({ id, name, about, first, cover, videos }));
