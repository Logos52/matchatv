// What to show, worked out from the shelf and from what this person has done.

import { isHidden, isSeen, isStarted, underway, type My } from "@/lib/my";
import { to, type Tab } from "@/lib/route";
import type { Extra, Pin, Section, Series, Shelf, Video } from "@/lib/shelf-types";

/** Where a section is, or a part of one. */
export const addressOf = (section: Section, tab?: Tab): string => (section.of ? to.section(section.of, tab, section.id) : to.section(section.id, tab));

/** The section, or the part of one, that an address means. */
export function sectionAt(sections: Section[], id: string, part?: string): Section | undefined {
  const section = sections.find((item) => item.id === id);
  return part === undefined ? section : section?.parts?.find((item) => item.id === part);
}

/** Where a video someone put in a section is kept: by the section's id, with its own section's before it for a part. */
export const keyOf = (section: Section): string => (section.of ? `${section.of}/${section.id}` : section.id);

/**
 * The shelf as this person has it: without what they hid, and with the videos they put in a section on top
 * of it. Hidden videos stay known, for the lists they are in and for their channel's page.
 */
export function personal(shelf: Shelf, my: My): Shelf {
  const hides = Object.keys(my.hidden).length > 0;
  const added = Object.values(my.mine).flat().filter((vid) => my.cards[vid] || shelf.videos[vid]);
  if (!hides && !added.length) return shelf;
  const videos = { ...shelf.videos };
  const channels = { ...shelf.channels };
  for (const vid of added) {
    const card = my.cards[vid];
    if (videos[vid] || !card) continue;
    videos[vid] = { v: vid, t: card.t, c: card.c, ...(card.n ? { n: card.n } : {}) };
    channels[card.c] ??= { name: card.cn, count: 0, more: true };
  }
  const gone = (vid: string) => my.hidden[vid] !== undefined || (videos[vid] !== undefined && isHidden(my, videos[vid]));
  const change = (section: Section): Section => {
    const own = (my.mine[keyOf(section)] ?? []).filter((vid) => videos[vid]);
    const front = [...own.map((v): Pin => section.front?.find((pin) => pin.v === v) ?? { v }), ...(section.front ?? []).filter((pin) => !own.includes(pin.v))].filter((pin) => !gone(pin.v));
    const parts = section.parts?.map(change);
    const list = section.videos && [...new Set([...own, ...(parts ?? []).flatMap((part) => my.mine[keyOf(part)]?.filter((vid) => videos[vid]) ?? []), ...section.videos])].filter((vid) => !gone(vid));
    return {
      ...section,
      channels: hides ? section.channels.filter((id) => my.hidden[`@${id}`] === undefined) : section.channels,
      count: list && shelf.whole ? list.length : section.count,
      ...(list ? { videos: list } : {}),
      ...(front.length ? { front } : { front: undefined }),
      ...(parts ? { parts } : {}),
    };
  };
  return { ...shelf, videos, channels, sections: shelf.sections.map(change) };
}

export const freshWithout = (extra: Extra, my: My): Extra => (Object.keys(my.hidden).length ? { ...extra, fresh: extra.fresh.filter((video) => !isHidden(my, video)) } : extra);

export const pinned = (shelf: Shelf, my: My): Section[] => {
  if (my.pins) return my.pins.flatMap((id) => shelf.sections.find((section) => section.id === id) ?? []);
  return shelf.sections.filter((section) => section.pin).sort((a, b) => a.pin! - b.pin!);
};

/** The section a channel is opened in: the one that is open when it holds the channel, or the first that does. A divided one shows few of a channel's videos, so it comes last. */
export const homeOf = (shelf: Shelf, channel: string, open?: string): Section | undefined => {
  const holds = shelf.sections.filter((section) => section.channels.includes(channel));
  return holds.find((section) => section.id === open) ?? holds.find((section) => !section.parts) ?? holds[0];
};

/** What follows `vid` in the list and has not been seen, going round to the start. */
export function after(list: readonly string[], vid: string, my: My, most: number): string[] {
  const at = list.indexOf(vid);
  const rest = at < 0 ? list : [...list.slice(at + 1), ...list.slice(0, at)];
  return rest.filter((id) => id !== vid && !isSeen(my, id)).slice(0, most);
}

