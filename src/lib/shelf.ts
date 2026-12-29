// Builds the shelf: 32 sections, their channels, and the library's videos by those channels.
// Read from files, so it runs on the server and in tests:
//   channel-list/channels.md    the sections in their order, with their parts, pinned videos and channels
//   data/matcha/sections.json   icon, color and group for each section, and an icon for each part
//   data/matcha/picks.json      library videos that come first in a section, with their own line
//   data/catalog/index.json     the HackerTube library

import fs from "node:fs";
import path from "node:path";

import { lasting, series, topics } from "@/lib/explore";
import { library, type Entry } from "@/lib/library";
import { readKeepOut } from "@/lib/matcha/keep-out";
import { reason } from "@/lib/reason";
import { isVid } from "@/lib/route";
import type { Channel, Pin, Section, Shelf, Video } from "@/lib/shelf-types";

const LIST = path.join(process.cwd(), "channel-list", "channels.md");
const LOOKS = path.join(process.cwd(), "data", "matcha", "sections.json");
const PICKS = path.join(process.cwd(), "data", "matcha", "picks.json");

/** The sections at the top of the channel list are pinned for everyone who has not chosen their own. */
const PINNED = 5;

export type Listed = { name: string; handle: string; about: string };
/** `title` is the video's own. `part` names the piece between `start` and `end`. */
export type ListedPick = { vid: string; title: string; channel: string; why?: string; start?: number; end?: number; part?: string };
export type ListedSection = { name: string; about: string; picks: ListedPick[]; channels: Listed[]; parts: ListedSection[] };

type Look = { name: string; group: string; icon: string; color: string; parts?: Record<string, string> };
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

/** The video and the start in a YouTube address: watch?v=ID&t=3234s, youtu.be/ID?t=53m54s. */
export function readLink(address: string): { vid: string; start?: number } | null {
  if (!URL.canParse(address)) return null;
  const url = new URL(address);
  const host = url.hostname.replace(/^(?:www|m)\./, "");
  const vid = host === "youtu.be" ? url.pathname.slice(1) : host === "youtube.com" ? (url.searchParams.get("v") ?? "") : "";
  if (!isVid(vid)) return null;
  const at = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(url.searchParams.get("t") ?? url.searchParams.get("start") ?? "");
  const start = at ? at.slice(1).reduce((sum, part) => sum * 60 + Number(part ?? 0), 0) : 0;
  return start ? { vid, start } : { vid };
}

const secondsAt = (clock: string) => clock.split(":").reduce((sum, part) => sum * 60 + Number(part), 0);

/** A pinned video: `1. [Title — "Name of the part" (53:54–58:38)](address) — Channel — Why.` The part and the reason can be left out. */
export function readPick(line: string): ListedPick | null {
  const found = /^\d+\. \[(.+)\]\((https:\/\/[^)\s]+)\) — (.+?)(?: — (.+))?$/.exec(line.trim());
  const link = found && readLink(found[2]);
  if (!found || !link) return null;
  const [, whole, , channel, why] = found;
  const part = /^(.*\S) — [“"](.+)[”"] \((\d[\d:]*)[–-](\d[\d:]*)\)$/.exec(whole);
  const start = link.start ?? (part ? secondsAt(part[3]) : undefined);
  const end = part ? secondsAt(part[4]) : undefined;
  return {
    vid: link.vid,
    title: part ? part[1] : whole,
    channel: channel.trim(),
    ...(why ? { why: reason(why.replace(/^headliner:\s*/i, "")) } : {}),
    ...(start ? { start } : {}),
    ...(end && end > (start ?? 0) ? { end } : {}),
    ...(part ? { part: part[2] } : {}),
  };
}

