// The app's addresses. One page component draws them all, so moving between them never reloads the player.

export const LISTS = ["new", "later", "saved", "notes", "watched"] as const;
export type ListId = (typeof LISTS)[number];
export type Tab = "videos" | "channels";

export type Route =
  | { page: "home" }
  | { page: "section"; id: string; tab: Tab }
  | { page: "channel"; id: string }
  | { page: "watch"; vid: string }
  | { page: "list"; id: ListId }
  /** The sections as a page of their own, for a phone. */
  | { page: "sections" }
  /** Up next as a page of its own, for a phone. */
  | { page: "next" }
  | { page: "about" };

export const isVid = (text: string) => /^[\w-]{11}$/.test(text);

export function parse(address: string): Route | null {
  const parts = address.split(/[?#]/)[0].split("/").filter(Boolean);
  let [kind, id] = parts;
  try {
    [kind, id] = [kind, id].map((part) => (part === undefined ? part : decodeURIComponent(part))) as [string, string];
  } catch {
    return null;
  }
  if (!kind) return { page: "home" };
  if (kind === "section" && id && parts.length <= 3 && (parts[2] === undefined || parts[2] === "channels")) return { page: "section", id, tab: parts[2] === "channels" ? "channels" : "videos" };
  if (kind === "channel" && id && parts.length === 2) return { page: "channel", id };
  if (kind === "watch" && id && parts.length === 2 && isVid(id)) return { page: "watch", vid: id };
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
  section: (id: string, tab: Tab = "videos") => `/section/${encodeURIComponent(id)}${tab === "channels" ? "/channels" : ""}`,
  channel: (id: string) => `/channel/${encodeURIComponent(id)}`,
  watch: (vid: string) => `/watch/${vid}`,
  list: (id: ListId) => `/${id}`,
};

export const LIST_NAMES: Record<ListId, string> = { new: "New", later: "Watch later", saved: "Saved", notes: "Notes", watched: "Watched" };
