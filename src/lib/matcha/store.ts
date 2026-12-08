import "server-only";

import fs from "node:fs";
import path from "node:path";

import { getEngine } from "@/lib/server-catalog";
import type { FeedCard } from "@/lib/types";

import { PUBLIC_DIR, diskLibrary, loadContent, loadDictionary, loadLevels, loadTranscript, privateDir } from "./content-fs";
import { readingOf, type Dictionary, type Reading } from "./reader";
import type { Tier, Transcript } from "./schema";
import { findVideo, resolveNetwork, type Library, type Placement, type ResolvedNetwork, type ResolvedShow } from "./select";

export type Matcha = {
  tiers: Tier[];
  networks: ResolvedNetwork[];
  /** Mistakes found in the content files. The app keeps running on whatever is valid. */
  problems: string[];
};

function publicLibrary(): Library {
  const engine = getEngine();
  return {
    name: "hackertube",
    cards: engine.cards,
    byId: engine.byId,
    areaOf: (category) => engine.categories.get(category)?.area_id,
    playlists: engine.playlists,
  };
}

/** Changes when any content file is added, removed or edited, so edits show up without a restart. */
function stamp(dirs: string[]): string {
  const parts: string[] = [];
  const visit = (target: string, depth: number) => {
    let stat: fs.Stats;
    try {
      stat = fs.statSync(target);
    } catch {
      return;
    }
    if (!stat.isDirectory()) return void parts.push(`${target}:${stat.mtimeMs}`);
    // Libraries are large. Their manifest stands in for the whole folder.
    if (path.basename(target) === "catalog") return void visit(path.join(target, "manifest.json"), depth + 1);
    if (depth > 4) return;
    for (const name of fs.readdirSync(target).sort()) {
      // Transcripts and the dictionary change no network. They are read when a video is opened.
      if (depth === 0 && (name === "transcripts" || name === "dictionary")) continue;
      visit(path.join(target, name), depth + 1);
    }
  };
  for (const dir of dirs) visit(dir, 0);
  return parts.join("|");
}

let cache: { stamp: string; value: Matcha } | null = null;

export function getMatcha(): Matcha {
  const content = privateDir();
  const now = stamp(content ? [PUBLIC_DIR, content] : [PUBLIC_DIR]);
  if (cache?.stamp === now) return cache.value;

  const loaded = loadContent(PUBLIC_DIR, content);
  const libraries = new Map<string, Library>();
  for (const [name, dir] of loaded.libraries) libraries.set(name, name === "hackertube" ? publicLibrary() : diskLibrary(name, dir));
  const levels = new Map([...loadLevels(content)].map(([vid, level]) => [vid, level.score]));
  const tierById = new Map(loaded.tiers.map((tier) => [tier.id, tier]));
  const networks = loaded.networks.flatMap((network) => {
    const tier = tierById.get(network.tier);
    return tier ? [resolveNetwork(network, tier, loaded.shows.get(network.id) ?? [], libraries, levels, loaded.keepOut)] : [];
  });
  const value = { tiers: loaded.tiers, networks, problems: loaded.problems };
  cache = { stamp: now, value };
  return value;
}

export function getTiers(): Tier[] {
  return getMatcha().tiers;
}

export function getNetwork(id: string): ResolvedNetwork | undefined {
  return getMatcha().networks.find((item) => item.network.id === id);
}

export function getShow(network: string, show: string): { network: ResolvedNetwork; show: ResolvedShow } | undefined {
  const item = getNetwork(network);
  const found = item?.shows.find((entry) => entry.id === show);
  return item && found ? { network: item, show: found } : undefined;
}

/** A video that the networks hold, whether or not a library knows it. `prefer` is where the viewer came from. */
export function findMatchaVideo(vid: string, prefer: { network?: string; show?: string } = {}): Placement | undefined {
  return findVideo(getMatcha().networks, vid, prefer);
}

const cardIndex = new WeakMap<Matcha, Map<string, FeedCard>>();

/** The card for any video the networks hold, by id. Saved and watched lists use it for videos no library knows. */
export function getMatchaCard(vid: string): FeedCard | undefined {
  const matcha = getMatcha();
  let index = cardIndex.get(matcha);
  if (!index) {
    index = new Map();
    for (const item of matcha.networks) for (const card of item.cards) if (!index.has(card.vid)) index.set(card.vid, card);
    cardIndex.set(matcha, index);
  }
  return index.get(vid);
}

let dictionary: { stamp: string; entries: Dictionary } | null = null;

/** The dictionary of the private content folder. Read once, and again when one of its files changes. */
function getDictionary(content: string | null): Dictionary {
  const dir = content ? path.join(content, "dictionary") : "";
  let now = "";
  try {
    if (dir) now = fs.readdirSync(dir).sort().map((name) => `${name}:${fs.statSync(path.join(dir, name)).mtimeMs}`).join("|");
  } catch {
    // No dictionary folder: words then show only what their transcript says about them.
  }
  if (dictionary?.stamp !== now) dictionary = { stamp: now, entries: loadDictionary(content).entries };
  return dictionary.entries;
}

export type ReaderVideo = {
  placed: Placement;
  reading: Reading;
  /** Where the Chinese text came from, as the transcript file says. */
  source: Transcript["source"];
  /** True when the text was Simplified and is shown converted. */
  converted: boolean;
};

/**
 * What the Chinese view needs for a video, or undefined when the video opens in the normal view.
 * Two things open the Chinese view: the video sits on a network marked "reader", and it has a transcript.
 */
export function getReaderVideo(vid: string, prefer: { network?: string; show?: string } = {}): ReaderVideo | undefined {
  const readers = getMatcha().networks.filter((item) => item.network.reader);
  const placed = readers.length ? findVideo(readers, vid, prefer) : undefined;
  if (!placed) return undefined;
  const content = privateDir();
  const loaded = loadTranscript(content, vid);
  if (!loaded) return undefined;
  return { placed, reading: readingOf(loaded.transcript, getDictionary(content)), source: loaded.transcript.source, converted: loaded.converted };
}
