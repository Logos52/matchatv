// The content contract: tiers, networks, shows and transcripts.
// Pure checks only, no file access, so the app, the tests and the check script share one set of rules.
// docs/content.md is the plain-words version of this file.
//
// A network works like a TV channel: one topic (Travel, History) that carries shows. A show is usually
// one creator (what YouTube calls a channel), or a series with episodes in order. Every video on a
// network sits under a show. Tiers group the networks.

export const SHOW_KINDS = ["creator", "series"] as const;
export const FILLS = ["hand", "ai", "both"] as const;
export const ORDERS = ["ranked", "listed", "easiest"] as const;
export const SOURCES = ["captions", "auto", "audio", "file"] as const;
export const BANDS = ["Novice 1", "Novice 2", "A1", "A2", "B1", "B2", "C1", "C2"] as const;
/** A network's colour, for its icon and its show cards. The shades for each theme are in globals.css. */
export const NETWORK_COLORS = ["blue", "orange", "violet", "teal", "sky", "indigo", "red", "pink", "amber", "fuchsia"] as const;

export type ShowKind = (typeof SHOW_KINDS)[number];
export type Fill = (typeof FILLS)[number];
export type Order = (typeof ORDERS)[number];
export type NetworkColor = (typeof NETWORK_COLORS)[number];

export type Tier = { id: string; name: string; about?: string };

/**
 * Picks videos out of a library. `library` names it. `area` and `topic` look at the video's main topic
 * (its first category). Every other key is a card field with the values to accept.
 */
export type SelectRule = { library: string; playlists?: "all" | string[] } & { [field: string]: string | string[] | undefined };

export type Excluded = { vid: string; why?: string };

export type Network = {
  id: string;
  name: string;
  tier: string;
  about?: string;
  /** A Lucide icon name, such as "atom". Without one the network shows "tv". */
  icon?: string;
  /** One of NETWORK_COLORS. Without one the colour is picked from the id, so it stays put. */
  color?: NetworkColor;
  language?: string;
  subtitles?: string;
  reader?: boolean;
  fill?: Fill;
  brief?: string;
  position?: number;
  order?: Order;
  select?: SelectRule[];
  excluded?: Excluded[];
};

export type ItemVideo = { vid: string; title?: string; creator?: string; type?: string; by?: "hand" | "ai"; why?: string; note?: string };
export type Season = { title: string; episodes: ItemVideo[] };

/** One file per show. A creator show lists `videos`; a series lists `seasons`. `select` pulls videos from a library instead of listing them. */
export type Show = {
  id: string;
  network: string;
  title: string;
  kind: ShowKind;
  creator?: string;
  youtube?: string;
  about?: string;
  position?: number;
  order?: Order;
  videos?: ItemVideo[];
  seasons?: Season[];
  select?: SelectRule[];
  excluded?: Excluded[];
};

/** A word of a line. `py` is pinyin, `zy` zhuyin, `g` its meaning in English: the same short names Tsumugu's dictionary rows use. */
export type Word = { w: string; band?: string; py?: string; zy?: string; g?: string };
export type Cue = { start: string; end: string; text: string; tr?: string; speaker?: string; words?: Word[] };
export type Transcript = { videoId: string; lang?: string; source?: (typeof SOURCES)[number]; cues: Cue[] };

const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const VID = /^[A-Za-z0-9_-]{11}$/;
const TIME = /^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?$/;

type Obj = Record<string, unknown>;
const isObj = (value: unknown): value is Obj => typeof value === "object" && value !== null && !Array.isArray(value);
const isStr = (value: unknown): value is string => typeof value === "string";
const isStrList = (value: unknown): value is string[] => Array.isArray(value) && value.every(isStr);
const oneOf = (value: unknown, list: readonly string[]) => isStr(value) && list.includes(value);

export const isId = (value: unknown): value is string => isStr(value) && ID.test(value);
export const isVid = (value: unknown): value is string => isStr(value) && VID.test(value);

/** "1:02:03.5" or "02:03" as seconds, or null when it is not a time. */
export function seconds(time: unknown): number | null {
  if (!isStr(time)) return null;
  const match = TIME.exec(time);
  if (!match) return null;
  const [, hours, minutes, secs, millis] = match;
  return Number(hours ?? 0) * 3600 + Number(minutes) * 60 + Number(secs) + Number(`0.${millis ?? "0"}`);
}

function extraKeys(value: Obj, known: readonly string[], where: string): string[] {
  return Object.keys(value)
    .filter((key) => !known.includes(key))
    .map((key) => `${where}: unknown field "${key}"`);
}

