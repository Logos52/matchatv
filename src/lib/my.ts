// What this person has done: lists, notes, where each video stopped. It lives in this browser alone,
// under one key. Everything here is plain data and pure functions, so it can be tested. The hook that
// ties it to the page is in components/use-my.ts.

export type Line = { s: number; x: string };
export type Note = { when: number; lines: Line[] };
/** Enough about a video to draw its row before, or without, asking the server. */
export type Kept = { t: string; c: string; cn: string; n?: number };

export type My = {
  /** Videos named anywhere below. */
  cards: Record<string, Kept>;
  queue: string[];
  later: string[];
  saved: string[];
  /** Channel ids. */
  subs: string[];
  /** When a video was finished or marked as seen. */
  seen: Record<string, number>;
  /** Where a video stopped: seconds in, its length, and when. */
  at: Record<string, [number, number, number]>;
  notes: Record<string, Note>;
  /** List or pictures, by page. */
  look: Record<string, "list" | "pictures">;
  /** Section ids, once someone has pinned or unpinned one. */
  pins: string[] | null;
  shade: number;
  panel: "open" | "shut";
  /** Play the next video when one ends. */
  auto: boolean;
  /** Pause the video while a note is being written. */
  pause: boolean;
};

export const KEY = "matcha.v1";

export const EMPTY: My = {
  cards: {},
  queue: [],
  later: [],
  saved: [],
  subs: [],
  seen: {},
  at: {},
  notes: {},
  look: {},
  pins: null,
  shade: 2,
  panel: "open",
  auto: true,
  pause: true,
};

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const strings = (value: unknown): string[] => (Array.isArray(value) ? [...new Set(value.filter((item): item is string => typeof item === "string" && item.length > 0 && item.length < 80))] : []);
const number = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

function table<T>(value: unknown, read: (item: unknown) => T | undefined): Record<string, T> {
  const out: Record<string, T> = {};
  if (!isObject(value)) return out;
  for (const [key, item] of Object.entries(value)) {
    const good = read(item);
    if (good !== undefined) out[key] = good;
  }
  return out;
}

/** Reads what was stored, or a backup. Anything that is not in the right shape is left out. */
export function read(value: unknown): My {
  if (!isObject(value)) return EMPTY;
  return {
    cards: table(value.cards, (item) => (isObject(item) && typeof item.t === "string" && typeof item.c === "string" ? { t: item.t, c: item.c, cn: typeof item.cn === "string" ? item.cn : item.c, ...(number(item.n) ? { n: item.n } : {}) } : undefined)),
    queue: strings(value.queue),
    later: strings(value.later),
    saved: strings(value.saved),
    subs: strings(value.subs),
    seen: table(value.seen, (item) => (number(item) ? item : undefined)),
    at: table(value.at, (item) => (Array.isArray(item) && item.length === 3 && item.every(number) ? (item as [number, number, number]) : undefined)),
    notes: table(value.notes, (item) => {
      if (!isObject(item) || !Array.isArray(item.lines)) return undefined;
      const lines = item.lines.flatMap((line) => (isObject(line) && number(line.s) && typeof line.x === "string" && line.x.trim() ? [{ s: Math.floor(line.s), x: line.x }] : []));
      return lines.length ? { when: number(item.when) ? item.when : 0, lines } : undefined;
    }),
    look: table(value.look, (item) => (item === "list" || item === "pictures" ? item : undefined)),
    pins: Array.isArray(value.pins) ? strings(value.pins) : null,
    shade: [1, 2, 3, 4, 5].includes(value.shade as number) ? (value.shade as number) : EMPTY.shade,
    panel: value.panel === "shut" ? "shut" : "open",
    auto: value.auto !== false,
    pause: value.pause !== false,
  };
}

/** Past this share of a video it counts as seen. Most videos end with a goodbye. */
export const DONE = 0.93;
/** Less than this many seconds in is only a look. */
export const STARTED = 10;

export const isSeen = (my: My, vid: string) => my.seen[vid] !== undefined;
export const isStarted = (my: My, vid: string) => !isSeen(my, vid) && (my.at[vid]?.[0] ?? 0) >= STARTED;
/** Seconds left of a video that was started, when its length is known. */
export const leftOf = (my: My, vid: string) => (isStarted(my, vid) && my.at[vid][1] > 0 ? Math.max(0, my.at[vid][1] - my.at[vid][0]) : undefined);

/** Videos in progress, the last one watched first. */
export const underway = (my: My) => Object.keys(my.at).filter((vid) => isStarted(my, vid)).sort((a, b) => my.at[b][2] - my.at[a][2]);

/** Everything watched or started, newest first, with its time. */
export function history(my: My): [string, number][] {
  const when = new Map<string, number>(Object.entries(my.seen));
  for (const [vid, [seconds, , at]] of Object.entries(my.at)) if (seconds >= STARTED || my.seen[vid] !== undefined) when.set(vid, Math.max(at, when.get(vid) ?? 0));
  return [...when].sort((a, b) => b[1] - a[1]);
}

/** The player is `seconds` into a video of `length` seconds. */
export function played(my: My, vid: string, seconds: number, length: number, now: number): My {
  const at = { ...my.at, [vid]: [Math.floor(seconds), Math.round(length), now] as [number, number, number] };
  const done = length > 0 && seconds / length >= DONE;
  if (done && my.seen[vid] === undefined) return { ...my, at, seen: { ...my.seen, [vid]: now } };
  return { ...my, at };
}

