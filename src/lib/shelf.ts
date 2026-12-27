// Builds the shelf: 32 sections, their channels, and the library's videos by those channels.
// Read from files, so it runs on the server and in tests:
//   channel-list/channels.md    the public channel list, one heading per section
//   data/matcha/sections.json   icon, color, group and pin for each section
//   data/matcha/picks.json      hand picks: they come first in their section, with their own line
//   data/catalog/index.json     the HackerTube library

import fs from "node:fs";
import path from "node:path";

import { library, type Entry } from "@/lib/library";
import { reason } from "@/lib/reason";
import type { Channel, Section, Shelf, Video } from "@/lib/shelf-types";

const LIST = path.join(process.cwd(), "channel-list", "channels.md");
const LOOKS = path.join(process.cwd(), "data", "matcha", "sections.json");
const PICKS = path.join(process.cwd(), "data", "matcha", "picks.json");

export type Listed = { name: string; handle: string; about: string };
export type ListedSection = { name: string; about: string; channels: Listed[] };

type Look = { name: string; group: string; icon: string; color: string; pin?: number };
/** `title` and `channel` are for a video the library does not have. `channel` is a name from the channel list. */
type Pick = { vid: string; why?: string; title?: string; channel?: string };

export const slug = (text: string) =>
  text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");

/** Letters and digits only, so "Kurzgesagt – In a Nutshell" matches however its dash is typed. */
const plain = (text: string) => text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** The channel list as Sencha's builder writes it. */
export function readList(text: string): ListedSection[] {
  const sections: ListedSection[] = [];
  for (const line of text.split("\n")) {
    const heading = /^## (.+)$/.exec(line);
    if (heading) {
      sections.push({ name: heading[1].trim(), about: "", channels: [] });
      continue;
    }
    const now = sections.at(-1);
    if (!now) continue;
    const subject = /^\*\*Subject:\*\* (.+)$/.exec(line);
    if (subject) now.about = subject[1].trim();
    const channel = /^- \[(.+)\]\(https:\/\/www\.youtube\.com\/@([^)\s]+)\)(?: — (.+))?$/.exec(line);
    if (channel) now.channels.push({ name: channel[1].trim(), handle: channel[2], about: channel[3]?.trim() ?? "" });
  }
  return sections.filter((section) => section.channels.length);
}

/** "A title | PBS Space Time" by PBS Space Time loses the ending: the channel is named right below it. */
export function tidy(title: string, channel: string): string {
  let text = title.trim().replace(/\s+/g, " ");
  for (;;) {
    const found = /^(.*\S)\s*(?: [-–—] |\s*[|｜]\s*)([^|｜]+)$/.exec(text);
    if (!found) return text;
    const [, rest, end] = found;
    const a = plain(end);
    const b = plain(channel);
    if (!a || !b || plain(rest).length < 4 || !(a === b || (a.length > 3 && b.includes(a)) || a.includes(b))) return text;
    text = rest;
  }
}

const best = (a: Entry, b: Entry) => b.score - a.score || b.recommenders - a.recommenders || b.lastYear - a.lastYear || a.title.localeCompare(b.title);

export function buildShelf(): Shelf {
  const list = readList(fs.readFileSync(LIST, "utf8"));
  const looks = JSON.parse(fs.readFileSync(LOOKS, "utf8")) as { groups: string[]; sections: Look[] };
  const picks = JSON.parse(fs.readFileSync(PICKS, "utf8")) as Record<string, Pick[]>;
  const lookOf = new Map(looks.sections.map((look) => [look.name, look]));

  const byName = new Map<string, Entry[]>();
  const byId = new Map<string, Entry>();
  for (const entry of library()) {
    byId.set(entry.vid, entry);
    // News is about one day. It would be out of place on a shelf that stays.
    if (entry.shelfLife === "news") continue;
    const key = plain(entry.channel);
    if (!key) continue;
    const have = byName.get(key);
    if (have) have.push(entry);
    else byName.set(key, [entry]);
  }

  const channels: Record<string, Channel> = {};
  const videos: Record<string, Video> = {};
  const idOf = new Map<string, string>();
  const put = (entry: Entry, channel: string): string => {
    videos[entry.vid] ??= { v: entry.vid, t: tidy(entry.title, entry.channel), c: channel, w: reason(entry.whyHn) };
    return entry.vid;
  };

  for (const section of list)
    for (const { name, handle, about } of section.channels) {
      const id = handle.toLowerCase();
      if (channels[id]) continue;
      idOf.set(plain(name), id);
      const own = (byName.get(plain(name)) ?? []).toSorted(best).map((entry) => put(entry, id));
      channels[id] = { name, handle, about, count: own.length, videos: own };
    }

  const sections: Section[] = list.map(({ name, about, channels: listed }) => {
    const look = lookOf.get(name);
    const ids = listed.map(({ handle }) => handle.toLowerCase());
    const chosen = (picks[name] ?? []).flatMap((pick) => {
      const entry = byId.get(pick.vid);
      const channel = idOf.get(plain(pick.channel ?? entry?.channel ?? ""));
      if (!channel) return [];
      if (entry) put(entry, channel);
      else if (pick.title) videos[pick.vid] ??= { v: pick.vid, t: tidy(pick.title, channels[channel].name), c: channel };
      else return [];
      if (pick.why) videos[pick.vid].w = pick.why;
      const own = channels[channel];
      if (!own.videos!.includes(pick.vid)) own.count = own.videos!.push(pick.vid);
      return [pick.vid];
    });
    const rest = ids.flatMap((id) => channels[id].videos ?? []).sort((a, b) => {
      const [x, y] = [byId.get(a), byId.get(b)];
      return x && y ? best(x, y) : x ? -1 : y ? 1 : 0;
    });
    const all = [...new Set([...chosen, ...rest])];
    return { id: slug(name), name, about, icon: look?.icon ?? "folder-fill", color: look?.color ?? "sky", group: look?.group ?? looks.groups[0], ...(look?.pin ? { pin: look.pin } : {}), channels: ids, count: all.length, videos: all };
  });
  // Sections stand in the order of sections.json. One that is only in the channel list goes last.
  const place = (section: Section) => (looks.sections.findIndex((look) => look.name === section.name) + 1 || 999);
  sections.sort((a, b) => place(a) - place(b));
  return { groups: looks.groups, sections, channels, videos, whole: true };
}

let built: Shelf | null = null;
export const shelf = (): Shelf => (process.env.NODE_ENV === "production" ? (built ??= buildShelf()) : buildShelf());

/** The part of the shelf a page needs before the rest arrives. */
export function slice(whole: Shelf, need: { videos: string[]; section?: string; channel?: string }): Shelf {
  const videos: Shelf["videos"] = {};
  const channels: Shelf["channels"] = {};
  const name = (id: string, full = false) => {
    const { videos: own, ...channel } = whole.channels[id];
    channels[id] = { ...channel, ...(full ? { videos: own } : {}) };
  };
  for (const id of need.videos) {
    const video = whole.videos[id];
    if (!video) continue;
    videos[id] = video;
    if (!channels[video.c]) name(video.c);
  }
  const sections = whole.sections.map(({ videos: own, ...section }) => {
    if (section.id !== need.section) return section;
    section.channels.forEach((id) => channels[id] ?? name(id));
    return { ...section, videos: own!.filter((id) => videos[id]) };
  });
  if (need.channel && whole.channels[need.channel]) {
    name(need.channel, true);
    channels[need.channel].videos = channels[need.channel].videos!.filter((id) => videos[id]);
  }
  return { groups: whole.groups, sections, channels, videos, whole: false };
}
