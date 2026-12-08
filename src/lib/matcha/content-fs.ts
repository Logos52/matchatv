// Reads the content folders from disk. No "server-only" here so the check script and the tests can use it.
//
// Public content lives in this repo under data/matcha. Private content lives outside it:
// the folder named by MATCHA_CONTENT, or ./content when that folder exists (it is gitignored).

import fs from "node:fs";
import path from "node:path";

import { Converter } from "opencc-js/cn2t";

import type { Card, Category, Playlist } from "@/lib/types";

import { isLucideIcon } from "./icons";
import { readKeepOut, type KeepOut } from "./keep-out";
import { converted, isSimplified, type DictEntry } from "./reader";
import { checkNetwork, checkShow, checkTiers, checkTranscript, isVid, type Network, type Show, type Tier, type Transcript } from "./schema";
import { isKeptOutShow, type Library } from "./select";

export type Loaded = {
  tiers: Tier[];
  networks: Network[];
  /** Network id to the show files written for it. */
  shows: Map<string, Show[]>;
  /** Library name to the folder that holds its index.json. */
  libraries: Map<string, string>;
  /** Creators that never show anywhere: keep-out.json in the public folder. */
  keepOut: KeepOut;
  problems: string[];
  notes: string[];
};

export const PUBLIC_DIR = path.join(process.cwd(), "data", "matcha");
export const PUBLIC_LIBRARIES: Record<string, string> = { hackertube: path.join(process.cwd(), "data", "catalog") };

export function privateDir(): string | null {
  const named = process.env.MATCHA_CONTENT?.trim();
  const dir = named ? path.resolve(named) : path.join(process.cwd(), "content");
  return fs.existsSync(dir) ? dir : null;
}

const rel = (file: string) => path.relative(process.cwd(), file) || file;

function readJson(file: string, problems: string[]): unknown {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    problems.push(`${rel(file)}: ${error instanceof Error ? error.message : "cannot be read"}`);
    return undefined;
  }
}

function jsonFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".json") && !name.startsWith("."))
    .sort()
    .map((name) => path.join(dir, name));
}

const stem = (file: string) => path.basename(file, ".json");

