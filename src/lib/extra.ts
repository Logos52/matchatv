// Lengths, channel pictures and new uploads for what is on the shelf. Without a YouTube key there are
// none, and the site works without them. Each answer is kept once for the whole site and asked for again
// when it is old. YouTube allows keeping them for 30 days, and they are never written into the repository.

import { unstable_cache } from "next/cache";

import { isCut, withoutCutUploadMap } from "@/lib/cut-videos";
import { lasting } from "@/lib/explore";
import { tidy } from "@/lib/shelf";
import { NOTHING_EXTRA, type Extra, type Shelf, type Video } from "@/lib/shelf-types";
import { channelInfos, hasKey, lengths, recent, uploads, type Upload } from "@/lib/youtube";

const HOUR = 3600;
const WEEK = 7 * 24 * HOUR;
/** How many days a new upload stays new, how many of one channel's are shown, and how many in all. */
const DAYS = 30;
const EACH = 2;
const MOST = 300;

const keptChannels = unstable_cache(channelInfos, ["youtube-channels"], { revalidate: WEEK });
const keptLengths = unstable_cache(lengths, ["youtube-lengths"], { revalidate: WEEK });
/** The rest of the library is asked for apart, so that a video joining the shelf does not ask for thousands again. */
const keptFar = unstable_cache(() => lengths(lasting().map((item) => item.vid).sort()), ["youtube-library-lengths"], { revalidate: WEEK });
const keptUploads = unstable_cache(uploads, ["youtube-latest"], { revalidate: 6 * HOUR });

/** The answer, or `instead` when YouTube does not give one. The reason goes to the server's log. */
async function or<T>(answer: Promise<T>, instead: T): Promise<T> {
  try {
    return await answer;
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return instead;
  }
}

/** Uploads in the shape of the shelf. One the shelf already has stands there. Cut videos stay off. */
export function onShelf(shelf: Shelf, id: string, found: readonly Upload[]): Video[] {
  return found.flatMap(({ vid, title, when, seconds }) => (shelf.videos[vid] || isCut(vid) ? [] : [{ v: vid, t: tidy(title, shelf.channels[id].name), c: id, d: when.slice(0, 10), n: seconds }]));
}

/** Pages made in the same few minutes share one answer, so building the whole site asks YouTube once. */
const SHARED = 5 * 60_000;
type Asked = { extra: Extra; latest: Map<string, readonly Upload[]> };
let last: { at: number; answer: Promise<Asked> } | null = null;

async function asked(shelf: Shelf): Promise<Asked> {
  if (!hasKey()) return { extra: NOTHING_EXTRA, latest: new Map() };
  if (!last || Date.now() - last.at > SHARED) last = { at: Date.now(), answer: ask(shelf) };
  return last.answer;
}

export const getExtra = async (shelf: Shelf): Promise<Extra> => (await asked(shelf)).extra;

/** What a channel on the list put out last, newest first. This fills the page of one that nobody has picked from. */
export async function getLatest(shelf: Shelf, id: string): Promise<Video[]> {
  const { latest } = await asked(shelf);
  return onShelf(shelf, id, latest.get(id) ?? []);
}

let far: { at: number; answer: Promise<Record<string, number>> } | null = null;

/** Lengths for the whole library, for the pages that are not on the shelf. */
export async function getFarLengths(): Promise<Record<string, number>> {
  if (!hasKey()) return {};
  if (!far || Date.now() - far.at > SHARED) far = { at: Date.now(), answer: or(keptFar(), {}) };
  return far.answer;
}

async function ask(shelf: Shelf): Promise<Asked> {
  const listed = Object.entries(shelf.channels).flatMap(([id, { handle }]) => (handle ? [{ id, handle }] : []));
  const [infos, long] = await Promise.all([or(keptChannels(listed.map(({ handle }) => handle)), {}), or(keptLengths(Object.keys(shelf.videos).sort()), {})]);
  const faces: Extra["faces"] = {};
  const channelOf = new Map<string, string>();
  for (const { id, handle } of listed) {
    const { face, uploads: list } = infos[handle] ?? {};
    if (face) faces[id] = face;
    if (list) channelOf.set(list, id);
  }
  // Filter after the cache is read, so uploads kept from before a cut still leave.
  const all = withoutCutUploadMap(channelOf.size ? await or(keptUploads([...channelOf.keys()].sort()), {}) : {});
  const since = new Date(Date.now() - DAYS * 24 * HOUR * 1000).toISOString();
  const fresh = recent(all, since, EACH, MOST).flatMap((upload) => onShelf(shelf, channelOf.get(upload.list)!, [upload]));
  return { extra: { faces, lengths: long, fresh }, latest: new Map(Object.entries(all).map(([list, videos]) => [channelOf.get(list)!, videos])) };
}