function optionalStrings(value: Obj, keys: readonly string[], where: string): string[] {
  return keys.filter((key) => value[key] !== undefined && !isStr(value[key])).map((key) => `${where}: "${key}" must be text`);
}

export function checkTiers(raw: unknown, where: string): string[] {
  if (!isObj(raw) || !Array.isArray(raw.tiers) || raw.tiers.length === 0) return [`${where}: needs a "tiers" list with at least one tier`];
  const problems: string[] = [];
  const seen = new Set<string>();
  raw.tiers.forEach((tier, index) => {
    const at = `${where}: tier ${index + 1}`;
    if (!isObj(tier)) return void problems.push(`${at} must be an object`);
    if (!isId(tier.id)) problems.push(`${at}: "id" must be lower-case letters, digits and dashes`);
    else if (seen.has(tier.id)) problems.push(`${at}: id "${tier.id}" is used twice`);
    else seen.add(tier.id);
    if (!isStr(tier.name) || !tier.name.trim()) problems.push(`${at}: "name" is missing`);
    problems.push(...optionalStrings(tier, ["about"], at), ...extraKeys(tier, ["id", "name", "about"], at));
  });
  return problems;
}

export type KeptOut = { slug: string; name: string; youtube?: string; why: string };

const KEPT_OUT_KEYS = ["slug", "name", "youtube", "why"] as const;
const HANDLE = /^@[A-Za-z0-9._-]{1,100}$/;

/** keep-out.json: creators that never show anywhere in the app. */
export function checkKeepOut(raw: unknown, where: string): string[] {
  if (!isObj(raw) || !Array.isArray(raw.creators)) return [`${where}: needs a "creators" list`];
  const problems = extraKeys(raw, ["creators"], where);
  const seen = new Set<string>();
  raw.creators.forEach((entry, index) => {
    const at = `${where}: creator ${index + 1}`;
    if (!isObj(entry)) return void problems.push(`${at} must be an object`);
    if (!isStr(entry.slug) || !entry.slug.trim()) problems.push(`${at}: "slug" is missing`);
    else if (seen.has(entry.slug)) problems.push(`${at}: "${entry.slug}" is listed twice`);
    else seen.add(entry.slug);
    if (!isStr(entry.name) || !entry.name.trim()) problems.push(`${at}: "name" is missing`);
    if (!isStr(entry.why) || !entry.why.trim()) problems.push(`${at}: "why" is missing`);
    if (entry.youtube !== undefined && !(isStr(entry.youtube) && HANDLE.test(entry.youtube))) problems.push(`${at}: "youtube" must be a handle, such as "@name"`);
    problems.push(...extraKeys(entry, KEPT_OUT_KEYS, at));
  });
  return problems;
}

function checkSelect(raw: unknown, where: string, problems: string[], playlists: boolean): void {
  if (raw === undefined) return;
  if (!Array.isArray(raw)) return void problems.push(`${where}: "select" must be a list`);
  raw.forEach((rule, index) => {
    const at = `${where}: select ${index + 1}`;
    if (!isObj(rule)) return void problems.push(`${at} must be an object`);
    if (!isStr(rule.library) || !rule.library) problems.push(`${at}: "library" is missing`);
    for (const [key, value] of Object.entries(rule)) {
      if (key === "library") continue;
      if (key === "playlists") {
        if (!playlists) problems.push(`${at}: "playlists" belongs in a network file, where each playlist becomes a show`);
        else if (value !== "all" && !isStrList(value)) problems.push(`${at}: "playlists" must be "all" or a list of playlist slugs`);
      } else if (!isStr(value) && !isStrList(value)) problems.push(`${at}: "${key}" must be text or a list of text`);
    }
  });
}

function checkExcluded(raw: unknown, where: string, problems: string[]): void {
  if (raw === undefined) return;
  if (!Array.isArray(raw)) return void problems.push(`${where}: "excluded" must be a list`);
  raw.forEach((entry, index) => {
    const at = `${where}: excluded ${index + 1}`;
    if (!isObj(entry) || !isVid(entry.vid)) return void problems.push(`${at}: needs a "vid"`);
    problems.push(...optionalStrings(entry, ["why"], at), ...extraKeys(entry, ["vid", "why"], at));
  });
}

const NETWORK_KEYS = ["id", "name", "tier", "about", "icon", "color", "language", "subtitles", "reader", "fill", "brief", "position", "order", "select", "excluded"] as const;

