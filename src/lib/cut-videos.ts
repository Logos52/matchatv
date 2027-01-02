// Videos taken off Matcha TV by curation. Read from data/matcha/cut-videos.json.
// Video ids are case-sensitive. The library and the new uploads both leave these out.

import fs from "node:fs";
import path from "node:path";

const FILE = path.join(process.cwd(), "data", "matcha", "cut-videos.json");

type Cut = { vid: string };

let ids: ReadonlySet<string> | null = null;

/** The cut video ids. */
export function cutVideos(): ReadonlySet<string> {
  if (ids) return ids;
  const list = JSON.parse(fs.readFileSync(FILE, "utf8")) as Cut[];
  return (ids = new Set(list.map((item) => item.vid)));
}

export const isCut = (vid: string): boolean => cutVideos().has(vid);

/** Uploads with the cut videos taken out. Used after the cache is read, so an old answer is filtered too. */
export function withoutCutUploads<T extends { vid: string }>(videos: readonly T[]): T[] {
  const cut = cutVideos();
  return videos.filter((video) => !cut.has(video.vid));
}

export function withoutCutUploadMap<T extends { vid: string }>(all: Readonly<Record<string, readonly T[]>>): Record<string, T[]> {
  return Object.fromEntries(Object.entries(all).map(([list, videos]) => [list, withoutCutUploads(videos)]));
}
