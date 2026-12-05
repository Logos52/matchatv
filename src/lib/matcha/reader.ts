// The Chinese view: a transcript turned into lines of tappable words, and the sums the view needs.
// Pure. The timing ideas (the line at a time, stopping at a line's end) follow Tsumugu Core's reader.

import { BANDS, seconds, type Transcript, type Word } from "./schema";

export type Band = (typeof BANDS)[number];
export const isBand = (value: unknown): value is Band => BANDS.includes(value as Band);

/** Where a word's full entry lives. Entry paths come from the dictionary rows in the content folder. */
export const DICT_ORIGIN = "https://tsumugu-ed.com";

/** A row of Tsumugu Core's dictionary files (dict-search/entries-<n>.json). Only these fields are read. */
export type DictEntry = { h: string; k?: string; u?: string; g?: string; py?: string; zy?: string; b?: string | null };
export type Dictionary = ReadonlyMap<string, DictEntry>;

export type Token = {
  text: string;
  /** False for punctuation, spaces and anything else that is not a Chinese word. */
  word: boolean;
  /** Its level, or "" when nothing says. */
  band: Band | "";
  py: string;
  zy: string;
  g: string;
  /** Path of its full entry on the dictionary site, or "" when it has none. */
  entry: string;
};

const HAN = /\p{Script=Han}/u;
/** The longest dictionary word tried when a line has to be cut into words here. */
const LONGEST = 6;

function token(text: string, word: boolean, own?: Word, entry?: DictEntry): Token {
  const band = own?.band ?? entry?.b;
  return { text, word, band: isBand(band) ? band : "", py: own?.py ?? entry?.py ?? "", zy: own?.zy ?? entry?.zy ?? "", g: own?.g ?? entry?.g ?? "", entry: entry?.u ?? "" };
}

/** Text no word list covers: the longest dictionary word at each spot, else one character at a time. */
function cut(text: string, dictionary: Dictionary, out: Token[]): void {
  const chars = [...text];
  let other = "";
  const flush = () => {
    if (other) out.push(token(other, false));
    other = "";
  };
  for (let at = 0; at < chars.length; ) {
    if (!HAN.test(chars[at])) {
      other += chars[at];
      at += 1;
      continue;
    }
    flush();
    let size = Math.min(LONGEST, chars.length - at);
    while (size > 1 && !dictionary.has(chars.slice(at, at + size).join(""))) size -= 1;
    const found = chars.slice(at, at + size).join("");
    out.push(token(found, true, undefined, dictionary.get(found)));
    at += size;
  }
  flush();
}

/**
 * One line as tokens. The words the transcript lists are found in order and keep what it says about
 * them. The dictionary fills in what is missing, and cuts up whatever the list does not cover.
 */
export function tokensOf(text: string, words: readonly Word[] | undefined, dictionary: Dictionary = new Map()): Token[] {
  const out: Token[] = [];
  let at = 0;
  for (const word of words ?? []) {
    const found = word.w ? text.indexOf(word.w, at) : -1;
    if (found < 0) continue;
    cut(text.slice(at, found), dictionary, out);
    out.push(token(word.w, HAN.test(word.w), word, dictionary.get(word.w)));
    at = found + word.w.length;
  }
  cut(text.slice(at), dictionary, out);
  return out;
}

/** One distinct word of a video, as its card shows it. */
export type WordInfo = { text: string; band: Band | ""; py: string; zy: string; g: string; entry: string };
/** A line. `parts` is its text in order: a string is punctuation or other plain text, a number points into `words`. */
export type Line = { start: number; end: number; tr: string; speaker: string; parts: (string | number)[] };
/** A whole transcript, ready for the view. Each distinct word is held once, however often it is said. */
export type Reading = { lines: Line[]; words: WordInfo[] };

export function readingOf(transcript: Transcript, dictionary: Dictionary = new Map()): Reading {
  const words: WordInfo[] = [];
  const seen = new Map<string, number>();
  const lines = transcript.cues.map((cue) => ({
    start: seconds(cue.start) ?? 0,
    end: seconds(cue.end) ?? 0,
    tr: cue.tr ?? "",
    speaker: cue.speaker ?? "",
    parts: tokensOf(cue.text, cue.words, dictionary).map((item) => {
      if (!item.word) return item.text;
      const { text, band, py, zy, g, entry } = item;
      // The same characters can be two words (行 as háng and as xíng), so everything about the word is the key.
      const key = [text, band, py, zy, g, entry].join("\u0000");
      const known = seen.get(key);
      if (known !== undefined) return known;
      seen.set(key, words.length);
      words.push({ text, band, py, zy, g, entry });
      return words.length - 1;
    }),
  }));
  return { lines, words };
}

export function textOf(line: Line, words: readonly WordInfo[]): string {
  return line.parts.map((part) => (typeof part === "number" ? words[part].text : part)).join("");
}

/** A stretch of plain text, or a word with the punctuation that has to stay on its line. */
export type Chunk = string | { word: number; before: string; after: string };

