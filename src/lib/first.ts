// What the server sends with a page, so it can be read before anything else has loaded.

import type { First } from "@/components/app";
import { freshFirst, others, pinned, sectionAt, seriesOf } from "@/lib/derive";
import { isCut } from "@/lib/cut-videos";
import { allSeries, bestOf, inTopic } from "@/lib/explore";
import { getExtra, getFarLengths, getLatest } from "@/lib/extra";
import { entry, library, search, texts, type Entry } from "@/lib/library";
import { readKeepOut } from "@/lib/matcha/keep-out";
import { EMPTY } from "@/lib/my";
import { readMoments } from "@/lib/moments";
import { reason } from "@/lib/reason";
import { isVid, parse, sheetOf, type Route } from "@/lib/route";
import { shelf as whole, slice, tidy } from "@/lib/shelf";
import { readStudy } from "@/lib/study";
import type { Channel, Detail, Extra, Sheet, Shelf, Video } from "@/lib/shelf-types";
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

/** On the page of all topics each has a row of these. As many as fit on a wide screen. */
const ROW = 6;
/** A page of results is long enough for anyone at this many. */
const RESULTS = 200;

const dayNow = () => Math.floor(Date.now() / 86_400_000);

/** The videos of a page that is not on the shelf, or null when there is no such page. */
export async function getSheet(route: Route): Promise<Sheet | null> {
  const shelf = whole();
  if (route.page === "channel") return shelf.channels[route.id] ? { videos: await getLatest(shelf, route.id), channels: {}, whole: true } : null;
  const lengths = await getFarLengths();
  const pack = (items: Entry[], more: Partial<Sheet> = {}): Sheet => {
    const channels: Sheet["channels"] = {};
    const videos = items.map((item) => {
      const video = videoOf(shelf, item);
      if (!shelf.channels[video.c]) channels[video.c] ??= { name: item.channel, count: 0 };
      return { ...video, ...(lengths[item.vid] ? { n: lengths[item.vid] } : {}), k: item.contentType, l: item.level, g: item.categories };
    });
    return { videos, channels, whole: true, ...more };
  };
  if (route.page === "search") return route.q ? pack(search(route.q, RESULTS)) : null;
  if (route.page === "series") {
    const one = allSeries().find((item) => item.id === route.id);
    return one ? pack(one.items, { intro: one.intro, notes: one.notes }) : null;
  }
  if (route.page !== "explore") return null;
  if (!route.id) {
    const best = Object.entries(bestOf(ROW, dayNow()));
    return pack(best.flatMap(([, items]) => items), { best: Object.fromEntries(best.map(([id, items]) => [id, items.map((item) => item.vid)])) });
  }
  const topic = shelf.library!.topics.find((item) => item.id === route.id);
  if (!topic || (route.topic && !topic.topics!.some((item) => item.id === route.topic))) return null;
  return pack(inTopic(route.id));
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
  const study = detail ? readStudy(vid) : undefined;
  return detail && { ...detail, ...readMoments(vid), ...(study ? { study } : {}) };
}

async function getText(vid: string): Promise<Detail | null> {
  const shelf = whole();
  const item = entry(vid);
  if (item) {
    const long = texts(vid);
    if (shelf.videos[vid]) return long;
    const video = videoOf(shelf, item);
    return { ...long, video, channel: shelf.channels[video.c] ? undefined : { name: item.channel, count: 0 } };
  }
  if (shelf.videos[vid]) return {};
  // A cut video is not brought back as a kept upload.
  if (isCut(vid)) return null;
  // A new upload that someone kept. It is shown when its channel is one of ours.
  const found = await lookUp(vid);
  const id = found?.handle?.toLowerCase();
  if (!found || !id || !shelf.channels[id] || readKeepOut().keepOut.handles.has(`@${id}`)) return null;
  return { video: { v: vid, t: tidy(found.title, found.channel), c: id } };
}

/** Any video on YouTube, for someone who has its link. `kept`: its channel is on the keep-out list. Null when YouTube does not know it, or does not let it play elsewhere. */
export async function getAny(vid: string): Promise<{ video: Video; channel: Channel } | { kept: string } | null> {
  const shelf = whole();
  const here = isVid(vid) ? (shelf.videos[vid] ?? (await getText(vid))?.video) : undefined;
  if (here) return { video: here, channel: shelf.channels[here.c] ?? { name: entry(vid)?.channel ?? here.c, count: 0 } };
  const found = isVid(vid) ? await lookUp(vid) : null;
  if (!found) return null;
  const { keepOut } = readKeepOut();
  const handle = found.handle?.toLowerCase();
  if ((handle && keepOut.handles.has(`@${handle}`)) || keepOut.creators.some((creator) => plain(creator.name) === plain(found.channel))) return { kept: found.channel };
  // The library can have the channel without its handle.
  const far = library().find((item) => plain(item.channel) === plain(found.channel));
  const id = listedAs(shelf, found.channel) ?? (far ? channelId(shelf, far) : (handle ?? plain(found.channel)));
  return { video: { v: vid, t: tidy(found.title, found.channel), c: id }, channel: shelf.channels[id] ?? { name: found.channel, count: 0, ...(found.handle ? { handle: found.handle } : {}) } };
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
  let fresh = (route.page === "home" ? freshFirst(shelf, EMPTY, all.fresh) : all.fresh).slice(0, 3);

  // The rest of a long page comes a moment later.
  const today = dayNow();
  const homeSeries = route.page === "home" ? seriesOf(shelf, EMPTY, today) : undefined;
  const found = homeSeries ? await getSheet({ page: "series", id: homeSeries.id }) : sheetOf(route) ? await getSheet(route) : null;
  if ((route.page === "explore" || (route.page === "series" && route.id)) && !found) return null;
  const own = route.page === "explore" && route.topic ? found!.videos.filter((video) => video.g!.includes(route.topic!)) : (found?.videos ?? []);
  const sheet = found && (route.page === "explore" && route.id ? { ...found, videos: own.slice(0, SCREEN), whole: false } : found);

  const turn = route.page === "home" ? others(shelf, EMPTY, today) : [];
  if (route.page === "home") [...pins, ...turn].forEach((one) => add(one.videos, 9));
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
    // One the site doesn't know can still be in someone's own lists. Their browser knows.
    detail = upload ? { video: upload } : ((await getDetail(route.vid)) ?? {});
    add([route.vid], 1);
    const by = shelf.videos[route.vid]?.c ?? detail.video?.c;
    add(by ? shelf.channels[by]?.videos : undefined, 8);
  }
  add(lead, 8);

  const library = route.page === "home" || route.page === "explore" || route.page === "series";
  const part = slice(shelf, { videos: [...need], section: section ?? pins[0]?.id, channel, library });
  // Home has a series on it, and no topics.
  if (route.page === "home") part.library = { ...shelf.library!, topics: [] };
  // The first videos of a section that is on the page stand in for the section until the rest is here.
  part.sections = part.sections.map((item) => {
    const own = shelf.sections.find((one) => one.id === item.id)!;
    return item.pin || item.id === section || turn.includes(own) ? { ...item, videos: own.videos!.filter((vid) => part.videos[vid]) } : item;
  });
  return { path, route, shelf: part, extra: some(all, [...need, ...fresh.map((item) => item.v)], [...Object.keys(part.channels), ...(sheet?.videos ?? []).map((item) => item.c), ...fresh.map((item) => item.c)], fresh), detail, sheet, day: today };
}