export type Show = "all" | "new" | "started" | "seen";
export type Size = "any" | "s" | "m" | "l";
export type Order = "best" | "short" | "az";

export function arranged(videos: Video[], my: My, lengths: Record<string, number>, { show, size, order }: { show: Show; size: Size; order: Order }): Video[] {
  const long = (video: Video) => video.n ?? lengths[video.v] ?? my.cards[video.v]?.n ?? 0;
  let list = videos;
  if (show !== "all") list = list.filter(({ v }) => (show === "new" ? !isSeen(my, v) : show === "seen" ? isSeen(my, v) : isStarted(my, v)));
  if (size !== "any") {
    list = list.filter((video) => {
      const seconds = long(video);
      return seconds > 0 && (size === "s" ? seconds < 600 : size === "m" ? seconds >= 600 && seconds <= 1800 : seconds > 1800);
    });
  }
  // A video whose length is not known goes last.
  if (order === "short") list = list.toSorted((a, b) => (long(a) || Infinity) - (long(b) || Infinity));
  if (order === "az") list = list.toSorted((a, b) => a.t.localeCompare(b.t));
  return list;
}

/** How many videos a section's front page has. More when more are pinned. */
const FRONT = 6;

/** A section's front page: what was pinned by hand, then the best that was not seen, from as many channels as there are. */
export function frontOf(section: Section, my: My, pool: readonly Video[], broad: (channel: string) => boolean): Pin[] {
  const here = new Map(pool.map((video) => [video.v, video]));
  const pins = (section.front ?? []).filter((pin) => here.has(pin.v));
  // Its parts are right below.
  if (section.parts) return pins;
  const from = new Set(pins.map((pin) => here.get(pin.v)!.c));
  const free = pool.filter(({ v, c }) => !pins.some((pin) => pin.v === v) && !isSeen(my, v) && !broad(c));
  const others = free.filter(({ c }) => !from.has(c) && from.add(c));
  const rest = [...new Set([...others, ...free])].slice(0, Math.max(0, FRONT - pins.length));
  return [...pins, ...rest.map(({ v }) => ({ v }))];
}

/** How a section, or one of its parts, pinned this video. */
export const pinIn = (section: Section, vid: string): Pin | undefined => [section, ...(section.parts ?? [])].flatMap((item) => item.front ?? []).find((pin) => pin.v === vid);

/** What was pinned from one channel, in whichever section. Each video once. */
export function pinsFrom(shelf: Shelf, channel: string): Pin[] {
  const pins = shelf.sections.flatMap((section) => [section, ...(section.parts ?? [])]).flatMap((section) => section.front ?? []);
  return pins.filter((pin, at) => shelf.videos[pin.v]?.c === channel && pins.findIndex((other) => other.v === pin.v) === at);
}

/** Where a part starts for this person: where they stopped in it, or its beginning. */
export function startOf(pin: Pin, my: My): number | undefined {
  if (!pin.s) return undefined;
  const [at = 0] = my.at[pin.v] ?? [];
  return at > pin.s && at < (pin.e ?? 0) - 5 ? at : pin.s;
}

/** New uploads for Home: from the channels someone subscribed to and those in their pinned sections, then from the others. */
export function freshFirst(shelf: Shelf, my: My, fresh: readonly Video[]): Video[] {
  const near = new Set([...my.subs, ...pinned(shelf, my).flatMap((section) => section.channels)]);
  return [...fresh.filter((video) => near.has(video.c)), ...fresh.filter((video) => !near.has(video.c))];
}

/** One video from the section, another one each day. */
export function pick(section: Section, my: My, day: number, not: string | undefined): string | undefined {
  const free = (list: readonly string[]) => list.filter((vid) => vid !== not && !isSeen(my, vid) && !isStarted(my, vid));
  // What someone pinned goes before what the library happens to have. In a divided section everything was.
  const chosen = section.parts ? [] : free((section.front ?? []).map((pin) => pin.v));
  const some = chosen.length ? chosen : free(section.videos ?? []).slice(0, 8);
  return some.length ? some[day % some.length] : undefined;
}