export function loadContent(publicDir: string, privateContent: string | null, publicLibraries: Record<string, string> = PUBLIC_LIBRARIES): Loaded {
  const problems: string[] = [];
  const notes: string[] = [];
  const dirs = privateContent ? [publicDir, privateContent] : [publicDir];

  // Tiers: the private file replaces the public one when it exists.
  let tiers: Tier[] = [];
  const tierFile = [...dirs].reverse().map((dir) => path.join(dir, "tiers.json")).find((file) => fs.existsSync(file));
  if (!tierFile) problems.push(`${rel(publicDir)}: tiers.json is missing`);
  else {
    const raw = readJson(tierFile, problems);
    if (raw !== undefined) {
      const found = checkTiers(raw, rel(tierFile));
      problems.push(...found);
      if (!found.length) tiers = (raw as { tiers: Tier[] }).tiers;
    }
  }
  const tierIds = tiers.map((tier) => tier.id);

  // The keep-out list is public only: it says what the starter set leaves out, and the private half follows it too.
  const keptOut = readKeepOut(path.join(publicDir, "keep-out.json"));
  problems.push(...keptOut.problems);
  const keepOut = keptOut.keepOut;

  const libraries = new Map<string, string>();
  for (const [name, dir] of Object.entries(publicLibraries)) if (fs.existsSync(path.join(dir, "index.json"))) libraries.set(name, dir);
  const libraryRoot = privateContent ? path.join(privateContent, "libraries") : null;
  if (libraryRoot && fs.existsSync(libraryRoot)) {
    for (const name of fs.readdirSync(libraryRoot).sort()) {
      const dir = path.join(libraryRoot, name, "catalog");
      if (fs.existsSync(path.join(dir, "index.json"))) libraries.set(name, dir);
    }
  }

  // The first shape of this folder had channels/ and items/. Say so plainly instead of ignoring them.
  for (const dir of dirs) {
    // Two fixed names, written out, so the bundler can see these are not arbitrary paths.
    const old = [path.join(dir, "channels"), path.join(dir, "items")].filter((folder) => jsonFiles(folder).length > 0);
    for (const folder of old) problems.push(`${rel(folder)}: this is the old shape. Channels are networks now and their videos sit under shows. Run "bun scripts/convert-content.ts ${rel(dir)}" to convert the folder`);
  }

  // Networks: one file each. A private network replaces a public one with the same id.
  const byId = new Map<string, Network>();
  const needsLibrary = (file: string, rules: Network["select"]) => {
    for (const rule of rules ?? []) if (!libraries.has(rule.library)) problems.push(`${rel(file)}: library "${rule.library}" was not found`);
  };
  for (const dir of dirs) {
    for (const file of jsonFiles(path.join(dir, "networks"))) {
      const raw = readJson(file, problems);
      if (raw === undefined) continue;
      const found = checkNetwork(raw, rel(file), { tiers: tierIds, fileId: stem(file), isIcon: isLucideIcon });
      problems.push(...found);
      if (found.length) continue;
      const network = raw as Network;
      needsLibrary(file, network.select);
      if (byId.has(network.id)) notes.push(`${rel(file)} replaces the public network "${network.id}"`);
      byId.set(network.id, network);
    }
  }
  const networks = [...byId.values()].sort(
    (a, b) => tierIds.indexOf(a.tier) - tierIds.indexOf(b.tier) || (a.position ?? 100) - (b.position ?? 100) || a.name.localeCompare(b.name),
  );

  // Shows: shows/<network>/<show>.json. A private show replaces a public one with the same network and id.
  // A private folder can also add shows to a public network.
  const networkIds = networks.map((network) => network.id);
  const showsById = new Map<string, Show>();
  for (const dir of dirs) {
    const root = path.join(dir, "shows");
    if (!fs.existsSync(root)) continue;
    for (const folder of fs.readdirSync(root).sort()) {
      // A file manager leaves dot files such as .DS_Store. They are not content.
      if (folder.startsWith(".")) continue;
      const inside = path.join(root, folder);
      if (!fs.statSync(inside).isDirectory()) {
        problems.push(`${rel(inside)}: a show file belongs in a folder named after its network, shows/<network>/<show>.json`);
        continue;
      }
      for (const file of jsonFiles(inside)) {
        const raw = readJson(file, problems);
        if (raw === undefined) continue;
        const found = checkShow(raw, rel(file), { networks: networkIds, fileId: stem(file), folder });
        problems.push(...found);
        if (found.length) continue;
        const show = raw as Show;
        if (isKeptOutShow(show, keepOut)) {
          problems.push(`${rel(file)}: "${show.title}" is on the keep-out list, so this show never shows. Delete the file`);
          continue;
        }
        needsLibrary(file, show.select);
        const key = `${show.network}/${show.id}`;
        if (showsById.has(key)) notes.push(`${rel(file)} replaces the public show "${key}"`);
        showsById.set(key, show);
      }
    }
  }
  const shows = new Map<string, Show[]>();
  for (const show of showsById.values()) {
    const list = shows.get(show.network);
    if (list) list.push(show);
    else shows.set(show.network, [show]);
  }

  return { tiers, networks, shows, libraries, keepOut, problems, notes };
}

/** Problems in the reader files of a private content folder. Used by the check script. */
export function checkTranscripts(privateContent: string): string[] {
  const problems: string[] = [];
  for (const file of jsonFiles(path.join(privateContent, "transcripts"))) {
    const raw = readJson(file, problems);
    if (raw !== undefined) problems.push(...checkTranscript(raw, rel(file), stem(file)));
  }
  return problems;
}

let toTaiwan: ((text: string) => string) | null = null;
/**
 * Simplified to Traditional in Taiwan's standard characters. It changes characters only: the words stay
 * the ones the speaker said. (The converter's phrase setting would swap in Taiwan's own words, 影片 for
 * 視頻, and the line would no longer match the sound.)
 */
export function toTraditional(text: string): string {
  toTaiwan ??= Converter({ from: "cn", to: "tw" });
  return toTaiwan(text);
}

