// Converts a content folder from its first shape (channels/ and items/) to networks and shows.
// Nothing is deleted: the old folders are renamed with ".old" on the end once their content is written out.

import fs from "node:fs";
import path from "node:path";

import { slugOf } from "./select";

type Obj = Record<string, unknown>;
const isObj = (value: unknown): value is Obj => typeof value === "object" && value !== null && !Array.isArray(value);
const list = (value: unknown): Obj[] => (Array.isArray(value) ? value.filter(isObj) : []);

/** A video entry in the new shape: what was "account" is "creator". Inside a creator's own show it is left out. */
function video(old: Obj, drop: boolean): Obj {
  const { account, ...rest } = old;
  return drop || account === undefined ? rest : { ...rest, creator: account };
}

function jsonFiles(dir: string): string[] {
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((name) => name.endsWith(".json")).sort() : [];
}

/** Returns one line per thing done or skipped. Files that already exist in the new shape are never overwritten. */
export function convertContent(dir: string): string[] {
  const log: string[] = [];
  const write = (file: string, data: Obj) => {
    const target = path.join(dir, file);
    if (fs.existsSync(target)) return void log.push(`kept ${file}: it already exists`);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, `${JSON.stringify(data, null, 2)}\n`);
    log.push(`wrote ${file}`);
  };
  const read = (file: string): Obj | null => {
    try {
      const data: unknown = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
      return isObj(data) ? data : null;
    } catch {
      return null;
    }
  };

  const excluded = new Map<string, unknown>();
  for (const name of jsonFiles(path.join(dir, "items"))) {
    const items = read(path.join("items", name));
    const network = typeof items?.channel === "string" ? items.channel : path.basename(name, ".json");
    if (!items) {
      log.push(`skipped items/${name}: it cannot be read`);
      continue;
    }
    if (Array.isArray(items.excluded) && items.excluded.length) excluded.set(network, items.excluded);

    // A series keeps its seasons.
    for (const show of list(items.shows)) {
      const id = typeof show.id === "string" ? show.id : slugOf(String(show.title ?? "show"));
      const seasons = list(show.seasons).map((season) => ({ title: season.title ?? "", episodes: list(season.episodes).map((entry) => video(entry, false)) }));
      write(path.join("shows", network, `${id}.json`), { id, network, title: show.title ?? id, kind: "series", ...(show.about ? { about: show.about } : {}), seasons });
    }

    // Loose videos go under a show for their creator. The ones that name no creator share one show.
    const byCreator = new Map<string, Obj[]>();
    for (const entry of list(items.videos)) {
      const creator = typeof entry.account === "string" ? entry.account : "";
      byCreator.set(creator, [...(byCreator.get(creator) ?? []), entry]);
    }
    for (const [creator, videos] of byCreator) {
      if (creator) {
        const id = slugOf(creator);
        write(path.join("shows", network, `${id}.json`), { id, network, title: creator, kind: "creator", creator, videos: videos.map((entry) => video(entry, true)) });
      } else {
        write(path.join("shows", network, "picks.json"), { id: "picks", network, title: "Picks", kind: "series", seasons: [{ title: "", episodes: videos.map((entry) => video(entry, false)) }] });
      }
    }
  }

  for (const name of jsonFiles(path.join(dir, "channels"))) {
    const channel = read(path.join("channels", name));
    if (!channel) {
      log.push(`skipped channels/${name}: it cannot be read`);
      continue;
    }
    // "kind" said whether a channel was a feed, shows or a station. A network always carries shows, so it goes.
    const network = { ...channel };
    delete network.kind;
    const id = typeof network.id === "string" ? network.id : path.basename(name, ".json");
    write(path.join("networks", `${id}.json`), excluded.has(id) ? { ...network, excluded: excluded.get(id) } : network);
  }

  for (const old of ["channels", "items"]) {
    const from = path.join(dir, old);
    if (!fs.existsSync(from)) continue;
    const to = path.join(dir, `${old}.old`);
    if (fs.existsSync(to)) log.push(`left ${old}/ in place: ${old}.old/ already exists`);
    else {
      fs.renameSync(from, to);
      log.push(`renamed ${old}/ to ${old}.old/ (delete it once you have looked the result over)`);
    }
  }
  if (!log.length) log.push("nothing to convert: no channels/ or items/ folder here");
  return log;
}
