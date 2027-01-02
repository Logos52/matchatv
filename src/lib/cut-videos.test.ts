import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";

import { cutVideos, isCut, withoutCutUploadMap, withoutCutUploads } from "@/lib/cut-videos";
import { getExtra, getLatest, onShelf } from "@/lib/extra";
import { getDetail } from "@/lib/first";
import { entry, library } from "@/lib/library";
import { buildShelf, readList } from "@/lib/shelf";

const cuts = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "matcha", "cut-videos.json"), "utf8")) as { vid: string }[];
const ids = cuts.map((item) => item.vid);
const listFile = fs.readFileSync(path.join(process.cwd(), "channel-list", "channels.md"), "utf8");
const picksFile = fs.readFileSync(path.join(process.cwd(), "data", "matcha", "picks.json"), "utf8");

test("cut-videos.json holds 53 distinct ids, and the shared set matches them", () => {
  expect(ids.length).toBe(53);
  expect(new Set(ids).size).toBe(53);
  expect([...cutVideos()].sort()).toEqual([...ids].sort());
  for (const vid of ids) expect(isCut(vid)).toBe(true);
  expect(isCut("not-a-cut-id")).toBe(false);
});

test("none of the cut videos are in the library, the shelf, the channel list or the picks", () => {
  const cut = new Set(ids);
  expect(library().filter((item) => cut.has(item.vid)).map((item) => item.vid)).toEqual([]);
  for (const vid of ids) expect(entry(vid)).toBeUndefined();
  const shelf = buildShelf();
  expect(Object.keys(shelf.videos).filter((vid) => cut.has(vid))).toEqual([]);
  for (const section of shelf.sections) {
    expect(section.videos!.filter((vid) => cut.has(vid))).toEqual([]);
    expect((section.front ?? []).filter((pin) => cut.has(pin.v))).toEqual([]);
    for (const part of section.parts ?? []) expect(part.videos!.filter((vid) => cut.has(vid))).toEqual([]);
  }
  expect(ids.filter((vid) => listFile.includes(vid))).toEqual([]);
  expect(ids.filter((vid) => picksFile.includes(vid))).toEqual([]);
});

test("cut uploads leave before recent() and latest, and onShelf skips them too", async () => {
  const cut = ids[0];
  const kept = { vid: "keptVideo1", title: "Kept", when: "2026-12-20T10:00:00Z", seconds: 400 };
  const gone = { vid: cut, title: "Cut", when: "2026-12-21T10:00:00Z", seconds: 400 };
  expect(withoutCutUploads([gone, kept])).toEqual([kept]);
  expect(withoutCutUploadMap({ UU1: [gone, kept] })).toEqual({ UU1: [kept] });

  const shelf = buildShelf();
  const channel = Object.keys(shelf.channels)[0];
  expect(onShelf(shelf, channel, [gone, kept]).map((video) => video.v)).toEqual(["keptVideo1"]);

  const extra = await getExtra(shelf);
  expect(extra.fresh.filter((video) => cutVideos().has(video.v))).toEqual([]);
  expect((await getLatest(shelf, channel)).filter((video) => cutVideos().has(video.v))).toEqual([]);
});

test("a cut video does not come back as a kept upload", async () => {
  expect(await getDetail(ids[0])).toBeNull();
});

test("the channel list and sections.json have the January 2 shape", () => {
  const list = readList(listFile);
  const looks = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "matcha", "sections.json"), "utf8")) as { sections: { name: string }[] };
  expect(list.length).toBe(29);
  expect(looks.sections.length).toBe(29);
  expect(list.map((section) => section.name)).toEqual(looks.sections.map((section) => section.name));
  expect(list.map((section) => section.name).slice(list.findIndex((section) => section.name === "Cosmos & Curiosity"), list.findIndex((section) => section.name === "Cosmos & Curiosity") + 3)).toEqual(["Cosmos & Curiosity", "Worldviews", "Hagglebot Money"]);
  expect(list.at(-1)?.name).toBe("Music");
  for (const name of ["Tsuki Everyday Tech", "Taiwan Perspectives", "Philippines (Metro Manila)", "Recap Interviews", "Botnoulli Math"]) {
    expect(list.some((section) => section.name === name)).toBe(false);
    expect(looks.sections.some((section) => section.name === name)).toBe(false);
  }
});