/**
 * `fileId` is the file name without ".json": a network lives in the file named after its id. `isIcon`
 * says whether Lucide has an icon of that name. It is passed in so this file stays free of the icon set.
 */
export function checkNetwork(raw: unknown, where: string, context: { tiers: readonly string[]; fileId?: string; isIcon?: (name: string) => boolean }): string[] {
  if (!isObj(raw)) return [`${where}: must be an object`];
  const problems: string[] = [];
  if (!isId(raw.id)) problems.push(`${where}: "id" must be lower-case letters, digits and dashes`);
  else if (context.fileId !== undefined && raw.id !== context.fileId) problems.push(`${where}: id "${raw.id}" must match the file name`);
  if (!isStr(raw.name) || !raw.name.trim()) problems.push(`${where}: "name" is missing`);
  if (!isStr(raw.tier) || !context.tiers.includes(raw.tier)) problems.push(`${where}: "tier" must be one of ${context.tiers.join(", ")}`);
  if (raw.kind !== undefined) problems.push(`${where}: "kind" is no longer used. A network always carries shows`);
  if (raw.fill !== undefined && !oneOf(raw.fill, FILLS)) problems.push(`${where}: "fill" must be one of ${FILLS.join(", ")}`);
  if (raw.order !== undefined && !oneOf(raw.order, ORDERS)) problems.push(`${where}: "order" must be one of ${ORDERS.join(", ")}`);
  if (raw.color !== undefined && !oneOf(raw.color, NETWORK_COLORS)) problems.push(`${where}: "color" must be one of ${NETWORK_COLORS.join(", ")}`);
  if (raw.icon !== undefined) {
    if (!isId(raw.icon)) problems.push(`${where}: "icon" must be a Lucide icon name, such as "atom" or "heart-pulse"`);
    else if (context.isIcon && !context.isIcon(raw.icon)) problems.push(`${where}: "icon" "${raw.icon}" is not a Lucide icon`);
  }
  if (raw.reader !== undefined && typeof raw.reader !== "boolean") problems.push(`${where}: "reader" must be true or false`);
  if (raw.position !== undefined && typeof raw.position !== "number") problems.push(`${where}: "position" must be a number`);
  problems.push(...optionalStrings(raw, ["about", "language", "subtitles", "brief"], where));
  checkSelect(raw.select, where, problems, true);
  checkExcluded(raw.excluded, where, problems);
  problems.push(...extraKeys(raw, [...NETWORK_KEYS, "kind"], where));
  return problems;
}

const VIDEO_KEYS = ["vid", "title", "creator", "type", "by", "why", "note"] as const;

function checkVideo(raw: unknown, at: string): string[] {
  if (!isObj(raw)) return [`${at} must be an object`];
  const problems: string[] = [];
  if (!isVid(raw.vid)) problems.push(`${at}: "vid" must be an 11 character YouTube video id`);
  if (raw.by !== undefined && !oneOf(raw.by, ["hand", "ai"])) problems.push(`${at}: "by" must be hand or ai`);
  if (raw.account !== undefined) problems.push(`${at}: "account" is called "creator" now`);
  problems.push(...optionalStrings(raw, ["title", "creator", "type", "why", "note"], at));
  problems.push(...extraKeys(raw, [...VIDEO_KEYS, "account"], at));
  return problems;
}

const SHOW_KEYS = ["id", "network", "title", "kind", "creator", "youtube", "about", "position", "order", "videos", "seasons", "select", "excluded"] as const;

/**
 * A show lives in shows/<network>/<id>.json. `fileId` and `folder` are those two names, so a file
 * in the wrong place is caught.
 */
