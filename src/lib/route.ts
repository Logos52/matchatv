// The app's addresses. One page component draws them all, so moving between them never reloads the player.

export const LISTS = ["new", "later", "saved", "notes", "watched"] as const;
export type ListId = (typeof LISTS)[number];
export type Tab = "videos" | "channels";

export type Route =
  | { page: "home" }
  /** `part` is one part of a section that is divided. */
  | { page: "section"; id: string; part?: string; tab: Tab }
  | { page: "channel"; id: string }
  | { page: "watch"; vid: string; at?: number }
  | { page: "list"; id: ListId }
  /** The sections as a page of their own, for a phone. */
  | { page: "sections" }
  /** Up next as a page of its own, for a phone. */
  | { page: "next" }
  | { page: "about" };

export const isVid = (text: string) => /^[\w-]{11}$/.test(text);

/** Whole seconds from `t=3234`, `t=3234s` or `t=53m54s`. */
export function startAt(address: string): number | undefined {
  const query = address.includes("?") ? address.slice(address.indexOf("?") + 1).split("#")[0] : "";
  const raw = new URLSearchParams(query).get("t") ?? new URLSearchParams(query).get("start") ?? "";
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
  if (parts.length === 1) {
    if ((LISTS as readonly string[]).includes(kind)) return { page: "list", id: kind as ListId };
    if (kind === "sections" || kind === "next" || kind === "about") return { page: kind };
  }
  return null;
}

export const to = {
  home: "/",
  sections: "/sections",
  next: "/next",
  about: "/about",
  section: (id: string, tab: Tab = "videos", part?: string) => `/section/${encodeURIComponent(id)}${part ? `/${encodeURIComponent(part)}` : ""}${tab === "channels" ? "/channels" : ""}`,
  channel: (id: string) => `/channel/${encodeURIComponent(id)}`,
  watch: (vid: string, at?: number) => (at ? `/watch/${vid}?t=${at}` : `/watch/${vid}`),
  list: (id: ListId) => `/${id}`,
};

export const LIST_NAMES: Record<ListId, string> = { new: "New", later: "Watch later", saved: "Saved", notes: "Notes", watched: "Watched" };
