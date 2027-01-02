// YouTube's official data service (YouTube Data API v3), used only when the server has a key in
// YOUTUBE_API_KEY. These functions only ask. What is kept, and for how long, is decided in extra.ts.

import { chaptersIn } from "@/lib/chapters";
import type { Moment } from "@/lib/shelf-types";

const API = "https://www.googleapis.com/youtube/v3/";
const DAY = 86_400;

export const hasKey = () => Boolean(process.env.YOUTUBE_API_KEY?.trim());

/** The answer, or null when there is no such thing. Throws when YouTube does not answer: a wrong key, the day's limit, no connection. */
async function call<T>(what: string, params: Record<string, string>): Promise<T | null> {
  const answer = await fetch(`${API}${what}?${new URLSearchParams({ ...params, key: process.env.YOUTUBE_API_KEY?.trim() ?? "" })}`, { cache: "no-store" });
  if (answer.ok) return (await answer.json()) as T;
  if (answer.status === 404) return null;
  throw new Error(`YouTube answered ${answer.status} to ${what}`);
}

/**
 * Runs `job` over the list, a few at a time. One that fails is left out. When more than a few fail it
 * gives up with an error, so a bad moment is never kept as the answer.
 */
export async function gather<A, B>(list: readonly A[], size: number, job: (item: A) => Promise<B>): Promise<B[]> {
  const out: B[] = [];
  let failed = 0;
  for (let at = 0; at < list.length; at += size)
    for (const result of await Promise.allSettled(list.slice(at, at + size).map(job))) {
      if (result.status === "fulfilled") out.push(result.value);
      else if (++failed > list.length / 10) throw result.reason;
    }
  return out;
}

/** "PT1H2M3S" is 3723 seconds. Live and unknown videos have no length. */
export function secondsOf(duration: string | undefined): number | undefined {
  const found = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(duration ?? "");
  if (!found) return undefined;
  const [days, hours, minutes, seconds] = found.slice(1).map((part) => Number(part ?? 0));
  return days * DAY + hours * 3600 + minutes * 60 + seconds || undefined;
}

/** What is needed about a channel: its picture, and the list YouTube keeps of all its uploads. */
export type ChannelInfo = { face?: string; uploads?: string };

/** Channels by handle. One unit each, of the 10,000 a key has a day. */
export async function channelInfos(handles: readonly string[]): Promise<Record<string, ChannelInfo>> {
  type Answer = { items?: { snippet?: { thumbnails?: Record<string, { url?: string } | undefined> }; contentDetails?: { relatedPlaylists?: { uploads?: string } } }[] };
  const pairs = await gather(handles, 25, async (handle): Promise<[string, ChannelInfo]> => {
    const item = (await call<Answer>("channels", { part: "snippet,contentDetails", forHandle: `@${handle}` }))?.items?.[0];
    const thumbs = item?.snippet?.thumbnails;
    return [handle, { face: thumbs?.medium?.url ?? thumbs?.default?.url, uploads: item?.contentDetails?.relatedPlaylists?.uploads }];
  });
  return Object.fromEntries(pairs.filter(([, info]) => info.face || info.uploads));
}

/** Lengths in seconds. One unit for every 50 videos. */
export async function lengths(ids: readonly string[]): Promise<Record<string, number>> {
  const groups = Array.from({ length: Math.ceil(ids.length / 50) }, (_, at) => ids.slice(at * 50, at * 50 + 50));
  const answers = await gather(groups, 10, (group) => call<{ items?: { id: string; contentDetails?: { duration?: string } }[] }>("videos", { part: "contentDetails", id: group.join(","), maxResults: "50" }));
  const out: Record<string, number> = {};
  for (const answer of answers)
    for (const { id, contentDetails } of answer?.items ?? []) {
      const seconds = secondsOf(contentDetails?.duration);
      if (seconds) out[id] = seconds;
    }
  return out;
}