export function checkShow(raw: unknown, where: string, context: { networks: readonly string[]; fileId?: string; folder?: string }): string[] {
  if (!isObj(raw)) return [`${where}: must be an object`];
  const problems: string[] = [];
  if (!isId(raw.id)) problems.push(`${where}: "id" must be lower-case letters, digits and dashes`);
  else if (context.fileId !== undefined && raw.id !== context.fileId) problems.push(`${where}: id "${raw.id}" must match the file name`);
  if (!isStr(raw.network) || !context.networks.includes(raw.network)) problems.push(`${where}: "network" must name an existing network`);
  else if (context.folder !== undefined && raw.network !== context.folder) problems.push(`${where}: network "${raw.network}" must match the folder name`);
  if (!isStr(raw.title) || !raw.title.trim()) problems.push(`${where}: "title" is missing`);
  if (!oneOf(raw.kind, SHOW_KINDS)) problems.push(`${where}: "kind" must be one of ${SHOW_KINDS.join(", ")}`);
  if (raw.order !== undefined && !oneOf(raw.order, ORDERS)) problems.push(`${where}: "order" must be one of ${ORDERS.join(", ")}`);
  if (raw.position !== undefined && typeof raw.position !== "number") problems.push(`${where}: "position" must be a number`);
  problems.push(...optionalStrings(raw, ["creator", "youtube", "about"], where));
  if (raw.videos !== undefined) {
    if (!Array.isArray(raw.videos)) problems.push(`${where}: "videos" must be a list`);
    else raw.videos.forEach((video, index) => problems.push(...checkVideo(video, `${where}: video ${index + 1}`)));
  }
  if (raw.seasons !== undefined) {
    if (!Array.isArray(raw.seasons)) problems.push(`${where}: "seasons" must be a list`);
    else
      raw.seasons.forEach((season, seasonIndex) => {
        const at = `${where}: season ${seasonIndex + 1}`;
        if (!isObj(season)) return void problems.push(`${at} must be an object`);
        if (!isStr(season.title)) problems.push(`${at}: "title" must be text (it may be empty)`);
        if (!Array.isArray(season.episodes)) return void problems.push(`${at}: "episodes" must be a list`);
        season.episodes.forEach((episode, episodeIndex) => problems.push(...checkVideo(episode, `${at}, episode ${episodeIndex + 1}`)));
        problems.push(...extraKeys(season, ["title", "episodes"], at));
      });
  }
  if (raw.seasons !== undefined && raw.kind === "creator") problems.push(`${where}: a creator show lists "videos". "seasons" are for a series`);
  if (raw.videos === undefined && raw.seasons === undefined && raw.select === undefined) problems.push(`${where}: needs "videos", "seasons" or "select"`);
  checkSelect(raw.select, where, problems, false);
  checkExcluded(raw.excluded, where, problems);
  problems.push(...extraKeys(raw, SHOW_KEYS, where));
  return problems;
}

/** `fileVid` is the file name without ".json": a transcript lives in the file named after its video id. */
export function checkTranscript(raw: unknown, where: string, fileVid?: string): string[] {
  if (!isObj(raw)) return [`${where}: must be an object`];
  const problems: string[] = [];
  if (!isVid(raw.videoId)) problems.push(`${where}: "videoId" must be an 11 character YouTube video id`);
  else if (fileVid !== undefined && raw.videoId !== fileVid) problems.push(`${where}: videoId "${raw.videoId}" must match the file name`);
  if (raw.source !== undefined && !oneOf(raw.source, SOURCES)) problems.push(`${where}: "source" must be one of ${SOURCES.join(", ")}`);
  problems.push(...optionalStrings(raw, ["lang"], where), ...extraKeys(raw, ["videoId", "lang", "source", "cues"], where));
  if (!Array.isArray(raw.cues) || raw.cues.length === 0) return [...problems, `${where}: needs a "cues" list with at least one line`];
  let last = -1;
  raw.cues.forEach((cue, index) => {
    const at = `${where}: cue ${index + 1}`;
    if (!isObj(cue)) return void problems.push(`${at} must be an object`);
    const start = seconds(cue.start);
    const end = seconds(cue.end);
    if (start === null || end === null) problems.push(`${at}: "start" and "end" must be times like 00:01:02.500`);
    else {
      if (end < start) problems.push(`${at}: ends before it starts`);
      if (start < last) problems.push(`${at}: starts before the line above it`);
      last = start;
    }
    if (!isStr(cue.text) || !cue.text.trim()) problems.push(`${at}: "text" is missing`);
    problems.push(...optionalStrings(cue, ["tr", "speaker"], at), ...extraKeys(cue, ["start", "end", "text", "tr", "speaker", "words"], at));
    if (cue.words === undefined) return;
    if (!Array.isArray(cue.words)) return void problems.push(`${at}: "words" must be a list`);
    cue.words.forEach((word, wordIndex) => {
      const wordAt = `${at}, word ${wordIndex + 1}`;
      if (!isObj(word) || !isStr(word.w) || !word.w) return void problems.push(`${wordAt}: needs "w", the word itself`);
      if (word.band !== undefined && !oneOf(word.band, BANDS)) problems.push(`${wordAt}: "band" must be one of ${BANDS.join(", ")}`);
      problems.push(...optionalStrings(word, ["py", "zy", "g"], wordAt), ...extraKeys(word, ["w", "band", "py", "zy", "g"], wordAt));
    });
  });
  return problems;
}
