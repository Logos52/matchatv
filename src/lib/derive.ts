// What to show, worked out from the shelf and from what this person has done.

import { isSeen, isStarted, underway, type My } from "@/lib/my";
import type { Section, Shelf, Video } from "@/lib/shelf-types";

export const pinned = (shelf: Shelf, my: My): Section[] => {
  if (my.pins) return my.pins.flatMap((id) => shelf.sections.find((section) => section.id === id) ?? []);
  return shelf.sections.filter((section) => section.pin).sort((a, b) => a.pin! - b.pin!);
};

/** The section a channel is opened in: the one that is open when it holds the channel, or the first that does. */
export const homeOf = (shelf: Shelf, channel: string, open?: string): Section | undefined => {
  const holds = shelf.sections.filter((section) => section.channels.includes(channel));
  return holds.find((section) => section.id === open) ?? holds[0];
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

/** One video from the section, another one each day. */
export function pick(section: Section, my: My, day: number, not: string | undefined): string | undefined {
  const some = (section.videos ?? []).filter((vid) => vid !== not && !isSeen(my, vid) && !isStarted(my, vid)).slice(0, 8);
  return some.length ? some[day % some.length] : undefined;
}

/** What Home opens with: the video to go on with, or one to start with, and one from each pinned section. */
export function front(shelf: Shelf, my: My, day: number, known: (vid: string) => boolean): { lead: string | undefined; started: boolean; picks: { section: Section; vid: string }[] } {
  const pins = pinned(shelf, my).filter((section) => section.count > 0);
  const going = underway(my).find(known);
  const lead = going ?? pins[0]?.videos?.find((vid) => !isSeen(my, vid));
  const picks = pins.flatMap((section) => {
    const vid = pick(section, my, day, lead);
    return vid ? [{ section, vid }] : [];
  });
  return { lead, started: going !== undefined, picks };
}

/** Something to play for someone who has queued nothing: the pinned sections in turn, without what is on the page. */
export function mixed(shelf: Shelf, my: My, not: ReadonlySet<string>, here: string | undefined, most: number): string[] {
  const lists = pinned(shelf, my).filter((section) => section.id !== here && section.videos?.length).map((section) => section.videos!.filter((vid) => !not.has(vid) && !isSeen(my, vid)));
  const out = new Set<string>();
  for (let at = 0; out.size < most && lists.some((list) => at < list.length); at += 1) for (const list of lists) if (list[at] && out.size < most) out.add(list[at]);
  return [...out];
}

export type Going = { id: string; seen: number; when: number };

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
