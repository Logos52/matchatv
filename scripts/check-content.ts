// bun run check:content [folder]
//
// Checks the public content in data/matcha. When a folder is given, or MATCHA_CONTENT is set,
// or ./content exists, the private content in it is checked together with the public content.
// Exits 1 when anything is wrong, so a bot can run it before it commits.

import fs from "node:fs";
import path from "node:path";

import { PUBLIC_DIR, checkTranscripts, diskLibrary, loadContent, loadDictionary, privateDir, transcriptIds } from "../src/lib/matcha/content-fs";
import { unknownKeptOut } from "../src/lib/matcha/keep-out";
import { resolveNetwork, type Library } from "../src/lib/matcha/select";

const named = process.argv[2];
const dir = named ? path.resolve(named) : privateDir();
if (named && !fs.existsSync(path.resolve(named))) {
  console.log(`problem: folder not found: ${named}`);
  process.exit(1);
}

const loaded = loadContent(PUBLIC_DIR, dir);
const dictionary = loadDictionary(dir);
const problems = [...loaded.problems, ...(dir ? checkTranscripts(dir) : []), ...dictionary.problems];
const notes = [...loaded.notes];

// A transcript opens the Chinese view only for a video on a network marked "reader". Say which ones will not.
const transcripts = transcriptIds(dir);
if (transcripts.length && !loaded.problems.length) {
  const libraries = new Map<string, Library>([...loaded.libraries].map(([name, folder]) => [name, diskLibrary(name, folder)]));
  const tiers = new Map(loaded.tiers.map((tier) => [tier.id, tier]));
  const held = new Set<string>();
  for (const network of loaded.networks.filter((item) => item.reader)) {
    const tier = tiers.get(network.tier);
    if (tier) for (const vid of resolveNetwork(network, tier, loaded.shows.get(network.id) ?? [], libraries, new Map(), loaded.keepOut).showOf.keys()) held.add(vid);
  }
  const loose = transcripts.filter((vid) => !held.has(vid));
  if (loose.length) notes.push(`${loose.length} transcript(s) belong to no video on a network marked "reader", so they open in the normal view: ${loose.slice(0, 5).join(", ")}${loose.length > 5 ? ", ..." : ""}`);
}

// Every slug on the keep-out list must name a creator some library knows, or a misspelling lets that creator back in.
if (loaded.keepOut.creators.length) {
  const known = new Set<string>();
  for (const [name, folder] of loaded.libraries) for (const card of diskLibrary(name, folder).cards) if (card.channelSlug) known.add(card.channelSlug);
  for (const entry of unknownKeptOut(loaded.keepOut, known)) problems.push(`data/matcha/keep-out.json: "${entry.slug}" (${entry.name}) is not a creator in any library`);
}

const showFiles = [...loaded.shows.values()].reduce((sum, list) => sum + list.length, 0);
console.log(`Tiers: ${loaded.tiers.length}. Networks: ${loaded.networks.length}. Show files: ${showFiles}. Kept out: ${loaded.keepOut.creators.length} creators. Libraries: ${[...loaded.libraries.keys()].join(", ") || "none"}.`);
console.log(dir ? `Private content: ${dir}` : "Private content: none found, public content only");
if (dir) console.log(`Transcripts: ${transcripts.length}. Dictionary entries: ${dictionary.entries.size}.`);
for (const note of notes) console.log(`note: ${note}`);
for (const problem of problems) console.log(`problem: ${problem}`);
console.log(problems.length ? `${problems.length} problem(s)` : "No problems");
process.exit(problems.length ? 1 : 0);