export function markSeen(my: My, vid: string, on: boolean, now: number): My {
  if (on) return { ...my, seen: { ...my.seen, [vid]: now } };
  const { [vid]: _seen, ...seen } = my.seen;
  const { [vid]: _at, ...at } = my.at;
  void _seen;
  void _at;
  return { ...my, seen, at };
}

export const toggled = (list: string[], id: string, atFront = false) => (list.includes(id) ? list.filter((item) => item !== id) : atFront ? [id, ...list] : [...list, id]);

/** Adds a line to a video's notes, in the order of the video. */
export function addLine(my: My, vid: string, line: Line, now: number): My {
  const text = line.x.trim();
  if (!text) return my;
  const lines = [...(my.notes[vid]?.lines ?? []), { s: Math.max(0, Math.floor(line.s)), x: text }].sort((a, b) => a.s - b.s);
  return { ...my, notes: { ...my.notes, [vid]: { when: now, lines } } };
}

/** Changes one line. An empty one goes, and a note with no lines goes with it. */
export function editLine(my: My, vid: string, index: number, text: string, now: number): My {
  const note = my.notes[vid];
  if (!note?.lines[index] || note.lines[index].x === text.trim()) return my;
  const lines = note.lines.map((line, at) => (at === index ? { ...line, x: text.trim() } : line)).filter((line) => line.x);
  const { [vid]: _gone, ...rest } = my.notes;
  void _gone;
  return { ...my, notes: lines.length ? { ...rest, [vid]: { when: now, lines } } : rest };
}

/** Videos with notes, the last one written in first. */
export const noted = (my: My): [string, number][] => Object.entries(my.notes).map(([vid, note]): [string, number] => [vid, note.when]).sort((a, b) => b[1] - a[1]);

/** Leaves out the cards nothing points to any more. */
export function pruned(my: My): My {
  const used = new Set([...my.queue, ...my.later, ...my.saved, ...Object.keys(my.seen), ...Object.keys(my.at), ...Object.keys(my.notes)]);
  const cards = Object.fromEntries(Object.entries(my.cards).filter(([vid]) => used.has(vid)));
  return { ...my, cards };
}

/** Puts a backup and what is here together. Nothing on either side is lost. The settings here stay. */
export function merged(here: My, backup: My): My {
  const latest = (a: Record<string, number>, b: Record<string, number>) => {
    const out = { ...a };
    for (const [key, value] of Object.entries(b)) out[key] = Math.max(value, out[key] ?? 0);
    return out;
  };
  const at = { ...here.at };
  for (const [vid, value] of Object.entries(backup.at)) if (!at[vid] || value[2] > at[vid][2]) at[vid] = value;
  const notes = { ...here.notes };
  for (const [vid, note] of Object.entries(backup.notes)) {
    const lines = [...(notes[vid]?.lines ?? [])];
    for (const line of note.lines) if (!lines.some((have) => have.s === line.s && have.x === line.x)) lines.push(line);
    notes[vid] = { when: Math.max(note.when, notes[vid]?.when ?? 0), lines: lines.sort((a, b) => a.s - b.s) };
  }
  const both = (a: string[], b: string[]) => [...new Set([...a, ...b])];
  return {
    ...here,
    cards: { ...backup.cards, ...here.cards },
    queue: both(here.queue, backup.queue),
    later: both(here.later, backup.later),
    saved: both(here.saved, backup.saved),
    subs: both(here.subs, backup.subs),
    seen: latest(here.seen, backup.seen),
    at,
    notes,
    look: { ...backup.look, ...here.look },
    pins: here.pins ?? backup.pins,
  };
}

/** One video's notes for a notes app. Each time is a link to that moment. */
export function markdown(vid: string, card: { t: string; cn: string }, note: Note): string {
  const page = `https://www.youtube.com/watch?v=${vid}`;
  return `# ${card.t}\n\n[${card.cn} on YouTube](${page})\n\n${note.lines.map((line) => `- [${clock(line.s)}](${page}&t=${line.s}s) ${line.x.replace(/\s*\n\s*/g, " ")}`).join("\n")}\n`;
}

/** 72 is "1:12", 5627 is "1:33:47". */
export function clock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const [hours, minutes, rest] = [Math.floor(whole / 3600), Math.floor((whole % 3600) / 60), whole % 60];
  return `${hours ? `${hours}:${String(minutes).padStart(2, "0")}` : minutes}:${String(rest).padStart(2, "0")}`;
}

/** 2025 is "34 min", 5627 is "1 hr 34 min". */
export function mins(seconds: number): string {
  const all = Math.max(1, Math.round(seconds / 60));
  if (all < 60) return `${all} min`;
  return `${Math.floor(all / 60)} hr${all % 60 ? ` ${all % 60} min` : ""}`;
}

const DAY = 86_400_000;
const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0);

/** The heading a day falls under, as in a notes app: Today, Yesterday, Previous 7 days, then the month. */
export function dayGroup(time: number, now: number): string {
  const days = Math.round((midnight(now) - midnight(time)) / DAY);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days <= 7) return "Previous 7 days";
  if (days <= 30) return "Previous 30 days";
  const date = new Date(time);
  return date.toLocaleDateString("en-US", date.getFullYear() === new Date(now).getFullYear() ? { month: "long" } : { month: "long", year: "numeric" });
}

export function grouped(list: [string, number][], now: number): [string, string[]][] {
  const groups = new Map<string, string[]>();
  for (const [vid, time] of list) {
    const name = dayGroup(time, now);
    const have = groups.get(name);
    if (have) have.push(vid);
    else groups.set(name, [vid]);
  }
  return [...groups];
}