/** The channel list as Sencha's builder writes it. */
export function readList(text: string): ListedSection[] {
  const sections: ListedSection[] = [];
  let now: ListedSection | undefined;
  for (const line of text.split("\n")) {
    const heading = /^(###?) (.+)$/.exec(line);
    if (heading) {
      now = { name: heading[2].trim(), about: "", picks: [], channels: [], parts: [] };
      // A smaller heading divides the section above it.
      (heading[1] === "##" ? sections : sections.at(-1)?.parts)?.push(now);
      continue;
    }
    if (!now) continue;
    const subject = /^\*\*Subject:\*\* (.+)$/.exec(line);
    if (subject) now.about = subject[1].trim();
    const channel = /^- \[(.+)\]\(https:\/\/www\.youtube\.com\/@([^)\s]+)\)(?: — (.+))?$/.exec(line);
    if (channel) now.channels.push({ name: channel[1].trim(), handle: channel[2], about: channel[3]?.trim() ?? "" });
    const pick = readPick(line);
    if (pick) now.picks.push(pick);
  }
  return sections.filter((section) => channelsIn(section).length);
}

/** A section's channels, with those of its parts. */
export const channelsIn = ({ channels, parts }: ListedSection): Listed[] => [...channels, ...parts.flatMap((part) => part.channels)];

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

/** The lists take turns, each with its first one first. A large channel cannot fill the top of a section by itself. */
export function inTurn(lists: readonly (readonly string[])[]): string[] {
  const out: string[] = [];
  for (let at = 0; lists.some((list) => at < list.length); at += 1) for (const list of lists) if (at < list.length) out.push(list[at]);
  return out;
}

const best = (a: Entry, b: Entry) => b.score - a.score || b.recommenders - a.recommenders || b.lastYear - a.lastYear || a.title.localeCompare(b.title);