/** How many of the sections that are not pinned have a video on Home. Others every day. */
export const MORE = 6;

/** The sections that are not pinned and have a turn on Home today. */
export function others(shelf: Shelf, my: My, day: number): Section[] {
  const pins = new Set(pinned(shelf, my).map((section) => section.id));
  const rest = shelf.sections.filter((section) => section.count > 0 && !pins.has(section.id));
  return Array.from({ length: Math.min(MORE, rest.length) }, (_, at) => rest[(day * MORE + at) % rest.length]);
}

/** The series on Home: the one they are in the middle of, or another one every day. */
export function seriesOf(shelf: Shelf, my: My, day: number): Series | undefined {
  const good = (shelf.library?.series ?? []).filter((series) => series.first && series.videos.some((vid) => !isSeen(my, vid)));
  return goingSeries(shelf, my)[0]?.series ?? good[day % good.length];
}

type Picked = { section: Section; vid: string };

/** What Home opens with: the video to go on with, or one to start with, one from each pinned section, and one from some others. */
export function front(shelf: Shelf, my: My, day: number, known: (vid: string) => boolean): { lead: string | undefined; started: boolean; picks: Picked[]; more: Picked[] } {
  const pins = pinned(shelf, my).filter((section) => section.count > 0);
  const going = underway(my).find(known);
  const lead = going ?? pins[0]?.videos?.find((vid) => !isSeen(my, vid));
  const from = (sections: Section[]) =>
    sections.flatMap((section): Picked[] => {
      const vid = pick(section, my, day, lead);
      return vid ? [{ section, vid }] : [];
    });
  const picks = from(pins);
  // A video can be in two sections. Once on the page is enough.
  const more = from(others(shelf, my, day)).filter(({ vid }, at, all) => !picks.some((pick) => pick.vid === vid) && all.findIndex((other) => other.vid === vid) === at);
  return { lead, started: going !== undefined, picks, more };
}

/** Something to play for someone who has queued nothing: the pinned sections in turn, without what is on the page. */
export function mixed(shelf: Shelf, my: My, not: ReadonlySet<string>, here: string | undefined, most: number): string[] {
  const lists = pinned(shelf, my).filter((section) => section.id !== here && section.videos?.length).map((section) => section.videos!.filter((vid) => !not.has(vid) && !isSeen(my, vid)));
  const out = new Set<string>();
  for (let at = 0; out.size < most && lists.some((list) => at < list.length); at += 1) for (const list of lists) if (list[at] && out.size < most) out.add(list[at]);
  return [...out];
}

export type Going = { id: string; seen: number; when: number };

/** The series someone is in the middle of, the last one first. */
export function goingSeries(shelf: Shelf, my: My): (Going & { series: Series })[] {
  return (shelf.library?.series ?? [])
    .flatMap((series) => {
      const seen = series.videos.filter((vid) => isSeen(my, vid)).length;
      return my.series[series.id] && seen < series.videos.length ? [{ id: series.id, seen, when: my.series[series.id], series }] : [];
    })
    .sort((a, b) => b.when - a.when);
}

/** Channels someone is part way through, the last one watched first. */
export function going(my: My): Going[] {
  const channels = new Map<string, Going>();
  const add = (vid: string, when: number, seen: number) => {
    const id = my.cards[vid]?.c;
    if (!id) return;
    const have = channels.get(id) ?? { id, seen: 0, when: 0 };
    channels.set(id, { id, seen: have.seen + seen, when: Math.max(have.when, when) });
  };
  for (const [vid, when] of Object.entries(my.seen)) add(vid, when, 1);
  for (const [vid, [, , when]] of Object.entries(my.at)) if (isStarted(my, vid)) add(vid, when, 0);
  return [...channels.values()].sort((a, b) => b.when - a.when);
}

export const seenOf = (my: My, channel: string) => Object.keys(my.seen).filter((vid) => my.cards[vid]?.c === channel).length;
