// The app's addresses. One page component draws them all, so moving between them never reloads the player.

export const LISTS = ["new", "later", "saved", "notes", "watched"] as const;
export type ListId = (typeof LISTS)[number];
/** The views in the rail. Each has its own list at the side. */
export type View = "shelves" | "explore" | "series";
export type Tab = "videos" | "channels";

export type Route =
  | { page: "home" }
  /** `part` is one part of a section that is divided. */
  | { page: "section"; id: string; part?: string; tab: Tab }
  | { page: "channel"; id: string }
  | { page: "watch"; vid: string; at?: number }
  | { page: "list"; id: ListId }
  /** A list someone made. Only their own browser knows it. */
  | { page: "own"; id: string }
  /** The library by topic: all of it, one topic, or a narrower one in it. */
  | { page: "explore"; id?: string; topic?: string }
  | { page: "series"; id?: string }
  | { page: "search"; q: string }
  /** The sections as a page of their own, for a phone. */
  | { page: "sections" }
  /** Up next as a page of its own, for a phone. */
  | { page: "next" }
  /** What someone hid, to show it again. */
  | { page: "hidden" }
  | { page: "about" };

export const isVid = (text: string) => /^[\w-]{11}$/.test(text);

const queryOf = (address: string) => new URLSearchParams(address.includes("?") ? address.slice(address.indexOf("?") + 1).split("#")[0] : "");

/** Whole seconds from `t=3234`, `t=3234s` or `t=53m54s`. */
export function startAt(address: string): number | undefined {
  const query = queryOf(address);
  const raw = query.get("t") ?? query.get("start") ?? "";
  const found = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(raw);
  const start = found ? found.slice(1).reduce((sum, part) => sum * 60 + Number(part ?? 0), 0) : 0;
  return start || undefined;
}

export function parse(address: string): Route | null {
  const at = startAt(address);
  let parts = address.split(/[?#]/)[0].split("/").filter(Boolean);
  try {
    parts = parts.map(decodeURIComponent);
  } catch {
    return null;
  }
  const [kind, id, ...rest] = parts;
  if (!kind) return { page: "home" };
  if (kind === "section" && id) {
    const tab = rest.at(-1) === "channels" ? "channels" : "videos";
    const [part, ...none] = tab === "channels" ? rest.slice(0, -1) : rest;
    return none.length || part === "channels" ? null : { page: "section", id, ...(part ? { part } : {}), tab };
  }
  if (kind === "channel" && id && parts.length === 2) return { page: "channel", id };
  if (kind === "watch" && id && parts.length === 2 && isVid(id)) return { page: "watch", vid: id, ...(at ? { at } : {}) };
  if (kind === "list" && id && parts.length === 2) return { page: "own", id };
  if (kind === "explore" && parts.length <= 3) return { page: "explore", ...(id ? { id } : {}), ...(rest[0] ? { topic: rest[0] } : {}) };
  if (kind === "series" && parts.length <= 2) return { page: "series", ...(id ? { id } : {}) };
  if (kind === "search" && parts.length === 1) return { page: "search", q: queryOf(address).get("q")?.trim() ?? "" };
  if (parts.length === 1) {
    if ((LISTS as readonly string[]).includes(kind)) return { page: "list", id: kind as ListId };
    if (kind === "sections" || kind === "next" || kind === "hidden" || kind === "about") return { page: kind };
  }
  return null;
}

export const to = {
  home: "/",
  sections: "/sections",
  next: "/next",
  hidden: "/hidden",
  about: "/about",
  section: (id: string, tab: Tab = "videos", part?: string) => `/section/${encodeURIComponent(id)}${part ? `/${encodeURIComponent(part)}` : ""}${tab === "channels" ? "/channels" : ""}`,
  channel: (id: string) => `/channel/${encodeURIComponent(id)}`,
  watch: (vid: string, at?: number) => (at ? `/watch/${vid}?t=${at}` : `/watch/${vid}`),
  list: (id: ListId) => `/${id}`,
  own: (id: string) => `/list/${encodeURIComponent(id)}`,
  explore: (id?: string, topic?: string) => ["/explore", ...[id, topic].flatMap((part) => (part ? [encodeURIComponent(part)] : []))].join("/"),
  series: (id?: string) => (id ? `/series/${encodeURIComponent(id)}` : "/series"),
  search: (q: string) => `/search?${new URLSearchParams({ q })}`,
};

/** The view a page belongs to. A channel, a video or a search can be opened from any of them. */
export function viewOf(route: Route): View | null {
  if (route.page === "explore" || route.page === "series") return route.page;
  return route.page === "channel" || route.page === "watch" || route.page === "search" || route.page === "hidden" ? null : "shelves";
}

/** Where the videos of a page come from when they are not on the shelf. Narrower topics share their topic's. A channel's are its latest uploads. */
export function sheetOf(route: Route): string | null {
  if (route.page === "explore") return to.explore(route.id);
  if (route.page === "series") return route.id ? to.series(route.id) : null;
  if (route.page === "channel") return to.channel(route.id);
  return route.page === "search" && route.q ? to.search(route.q) : null;
}

export const LIST_NAMES: Record<ListId, string> = { new: "New", later: "Watch later", saved: "Saved", notes: "Notes", watched: "Watched" };

/** The video a YouTube link leads to, and where in it. Undefined for anything else. */
export function linkIn(text: string): { vid: string; at?: number } | undefined {
  let url: URL;
  try {
    url = new URL(/^https?:/i.test(text.trim()) ? text.trim() : `https://${text.trim()}`);
  } catch {
    return undefined;
  }
  const host = url.hostname.toLowerCase().replace(/^(?:www|m|music)\./, "");
  const [first = "", second = ""] = url.pathname.split("/").filter(Boolean);
  let vid = "";
  if (host === "youtu.be") vid = first;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") vid = first === "watch" ? (url.searchParams.get("v") ?? "") : ["shorts", "live", "embed", "v"].includes(first) ? second : "";
  if (!isVid(vid)) return undefined;
  const at = startAt(url.search);
  return { vid, ...(at ? { at } : {}) };
}