export function buildShelf(): Shelf {
  const list = readList(fs.readFileSync(LIST, "utf8"));
  const looks = JSON.parse(fs.readFileSync(LOOKS, "utf8")) as { groups: string[]; broad?: string[]; sections: Look[] };
  const picks = JSON.parse(fs.readFileSync(PICKS, "utf8")) as Record<string, Pick[]>;
  const lookOf = new Map(looks.sections.map((look) => [look.name, look]));
  const broad = new Set(looks.broad?.map((handle) => handle.toLowerCase()));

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
    for (const { name, handle, about } of channelsIn(section)) {
      const id = handle.toLowerCase();
      if (channels[id]) continue;
      idOf.set(plain(name), id);
      const own = (byName.get(plain(name)) ?? []).toSorted(best).map((entry) => put(entry, id));
      channels[id] = { name, handle, about, ...(broad.has(id) ? { broad: true } : {}), count: own.length, videos: own };
    }

  const { keepOut } = readKeepOut();
  /** The channel of a pinned video. One that is not on the list gets a page of its own. */
  const channelOf = (name: string): string | undefined => {
    const listed = idOf.get(plain(name));
    if (listed) return listed;
    if (!plain(name) || keepOut.slugs.has(slug(name))) return undefined;
    const id = channels[slug(name)] ? `x-${slug(name)}` : slug(name);
    channels[id] = { name: name.trim(), ...(byName.has(plain(name)) ? { more: true } : {}), count: 0, videos: [] };
    idOf.set(plain(name), id);
    return id;
  };
  /** Puts a video on the shelf that the library may not have, after the ones its channel already had put first. */
  const first = new Map<string, number>();
  const add = (vid: string, title: string | undefined, channel: string | undefined): boolean => {
    const entry = byId.get(vid);
    if (!channel) return false;
    if (entry) put(entry, channel);
    else if (title) videos[vid] ??= { v: vid, t: tidy(title, channels[channel].name), c: channel };
    else return false;
    const { c } = videos[vid];
    const own = channels[c];
    if (!own.videos!.includes(vid)) {
      own.videos!.splice(first.get(c) ?? 0, 0, vid);
      own.count = new Set([...own.videos!, ...(own.more ? byName.get(plain(own.name))!.map((item) => item.vid) : [])]).size;
      first.set(c, (first.get(c) ?? 0) + 1);
    }
    return true;
  };

  /** Videos with a reason written for them here. The first section to give one speaks for the video everywhere. */
  const said = new Set<string>();
  const speak = (vid: string, why: string | undefined): boolean => {
    if (!why || said.has(vid)) return false;
    said.add(vid);
    videos[vid].w = why;
    return true;
  };
  const pinsOf = (pinned: ListedPick[]) =>
    pinned.flatMap(({ vid, title, channel, why, start, end, part }): Pin[] => {
      if (!add(vid, title, channelOf(channel))) return [];
      // What is said about a part would be wrong for the whole video. A second reason holds only where it was given.
      const here = part || !speak(vid, why) ? why : undefined;
      return [{ v: vid, ...(start ? { s: start } : {}), ...(end ? { e: end } : {}), ...(part ? { t: part } : {}), ...(here ? { w: here } : {}) }];
    });
  const idsOf = (listed: Listed[]) => [...new Set(listed.map(({ handle }) => handle.toLowerCase()))];
  const only = (...lists: string[][]) => [...new Set(lists.flat())];

  const sections: Section[] = list.map((listed, place) => {
    const { name, about } = listed;
    const look = lookOf.get(name);
    const ids = idsOf(channelsIn(listed));
    const front = pinsOf(listed.picks);
    const shown = { icon: look?.icon ?? "folder-fill", color: look?.color ?? "sky", group: look?.group ?? looks.groups[0] };
    const base = { id: slug(name), name, about, ...shown, ...(place < PINNED ? { pin: place + 1 } : {}), ...(front.length ? { front } : {}), channels: ids };
    if (listed.parts.length) {
      // A part is about one thing, and few channels are. So a divided section shows what was picked for it, and no more.
      const parts = listed.parts.map((part): Section => {
        const own = pinsOf(part.picks);
        const all = only(own.map((pin) => pin.v));
        return { ...shown, id: slug(part.name), of: base.id, name: part.name, about: part.about, icon: look?.parts?.[part.name] ?? shown.icon, ...(own.length ? { front: own } : {}), channels: idsOf(part.channels), count: all.length, videos: all };
      });
      const all = only(front.map((pin) => pin.v), inTurn(parts.map((part) => part.videos!)));
      return { ...base, parts, count: all.length, videos: all };
    }
    const chosen = (picks[name] ?? []).flatMap(({ vid, why, title, channel }) => {
      if (!add(vid, title, idOf.get(plain(channel ?? byId.get(vid)?.channel ?? "")))) return [];
      speak(vid, why);
      return [vid];
    });
    const by = (wide: boolean) => inTurn(ids.filter((id) => Boolean(channels[id].broad) === wide).map((id) => channels[id].videos ?? []));
    const all = only(front.map((pin) => pin.v), chosen, by(false), by(true));
    return { ...base, count: all.length, videos: all };
  });
  return { groups: looks.groups, sections, channels, videos, library: { count: lasting().length, topics: topics(), series: series() }, whole: true };
}

let built: Shelf | null = null;
export const shelf = (): Shelf => (process.env.NODE_ENV === "production" ? (built ??= buildShelf()) : buildShelf());

/** The part of the shelf a page needs before the rest arrives. */
export function slice(whole: Shelf, need: { videos: string[]; section?: string; channel?: string; library?: boolean }): Shelf {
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
  const cut = ({ videos: own, parts, ...section }: Section, full: boolean): Section => ({
    ...section,
    ...(parts ? { parts: parts.map((part) => cut(part, full)) } : {}),
    ...(full ? { videos: own!.filter((id) => videos[id]) } : {}),
  });
  const sections = whole.sections.map((section) => {
    const full = section.id === need.section;
    if (full) section.channels.forEach((id) => channels[id] ?? name(id));
    return cut(section, full);
  });
  if (need.channel && whole.channels[need.channel]) {
    name(need.channel, true);
    channels[need.channel].videos = channels[need.channel].videos!.filter((id) => videos[id]);
  }
  return { groups: whole.groups, sections, channels, videos, ...(need.library ? { library: whole.library } : {}), whole: false };
}
