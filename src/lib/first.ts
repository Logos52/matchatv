// What the server sends with a page, so it can be read before anything else has loaded.

import type { First } from "@/components/app";
import { pinned, sectionAt } from "@/lib/derive";
import { getExtra } from "@/lib/extra";
import { entry, library, search, summary, type Entry } from "@/lib/library";
import { readKeepOut } from "@/lib/matcha/keep-out";
import { EMPTY } from "@/lib/my";
import { readMoments } from "@/lib/moments";
import { reason } from "@/lib/reason";
import { isVid, parse, type Route } from "@/lib/route";
import { shelf as whole, slice, tidy } from "@/lib/shelf";
import type { Channel, Detail, Extra, Shelf, Video } from "@/lib/shelf-types";
import { lookUp } from "@/lib/youtube";

/** As many videos as fill a tall screen. The rest come with the shelf a moment later. */
const SCREEN = 24;

const plain = (text: string) => text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Channel ids by name, worked out once for a shelf. The library asks for thousands. */
const names = new WeakMap<Shelf, Map<string, string>>();
function listedAs(shelf: Shelf, name: string): string | undefined {
  let ids = names.get(shelf);
  if (!ids) {
    ids = new Map();
    for (const [id, channel] of Object.entries(shelf.channels)) if (!ids.has(plain(channel.name))) ids.set(plain(channel.name), id);
    names.set(shelf, ids);
  }
  return ids.get(plain(name));
}

/** A channel's id: from the channel list when it is there, or from the library. */
function channelId(shelf: Shelf, item: Entry): string {
  const listed = listedAs(shelf, item.channel);
  if (listed) return listed;
  return shelf.channels[item.channelSlug] ? `x-${item.channelSlug}` : item.channelSlug;
}

const videoOf = (shelf: Shelf, item: Entry): Video => shelf.videos[item.vid] ?? { v: item.vid, t: tidy(item.title, item.channel), c: channelId(shelf, item), w: reason(item.whyHn) };

/** Library videos that match, with the channels they need. */
export function find(text: string): { videos: Video[]; channels: Record<string, Channel> } {
  const shelf = whole();
  const channels: Record<string, Channel> = {};
  const videos = search(text).map((item) => {
    const video = videoOf(shelf, item);
    if (!shelf.channels[video.c]) channels[video.c] ??= { name: item.channel, count: 0 };
    return video;
  });
  return { videos, channels };
}

/** A channel that is in the library but not on the list, with all its videos. Pinned ones first. */
export function otherChannel(id: string): { channel: Channel; videos: Video[] } | null {
  const shelf = whole();
  const pins = shelf.channels[id];
  if (pins && !pins.more) return null;
  const own = library().filter((item) => item.shelfLife !== "news" && channelId(shelf, item) === id).sort((a, b) => b.score - a.score || b.recommenders - a.recommenders);
  const first = new Set(pins?.videos);
  const videos = [...[...first].map((vid) => shelf.videos[vid]), ...own.filter((item) => !first.has(item.vid)).map((item) => videoOf(shelf, item))];
  return videos.length ? { channel: { name: pins?.name ?? own[0].channel, count: videos.length }, videos } : null;
}

/** The long text for a video, and the video itself when it is not on the shelf. Null when the site does not carry it. */
export async function getDetail(vid: string): Promise<Detail | null> {
  const detail = isVid(vid) ? await getText(vid) : null;
  // What was written for this site is shorter than the library's own text, and comes with moments.
  return detail && { ...detail, ...readMoments(vid) };
}

async function getText(vid: string): Promise<Detail | null> {
  const shelf = whole();
  const item = entry(vid);
  if (item) {
    const about = summary(vid);
    if (shelf.videos[vid]) return { about };
    const video = videoOf(shelf, item);
    return { about, video, channel: shelf.channels[video.c] ? undefined : { name: item.channel, count: 0 } };
  }
  if (shelf.videos[vid]) return {};
  // A new upload that someone kept. It is shown when its channel is one of ours.
  const found = await lookUp(vid);
  const id = found?.handle?.toLowerCase();
  if (!found || !id || !shelf.channels[id] || readKeepOut().keepOut.handles.has(`@${id}`)) return null;
  return { video: { v: vid, t: tidy(found.title, found.channel), c: id } };
}

const some = (extra: Extra, videos: string[], channels: string[], fresh: Video[]): Extra => ({
  lengths: Object.fromEntries(videos.flatMap((vid) => (extra.lengths[vid] ? [[vid, extra.lengths[vid]]] : []))),
  faces: Object.fromEntries(channels.flatMap((id) => (extra.faces[id] ? [[id, extra.faces[id]]] : []))),
  fresh,
});

/** Everything a page needs for its first screen, or null when there is no such page. */
export async function getFirst(path: string): Promise<(First & { route: Route }) | null> {
  const route = parse(path);
  if (!route) return null;
  const shelf = whole();
  const all = await getExtra(shelf);
  const pins = pinned(shelf, EMPTY);
  const lead = pins.find((section) => section.count)?.videos ?? [];
  const need = new Set<string>();
  const add = (list: readonly string[] | undefined, most: number) => list?.slice(0, most).forEach((vid) => need.add(vid));
  let section: string | undefined;
  let channel: string | undefined;
  let detail: Detail | null = null;
  let fresh = all.fresh.slice(0, 3);

  if (route.page === "home") pins.forEach((pin) => add(pin.videos, 9));
  if (route.page === "section") {
    const own = sectionAt(shelf.sections, route.id, route.part);
    if (!own) return null;
    section = route.id;
    add(own.videos, SCREEN);
  }
  if (route.page === "channel") {
    channel = route.id;
    if (shelf.channels[channel]) {
      add(shelf.channels[channel].videos, SCREEN);
      fresh = [...new Set([...fresh, ...all.fresh.filter((item) => item.c === channel)])];
    } else if (!otherChannel(channel)) return null;
  }
  if (route.page === "list" && route.id === "new") fresh = all.fresh;
  if (route.page === "watch") {
    const upload = all.fresh.find((item) => item.v === route.vid);
    detail = upload ? { video: upload } : await getDetail(route.vid);
    if (!detail) return null;
    add([route.vid], 1);
    const by = shelf.videos[route.vid]?.c ?? detail.video?.c;
    add(by ? shelf.channels[by]?.videos : undefined, 8);
  }
  add(lead, 8);

  const part = slice(shelf, { videos: [...need], section: section ?? pins[0]?.id, channel });
  // A pinned section's first videos stand in for the section until the rest is here.
  part.sections = part.sections.map((item) => {
    const own = shelf.sections.find((one) => one.id === item.id)!;
    return item.pin || item.id === section ? { ...item, videos: own.videos!.filter((vid) => part.videos[vid]) } : item;
  });
  const day = Math.floor(Date.now() / 86_400_000);
  return { path, route, shelf: part, extra: some(all, [...need, ...fresh.map((item) => item.v)], [...Object.keys(part.channels), ...fresh.map((item) => item.c)], fresh), detail, day };
}

