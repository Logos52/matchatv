// Lengths, channel pictures and new uploads for what is on the shelf. Without a YouTube key there are
// none, and the site works without them. Each answer is kept once for the whole site and asked for again
// when it is old. YouTube allows keeping them for 30 days, and they are never written into the repository.

import { unstable_cache } from "next/cache";

import { isCut, withoutCutUploadMap } from "@/lib/cut-videos";
import { lasting } from "@/lib/explore";
import { tidy } from "@/lib/shelf";
import { NOTHING_EXTRA, type Extra, type Shelf, type Video } from "@/lib/shelf-types";
import { channelInfos, hasKey, lengths, recent, told, uploads, type Told, type Upload } from "@/lib/youtube";

const HOUR = 3600;
const WEEK = 7 * 24 * HOUR;
/** How many days a new upload stays new, how many of one channel's are shown, and how many in all. */
const DAYS = 30;
const EACH = 2;
const MOST = 300;

/**
 * Next.js finds an answer again by the asking function's own text, and a build changes that text, even from one
 * part of the site to the next. Each would ask YouTube for itself, and a few new versions of the site would use up
 * the day. With a name in place of the text, all of them share one answer. An answer in a new shape needs a new name.
 */
export function named<A extends unknown[], T>(name: string, ask: (...args: A) => Promise<T>): (...args: A) => Promise<T> {
  return Object.assign((...args: A) => ask(...args), { toString: () => name });
}
const kept = <A extends unknown[], T>(name: string, ask: (...args: A) => Promise<T>, revalidate: number) => unstable_cache(named(name, ask), [name], { revalidate });

const keptChannels = kept("youtube-channels", channelInfos, WEEK);
const keptUploads = kept("youtube-latest", uploads, 6 * HOUR);
const keptLengths = kept("youtube-lengths", lengths, WEEK);
/** The rest of the library is asked for apart, so that a video joining the shelf does not ask for thousands again. */
const keptFar = kept("youtube-library-lengths", () => lengths(lasting().map((item) => item.vid).sort()), WEEK);
const keptTold = kept("youtube-video", told, WEEK);

/** The answer, or `instead` when YouTube does not give one. The reason goes to the server's log. */
async function or<T>(answer: Promise<T>, instead: T): Promise<T> {
  try {
    return await answer;
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return instead;
  }
}

const GROUPS = 12;

/** Puts the same ones together every time, so that a channel joining the list only has its own group asked for again. */
export function grouped(items: readonly string[]): string[][] {
  const groups = Array.from({ length: GROUPS }, (): string[] => []);
  for (const item of items.toSorted()) groups[[...item].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7) % GROUPS].push(item);
  return groups.filter((group) => group.length);
}

async function inGroups<T>(items: readonly string[], ask: (group: string[]) => Promise<Record<string, T>>): Promise<Record<string, T>> {
  const out: Record<string, T> = {};
  const groups = grouped(items);
  // A few at a time. A group YouTube does not answer for is left out.
  for (let at = 0; at < groups.length; at += 4) Object.assign(out, ...(await Promise.all(groups.slice(at, at + 4).map((group) => or(ask(group), {})))));
  return out;
}

/** Uploads in the shape of the shelf. One the shelf already has stands there. Cut videos stay off. */
export function onShelf(shelf: Shelf, id: string, found: readonly Upload[]): Video[] {
  return found.flatMap(({ vid, title, when, seconds }) => (shelf.videos[vid] || isCut(vid) ? [] : [{ v: vid, t: tidy(title, shelf.channels[id].name), c: id, d: when.slice(0, 10), n: seconds }]));
}

/** Pages made in the same few minutes share one answer, so building the whole site asks YouTube once. */
const SHARED = 5 * 60_000;
type Asked = { extra: Extra; latest: Map<string, readonly Upload[]> };

/** One place for the whole server. The pages and the data addresses are built apart, and each has its own copy of this file. */
const shared = globalThis as typeof globalThis & { matchaAsked?: Map<string, { at: number; answer: Promise<unknown> }> };

function once<T>(name: string, ask: () => Promise<T>): Promise<T> {
  const all = (shared.matchaAsked ??= new Map());
  const have = all.get(name);
  if (have && Date.now() - have.at < SHARED) return have.answer as Promise<T>;
  const answer = ask();
  all.set(name, { at: Date.now(), answer });
  return answer;
}

const asked = async (shelf: Shelf): Promise<Asked> => (hasKey() ? once("shelf", () => ask(shelf)) : { extra: NOTHING_EXTRA, latest: new Map() });

export const getExtra = async (shelf: Shelf): Promise<Extra> => (await asked(shelf)).extra;

/** What a channel on the list put out last, newest first. This fills the page of one that nobody has picked from. */
export async function getLatest(shelf: Shelf, id: string): Promise<Video[]> {
  const { latest } = await asked(shelf);
  return onShelf(shelf, id, latest.get(id) ?? []);
}

/** Lengths for the whole library, for the pages that are not on the shelf. */
export const getFarLengths = async (): Promise<Record<string, number>> => (hasKey() ? once("library", () => or(keptFar(), {})) : {});

/** What the player needs to know about one video. Asked for when someone opens it, and not before: each video costs a unit. */
export const getTold = async (vid: string): Promise<Told> => (hasKey() ? or(keptTold(vid), { chapters: [] }) : { chapters: [] });

async function ask(shelf: Shelf): Promise<Asked> {
  const listed = Object.entries(shelf.channels).flatMap(([id, { handle }]) => (handle ? [{ id, handle }] : []));
  const [infos, long] = await Promise.all([inGroups(listed.map(({ handle }) => handle), keptChannels), or(keptLengths(Object.keys(shelf.videos).sort()), {})]);
  const faces: Extra["faces"] = {};
  const channelOf = new Map<string, string>();
  for (const { id, handle } of listed) {
    const { face, uploads: list } = infos[handle] ?? {};
    if (face) faces[id] = face;
    if (list) channelOf.set(list, id);
  }
  // Filter after the cache is read, so uploads kept from before a cut still leave.
  const all = withoutCutUploadMap(await inGroups([...channelOf.keys()], keptUploads));
  const since = new Date(Date.now() - DAYS * 24 * HOUR * 1000).toISOString();
  const fresh = recent(all, since, EACH, MOST).flatMap((upload) => onShelf(shelf, channelOf.get(upload.list)!, [upload]));
  return { extra: { faces, lengths: long, fresh }, latest: new Map(Object.entries(all).map(([list, videos]) => [channelOf.get(list)!, videos])) };
}