/** Marks that close a phrase. A line never starts with one. */
const CLOSERS = /^[，。！？；：、）」』》〉】”’…—,.!?;:)\]]+/u;
/** Marks that open a phrase. A line never ends with one. */
const OPENERS = /[（「『《〈【“‘(\[]+$/u;

/**
 * A line's parts with each word holding on to its punctuation: the brackets and quotes that open
 * before it and the stops that close after it. The view keeps each of these on one line, so a line
 * never begins with a full stop. Each word is its own box on the page, and a browser will break a line
 * on either side of a box whatever the mark next to it is.
 */
export function chunksOf(parts: Line["parts"]): Chunk[] {
  const out: Chunk[] = [];
  let opening = "";
  parts.forEach((part, index) => {
    if (typeof part === "number") {
      out.push({ word: part, before: opening, after: "" });
      opening = "";
      return;
    }
    let text = opening + part;
    opening = "";
    const last = out[out.length - 1];
    if (typeof last === "object") {
      const close = text.match(CLOSERS)?.[0] ?? "";
      last.after += close;
      text = text.slice(close.length);
    }
    if (typeof parts[index + 1] === "number") {
      opening = text.match(OPENERS)?.[0] ?? "";
      text = text.slice(0, text.length - opening.length);
    }
    if (text) out.push(text);
  });
  return out;
}

/** True when a card would have something to say about the word. */
export function hasCard(word: WordInfo): boolean {
  return Boolean(word.py || word.zy || word.g || word.entry);
}

/** The address of a word's full entry, or "" when it has none. `reading` picks what the entry page shows. */
export function entryHref(word: WordInfo, reading: "pinyin" | "zhuyin"): string {
  if (!word.entry) return "";
  return `${DICT_ORIGIN}/${word.entry.split("/").map(encodeURIComponent).join("/")}?s=trad&r=${reading}&g=en`;
}

/** The line being spoken at `time`: the last one that has started. -1 before the first line. */
export function lineAt(lines: readonly { start: number }[], time: number): number {
  let low = 0;
  let high = lines.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (lines[middle].start <= time) {
      found = middle;
      low = middle + 1;
    } else high = middle - 1;
  }
  return found;
}

type Timed = { start: number; end: number };

/** Where a line stops for looping and pausing: its end, or the start of the next line when that comes first. */
export function stopOf(lines: readonly Timed[], index: number): number {
  const line = lines[index];
  const next = lines[index + 1];
  const end = next ? Math.min(line.end, next.start) : line.end;
  // A line with no length of its own still gets a moment, so it can be looped at all.
  return Math.max(end, line.start + 0.2);
}

/** `line` is the line the video is on (-1 before the first). `inside` is true while it is still being spoken. */
export type Follow = { line: number; inside: boolean };
export const NOWHERE: Follow = { line: -1, inside: false };
/** Time that moves on by more than this past a line's end got there by a jump, not by playing. */
const JUMP = 1.5;

/**
 * Follows the video through the lines. Call it with each new time. `finished` is the line the video has
 * just played to the end of, or -1. Only time that was inside the line a moment ago can finish it, so
 * jumping around the video never does.
 */
export function follow(lines: readonly Timed[], was: Follow, time: number): { now: Follow; finished: number } {
  const line = lineAt(lines, time);
  const now = { line, inside: line >= 0 && time < stopOf(lines, line) };
  if (was.line < 0 || !was.inside) return { now, finished: -1 };
  const stop = stopOf(lines, was.line);
  return { now, finished: time >= stop && time - stop < JUMP ? was.line : -1 };
}

export type Coverage = { words: number; known: number; percent: number | null };

/**
 * How much of the video the viewer already knows: the share of its words at or below their level.
 * Every time a word is said counts, as it does when listening. Words with no level are left out.
 */
export function coverage(reading: Reading, level: Band): Coverage {
  const limit = BANDS.indexOf(level);
  let words = 0;
  let known = 0;
  for (const line of reading.lines) {
    for (const part of line.parts) {
      const band = typeof part === "number" ? reading.words[part].band : "";
      if (!band) continue;
      words += 1;
      if (BANDS.indexOf(band) <= limit) known += 1;
    }
  }
  return { words, known, percent: words ? Math.round((known / words) * 100) : null };
}

/** Comprehensible input: a text is in range when 80 to 95 percent of its words are known. */
export const RANGE = { low: 80, high: 95 } as const;

export function verdict(percent: number | null): "" | "Above your range" | "In your range" | "Easy for you" {
  if (percent === null) return "";
  return percent < RANGE.low ? "Above your range" : percent <= RANGE.high ? "In your range" : "Easy for you";
}

/** "1:05" or "1:02:03" for a line's start. */
export function clock(time: number): string {
  const total = Math.max(0, Math.floor(time));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = String(total % 60).padStart(2, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${secs}` : `${minutes}:${secs}`;
}

/** True when the language tag says Simplified Chinese. A bare "zh" says nothing either way. */
export function isSimplified(lang: string | undefined): boolean {
  return /^(zh|cmn)[-_](hans|cn|sg|my)\b/i.test(lang ?? "");
}

/**
 * A transcript with its Chinese put through `convert`, line by line. Each listed word is found in the
 * line as it was written and then read off the converted line at the same place, because a word
 * converted on its own can come out differently from the same word in its sentence (发 alone becomes 發,
 * inside 头发 it becomes 髮).
 */
export function converted(transcript: Transcript, convert: (text: string) => string, lang = "zh-Hant"): Transcript {
  const cues = transcript.cues.map((cue) => {
    const text = convert(cue.text);
    if (!cue.words) return { ...cue, text };
    const after = [...text];
    const same = [...cue.text].length === after.length;
    let units = 0;
    const words = cue.words.flatMap((word) => {
      if (!same) return [{ ...word, w: convert(word.w) }];
      const found = word.w ? cue.text.indexOf(word.w, units) : -1;
      if (found < 0) return [];
      units = found + word.w.length;
      const from = [...cue.text.slice(0, found)].length;
      return [{ ...word, w: after.slice(from, from + [...word.w].length).join("") }];
    });
    return { ...cue, text, words };
  });
  return { ...transcript, lang, cues };
}
