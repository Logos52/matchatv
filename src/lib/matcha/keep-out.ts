// The creators kept out of the whole app, read from keep-out.json in the public content folder.
// No "server-only" here: the library loader, the content loader, the check script and the tests all read it.

import fs from "node:fs";
import path from "node:path";

import { checkKeepOut, type KeptOut } from "./schema";

export type KeepOut = {
  creators: KeptOut[];
  /** Library creator ids (`channelSlug`). */
  slugs: ReadonlySet<string>;
  /** YouTube handles, lower-cased. */
  handles: ReadonlySet<string>;
  /** Changes when the list changes, so caches built on the library know to rebuild. */
  stamp: string;
};

export const NOTHING_KEPT_OUT: KeepOut = { creators: [], slugs: new Set(), handles: new Set(), stamp: "" };

export const KEEP_OUT_FILE = path.join(process.cwd(), "data", "matcha", "keep-out.json");

/** FNV-1a, as hex. */
function hash(text: string): string {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 0x01000193) >>> 0;
  }
  return value.toString(16).padStart(8, "0");
}

export function keepOutOf(creators: readonly KeptOut[]): KeepOut {
  const slugs = new Set(creators.map((entry) => entry.slug));
  const handles = new Set(creators.flatMap((entry) => (entry.youtube ? [entry.youtube.toLowerCase()] : [])));
  return { creators: [...creators], slugs, handles, stamp: slugs.size ? hash([...slugs].sort().join("\n")) : "" };
}

/**
 * Reads the list. A missing file keeps nothing out. A file with problems still keeps out every entry
 * that names a slug, so a typo elsewhere in it cannot let a creator back in.
 */
export function readKeepOut(file = KEEP_OUT_FILE): { keepOut: KeepOut; problems: string[] } {
  if (!fs.existsSync(/*turbopackIgnore: true*/ file)) return { keepOut: NOTHING_KEPT_OUT, problems: [] };
  const where = path.relative(process.cwd(), file) || file;
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ file, "utf8"));
  } catch (error) {
    return { keepOut: NOTHING_KEPT_OUT, problems: [`${where}: ${error instanceof Error ? error.message : "cannot be read"}`] };
  }
  const problems = checkKeepOut(raw, where);
  const list = (raw as { creators?: unknown }).creators;
  const creators = Array.isArray(list)
    ? list.filter((entry): entry is KeptOut => typeof entry === "object" && entry !== null && typeof (entry as KeptOut).slug === "string" && (entry as KeptOut).slug.trim() !== "")
    : [];
  return { keepOut: keepOutOf(creators), problems };
}

/** Creators on the list that no library knows: most often a misspelt slug. */
export function unknownKeptOut(keepOut: KeepOut, knownSlugs: ReadonlySet<string>): KeptOut[] {
  return keepOut.creators.filter((entry) => !knownSlugs.has(entry.slug));
}