/** What the player needs to know about one video: its chapters, from its description, and whether someone paid to be in it. One unit. */
export type Told = { chapters: Moment[]; paid?: boolean };
export async function told(vid: string): Promise<Told> {
  const ask = (part: string, fields: string) => call<{ items?: { snippet?: { description?: string }; paidProductPlacementDetails?: { hasPaidProductPlacement?: boolean } }[] }>("videos", { part, id: vid, fields: `items(${fields})` });
  const words = ask("snippet,paidProductPlacementDetails", "snippet(description),paidProductPlacementDetails");
  // The second part is newer. A key that may not read it still gets the chapters.
  const item = (await words.catch(() => ask("snippet", "snippet(description)")))?.items?.[0];
  return { chapters: chaptersIn(item?.snippet?.description ?? ""), ...(item?.paidProductPlacementDetails?.hasPaidProductPlacement ? { paid: true } : {}) };
}

/** `when` is a date and time as YouTube writes them. */
export type Upload = { vid: string; title: string; when: string; seconds: number };

/** A Short is at most three minutes long. */
const SHORT = 180;

/** How many of a channel's last videos are kept, and how few of them are too few. */
const LATEST = 15;
const FEW = 3;

/**
 * The last videos in each list of uploads, newest first. No Shorts and no live streams. One unit for a list, and one
 * for every 50 lengths. A list is 50 long, and past the first 15 it is only read where those are nearly all Shorts.
 */
export async function uploads(lists: readonly string[]): Promise<Record<string, Upload[]>> {
  type Answer = { items?: { snippet?: { title?: string }; contentDetails?: { videoId?: string; videoPublishedAt?: string } }[] };
  const found = await gather(lists, 25, async (list) => {
    const answer = await call<Answer>("playlistItems", { part: "snippet,contentDetails", playlistId: list, maxResults: "50" });
    const videos = (answer?.items ?? []).flatMap(({ snippet, contentDetails }) => {
      const { videoId: vid, videoPublishedAt: when } = contentDetails ?? {};
      return snippet?.title && vid && when ? [{ vid, title: snippet.title, when }] : [];
    });
    return [list, videos] as const;
  });
  const ids = (videos: { vid: string }[]) => videos.map(({ vid }) => vid);
  const long = await lengths(found.flatMap(([, videos]) => ids(videos.slice(0, LATEST))));
  const thin = found.filter(([, videos]) => videos.slice(0, LATEST).filter(({ vid }) => long[vid] > SHORT).length < FEW);
  Object.assign(long, await lengths(thin.flatMap(([, videos]) => ids(videos.slice(LATEST)))));
  return Object.fromEntries(
    found.flatMap(([list, videos]) => {
      const own = videos.flatMap((video) => (long[video.vid] > SHORT ? [{ ...video, seconds: long[video.vid] }] : [])).sort((a, b) => b.when.localeCompare(a.when)).slice(0, LATEST);
      return own.length ? [[list, own]] : [];
    }),
  );
}

/** What came out on `since` or later in all the lists, newest first, and at most `each` from one. */
export function recent(all: Readonly<Record<string, readonly Upload[]>>, since: string, each: number, most: number): (Upload & { list: string })[] {
  return Object.entries(all)
    .flatMap(([list, videos]) => videos.filter(({ when }) => when >= since).slice(0, each).map((video) => ({ ...video, list })))
    .sort((a, b) => b.when.localeCompare(a.when) || a.title.localeCompare(b.title))
    .slice(0, most);
}

/** The title and channel of any public video. This one needs no key. */
export async function lookUp(vid: string): Promise<{ title: string; channel: string; handle?: string } | null> {
  try {
    const page = `https://www.youtube.com/watch?v=${vid}`;
    const answer = await fetch(`https://www.youtube.com/oembed?${new URLSearchParams({ url: page, format: "json" })}`, { next: { revalidate: 7 * DAY } });
    if (!answer.ok) return null;
    const { title, author_name: channel, author_url: address } = (await answer.json()) as { title?: string; author_name?: string; author_url?: string };
    return title && channel ? { title, channel, handle: /\/@([^/?#]+)/.exec(address ?? "")?.[1] } : null;
  } catch {
    return null;
  }
}
