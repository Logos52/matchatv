// Lengths, channel pictures and new uploads for what is on the shelf. Without a YouTube key there are
// none, and the site works without them. Each answer is kept once for the whole site and asked for again
// when it is old. YouTube allows keeping them for 30 days, and they are never written into the repository.

import { unstable_cache } from "next/cache";

import { tidy } from "@/lib/shelf";
import { NOTHING_EXTRA, type Extra, type Shelf, type Video } from "@/lib/shelf-types";
import { channelInfos, hasKey, lengths, uploads, type Upload } from "@/lib/youtube";

const HOUR = 3600;
const WEEK = 7 * 24 * HOUR;
/** How many days a new upload stays new, how many of one channel's are shown, and how many in all. */
const DAYS = 30;
const EACH = 2;
const MOST = 300;

const keptChannels = unstable_cache(channelInfos, ["youtube-channels"], { revalidate: WEEK });
const keptLengths = unstable_cache(lengths, ["youtube-lengths"], { revalidate: WEEK });
const keptUploads = unstable_cache((lists: string[]) => uploads(lists, new Date(Date.now() - DAYS * 24 * HOUR * 1000).toISOString().slice(0, 10), EACH, MOST), ["youtube-uploads"], { revalidate: 6 * HOUR });

/** The answer, or `instead` when YouTube does not give one. The reason goes to the server's log. */
async function or<T>(answer: Promise<T>, instead: T): Promise<T> {
  try {
    return await answer;
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return instead;
  }
}

/** Puts new uploads in the shape of the shelf. One the shelf already has is not new. */
export function freshOn(shelf: Shelf, found: Upload[], channelOf: ReadonlyMap<string, string>): Video[] {
  return found.flatMap(({ vid, title, when, list, seconds }) => {
    const id = channelOf.get(list);
    return id && !shelf.videos[vid] ? [{ v: vid, t: tidy(title, shelf.channels[id].name), c: id, d: when.slice(0, 10), n: seconds }] : [];
  });
}

/** Pages made in the same few minutes share one answer, so building the whole site asks YouTube once. */
const SHARED = 5 * 60_000;
let last: { at: number; answer: Promise<Extra> } | null = null;

export async function getExtra(shelf: Shelf): Promise<Extra> {
  if (!hasKey()) return NOTHING_EXTRA;
  if (!last || Date.now() - last.at > SHARED) last = { at: Date.now(), answer: ask(shelf) };
  return last.answer;
}

async function ask(shelf: Shelf): Promise<Extra> {
  const listed = Object.entries(shelf.channels).flatMap(([id, { handle }]) => (handle ? [{ id, handle }] : []));
  const [infos, long] = await Promise.all([or(keptChannels(listed.map(({ handle }) => handle)), {}), or(keptLengths(Object.keys(shelf.videos).sort()), {})]);
  const faces: Extra["faces"] = {};
  const channelOf = new Map<string, string>();
  for (const { id, handle } of listed) {
    const { face, uploads: list } = infos[handle] ?? {};
    if (face) faces[id] = face;
    if (list) channelOf.set(list, id);
  }
  const found = channelOf.size ? await or(keptUploads([...channelOf.keys()]), []) : [];
  return { faces, lengths: long, fresh: freshOn(shelf, found, channelOf) };
}
