export const PLAYER_ORIGIN = "https://www.youtube-nocookie.com";

/** True when a window message is the YouTube IFrame API reporting that playback ended (state 0). */
export function isPlayerEnded(origin: string, data: unknown): boolean {
  if (origin !== PLAYER_ORIGIN || typeof data !== "string") return false;
  try {
    const message = JSON.parse(data) as { event?: string; info?: unknown };
    if (message.event === "onStateChange") return message.info === 0;
    const info = message.info as { playerState?: number } | null;
    return message.event === "infoDelivery" && info?.playerState === 0;
  } catch {
    return false;
  }
}

/** What a message says about an ad: one is on, or it is over. Null for every other message. */
export function adIn(origin: string, data: unknown): boolean | null {
  if (origin !== PLAYER_ORIGIN || typeof data !== "string") return null;
  try {
    const { event, info } = JSON.parse(data) as { event?: unknown; info?: unknown };
    if (event === "onAdStart") return true;
    if (event === "onAdEnd") return false;
    return event === "onAdStateChange" && typeof info === "number" ? info > 0 : null;
  } catch {
    return null;
  }
}

/** The name of the event in a message from the player ("onReady", "infoDelivery" and so on), or null when it is not one. */
export function playerEvent(origin: string, data: unknown): string | null {
  if (origin !== PLAYER_ORIGIN || typeof data !== "string") return null;
  try {
    const name = (JSON.parse(data) as { event?: unknown }).event;
    return typeof name === "string" ? name : null;
  } catch {
    return null;
  }
}

export type Language = { code: string; name: string };
/** Captions in one language. `auto`: YouTube wrote them down from the sound. */
export type Track = Language & { auto?: boolean };
/** The captions a video has, the one YouTube begins with, and the languages it can translate them into. */
export type Captions = { tracks: Track[]; first: string; into: Language[] };

export type PlayerInfo = {
  currentTime?: number;
  duration?: number;
  playerState?: number;
  muted?: boolean;
  playbackRate?: number;
  /** 0 to 100. */
  volume?: number;
  /** How much of the video has arrived, 0 to 1. */
  loaded?: number;
  /** YouTube's name for the picture's quality, such as hd1080. */
  quality?: string;
  /** Live right now. */
  stream?: boolean;
  /** How high the player is laid out, in its own pixels. */
  height?: number;
  /** Null: this video has none. */
  captions?: Captions | null;
  /** Captions are on the picture, and the language they are translated into. YouTube does not tell, so these only come from the page itself. */
  shown?: boolean;
  into?: Language | null;
};

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

function trackIn(value: unknown): Track | undefined {
  if (!isObject(value) || typeof value.languageCode !== "string" || !value.languageCode) return undefined;
  const { languageCode: code, languageName, displayName, kind } = value;
  const name = String(displayName || languageName || code);
  // A track with a name of its own can be called "English - English".
  const [a, b] = name.split(" - ");
  return { code, name: a === b ? a : name, ...(kind === "asr" ? { auto: true } : {}) };
}

function captionsIn(value: unknown): Captions | undefined {
  if (!isObject(value)) return undefined;
  const first = trackIn(value.track);
  const listed = Array.isArray(value.tracklist) ? value.tracklist.flatMap((item) => trackIn(item) ?? []) : [];
  // The list leaves out what YouTube wrote itself. Where there is nothing else, only the one in use tells.
  const tracks = listed.length ? listed : first ? [first] : [];
  const into = Array.isArray(value.translationLanguages) ? value.translationLanguages.flatMap((item) => (isObject(item) && typeof item.languageCode === "string" && typeof item.languageName === "string" ? [{ code: item.languageCode, name: item.languageName }] : [])) : [];
  return tracks.length ? { tracks, first: first?.code ?? tracks[0].code, into } : undefined;
}

/**
 * What the player says about itself: infoDelivery, its first full report (initialDelivery), and apiInfoDelivery,
 * which comes when it has captions. Null for anything else (wrong origin, junk, other events).
 */
export function parsePlayerInfo(origin: string, data: unknown): PlayerInfo | null {
  if (origin !== PLAYER_ORIGIN || typeof data !== "string") return null;
  try {
    const { event, info } = JSON.parse(data) as { event?: string; info?: unknown };
    if (!isObject(info)) return null;
    if (event === "apiInfoDelivery") {
      const captions = captionsIn(info.captions);
      return captions ? { captions } : null;
    }
    if (event !== "infoDelivery" && event !== "initialDelivery") return null;
    const { currentTime, duration, playerState, muted, playbackRate, volume, videoLoadedFraction: loaded, playbackQuality: quality, videoData, size } = info;
    const out: PlayerInfo = {};
    if (typeof currentTime === "number") out.currentTime = currentTime;
    if (typeof duration === "number") out.duration = duration;
    if (typeof playerState === "number") out.playerState = playerState;
    if (typeof muted === "boolean") out.muted = muted;
    if (typeof playbackRate === "number" && playbackRate > 0) out.playbackRate = playbackRate;
    if (typeof volume === "number") out.volume = volume;
    if (typeof loaded === "number") out.loaded = loaded;
    if (typeof quality === "string") out.quality = quality;
    if (isObject(videoData) && typeof videoData.isLive === "boolean") out.stream = videoData.isLive;
    if (isObject(size) && typeof size.height === "number") out.height = size.height;
    return out;
  } catch {
    return null;
  }
}