/** The transcript of one video, or null when there is none or its file has problems. Simplified text arrives converted. */
export function loadTranscript(privateContent: string | null, vid: string): { transcript: Transcript; converted: boolean } | null {
  if (!privateContent || !isVid(vid)) return null;
  const file = path.join(privateContent, "transcripts", `${vid}.json`);
  if (!fs.existsSync(file)) return null;
  const raw = readJson(file, []);
  if (raw === undefined || checkTranscript(raw, rel(file), vid).length) return null;
  const transcript = raw as Transcript;
  return isSimplified(transcript.lang) ? { transcript: converted(transcript, toTraditional), converted: true } : { transcript, converted: false };
}

/** The video ids that have a transcript file. */
export function transcriptIds(privateContent: string | null): string[] {
  return privateContent ? jsonFiles(path.join(privateContent, "transcripts")).map(stem) : [];
}

const text = (value: unknown) => (typeof value === "string" && value ? value : undefined);

/**
 * dictionary/entries-<n>.json: Tsumugu Core's dictionary files, as they are. The view takes a word's
 * reading, meaning, level and the path of its full entry from here when the transcript does not say.
 */
export function loadDictionary(privateContent: string | null): { entries: Map<string, DictEntry>; problems: string[] } {
  const entries = new Map<string, DictEntry>();
  const problems: string[] = [];
  const dir = privateContent ? path.join(privateContent, "dictionary") : "";
  if (!dir || !fs.existsSync(dir)) return { entries, problems };
  for (const file of jsonFiles(dir).filter((item) => /^entries-\d+$/.test(stem(item)))) {
    const raw = readJson(file, problems);
    if (raw === undefined) continue;
    if (!Array.isArray(raw)) {
      problems.push(`${rel(file)}: must be a list of entries`);
      continue;
    }
    let bad = 0;
    for (const row of raw as Record<string, unknown>[]) {
      const head = row && typeof row === "object" ? text(row.h) : undefined;
      if (!head) {
        bad += 1;
        continue;
      }
      const old = entries.get(head);
      // A word or character entry beats a grammar note that has the same headword.
      if (old && !(old.k === "g" && row.k !== "g")) continue;
      entries.set(head, { h: head, k: text(row.k), u: text(row.u), g: text(row.g), py: text(row.py), zy: text(row.zy), b: text(row.b) });
    }
    if (bad) problems.push(`${rel(file)}: ${bad} ${bad === 1 ? "entry has" : "entries have"} no "h", the word itself`);
  }
  return { entries, problems };
}

/** levels.csv: video_id, score_0_100, tocfl_band. Other columns are ignored. Lines are split at every comma and quotes are not read. */
export function loadLevels(privateContent: string | null): Map<string, { score: number; band: string }> {
  const levels = new Map<string, { score: number; band: string }>();
  if (!privateContent) return levels;
  const file = path.join(privateContent, "levels.csv");
  if (!fs.existsSync(file)) return levels;
  const [header, ...rows] = fs.readFileSync(file, "utf8").split(/\r?\n/);
  const columns = (header ?? "").split(",").map((name) => name.trim());
  const at = { vid: columns.indexOf("video_id"), score: columns.indexOf("score_0_100"), band: columns.indexOf("tocfl_band") };
  if (at.vid < 0 || at.score < 0) return levels;
  for (const row of rows) {
    // The three columns read here never hold commas. Later columns may, and are ignored.
    const cells = row.split(",");
    const score = Number(cells[at.score]);
    const vid = cells[at.vid];
    if (vid && Number.isFinite(score)) levels.set(vid, { score, band: at.band >= 0 ? (cells[at.band] ?? "") : "" });
  }
  return levels;
}

/** A library read straight from its folder: index.json, taxonomy.json and playlists.json. */
export function diskLibrary(name: string, dir: string): Library {
  const read = <T,>(file: string, fallback: T): T => {
    try {
      return JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as T;
    } catch {
      return fallback;
    }
  };
  const cards = read<Card[]>("index.json", []);
  const taxonomy = read<{ categories?: Category[] }>("taxonomy.json", {});
  const areas = new Map((taxonomy.categories ?? []).map((category) => [category.id, category.area_id]));
  return {
    name,
    cards,
    byId: new Map(cards.map((card) => [card.vid, card])),
    areaOf: (category) => areas.get(category),
    playlists: read<Playlist[]>("playlists.json", []),
  };
}