/** The captions in the language someone wants: that one, or another form of it, as zh-TW is of zh. */
export function trackFor(tracks: readonly Track[], lang: string): Track | undefined {
  const [base] = lang.split("-");
  return lang ? (tracks.find(({ code }) => code === lang) ?? tracks.find(({ code }) => code.split("-")[0] === base)) : undefined;
}

const QUALITY: Record<string, string> = { tiny: "144p", small: "240p", medium: "360p", large: "480p", highres: "4320p" };
/** "hd1080" is 1080p. Empty while YouTube has not chosen one yet. */
export const qualityName = (quality: string): string => QUALITY[quality] ?? (/^hd\d+$/.test(quality) ? `${quality.slice(2)}p` : "");

/** Serialized IFrame API command, ready for postMessage. */
export function playerCommand(func: string, args: unknown[] = []): string {
  return JSON.stringify({ event: "command", func, args });
}

export type WatchAction =
  | { type: "toggle" }
  | { type: "seek"; by: number }
  | { type: "seekPercent"; percent: number }
  /** One picture on or back. Only while the video is paused. */
  | { type: "frame"; by: number }
  | { type: "chapter"; by: number }
  | { type: "mute" }
  | { type: "volume"; by: number }
  | { type: "captions" }
  | { type: "size"; by: number }
  | { type: "rate"; by: number }
  | { type: "full" }
  | { type: "wide" }
  | { type: "mini" }
  | { type: "next" }
  | { type: "previous" }
  | { type: "help" };

const KEYS: Record<string, WatchAction> = {
  k: { type: "toggle" },
  " ": { type: "toggle" },
  j: { type: "seek", by: -10 },
  l: { type: "seek", by: 10 },
  ArrowLeft: { type: "seek", by: -5 },
  ArrowRight: { type: "seek", by: 5 },
  Home: { type: "seekPercent", percent: 0 },
  End: { type: "seekPercent", percent: 100 },
  ",": { type: "frame", by: -1 },
  ".": { type: "frame", by: 1 },
  m: { type: "mute" },
  ArrowUp: { type: "volume", by: 5 },
  ArrowDown: { type: "volume", by: -5 },
  c: { type: "captions" },
  "+": { type: "size", by: 1 },
  "=": { type: "size", by: 1 },
  "-": { type: "size", by: -1 },
  "<": { type: "rate", by: -1 },
  ">": { type: "rate", by: 1 },
  f: { type: "full" },
  t: { type: "wide" },
  i: { type: "mini" },
  "?": { type: "help" },
};
const SHIFTED: Record<string, WatchAction> = { N: { type: "next" }, P: { type: "previous" } };

/** What a key does to the video: the same as on YouTube. `jump` is the extra key that turns the arrows to chapters. Null when it does nothing. */
export function watchAction(key: string, shift: boolean, jump = false): WatchAction | null {
  if (jump) return key === "ArrowLeft" ? { type: "chapter", by: -1 } : key === "ArrowRight" ? { type: "chapter", by: 1 } : null;
  if (shift && /^[a-z]$/i.test(key)) return SHIFTED[key.toUpperCase()] ?? null;
  if (/^[0-9]$/.test(key)) return { type: "seekPercent", percent: Number(key) * 10 };
  // With caps lock on, K is still k.
  return KEYS[key.length === 1 ? key.toLowerCase() : key] ?? null;
}

/** The speed one step up or down from this one. YouTube goes from a quarter to twice the speed. */
export const nextRate = (rate: number, by: number): number => Math.min(2, Math.max(0.25, Math.round((rate + by / 4) * 100) / 100));

/** The chapter at this second: its place in the list, or -1 before the first. */
export const chapterAt = (chapters: readonly { at: number }[], time: number): number => chapters.findLastIndex(({ at }) => at <= time);

/** Where to go for the next chapter or the one before. Just into a chapter, back means the one before it. */
export function chapterFrom(chapters: readonly { at: number }[], time: number, by: number): number | undefined {
  const now = chapterAt(chapters, time);
  if (by > 0) return chapters[now + 1]?.at;
  return chapters[now]?.at !== undefined && time - chapters[now].at > 3 ? chapters[now].at : (chapters[now - 1]?.at ?? chapters[0]?.at);
}

/** Seek target in seconds, clamped to [0, duration] (duration 0 or unknown means no upper bound). */
export function seekTarget(current: number, duration: number, action: { by: number } | { percent: number }): number {
  const raw = "by" in action ? current + action.by : (duration * action.percent) / 100;
  return Math.min(Math.max(raw, 0), duration > 0 ? duration : Infinity);
}
