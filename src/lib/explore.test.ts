import { expect, test } from "bun:test";
import fs from "node:fs";

import { ICONS } from "@/lib/icons";
import { allSeries, bestOf, inTopic, lasting, topics } from "@/lib/explore";
import { getAny, getFirst, getSheet } from "@/lib/first";
import { library } from "@/lib/library";
import { parse } from "@/lib/route";

const ours = JSON.parse(fs.readFileSync("data/matcha/topics.json", "utf8")) as { topics: { id: string; icon: string; color: string }[]; names: Record<string, string>; series: Record<string, unknown> };
const { areas } = JSON.parse(fs.readFileSync("data/catalog/taxonomy.json", "utf8")) as { areas: { id: string; categories: { id: string }[] }[] };

test("every topic of the library has a name, an icon and a color here", () => {
  expect(ours.topics.map((topic) => topic.id).sort()).toEqual(areas.map((area) => area.id).sort());
  for (const { icon, color } of ours.topics) {
    expect(Object.keys(ICONS)).toContain(icon);
    expect(["blue", "orange", "violet", "teal", "sky", "indigo", "red", "pink", "amber", "fuchsia"]).toContain(color);
  }
  const ids = new Set(areas.flatMap((area) => area.categories.map((topic) => topic.id)));
  expect(Object.keys(ours.names).filter((id) => !ids.has(id))).toEqual([]);
});

test("names fit beside the page, and none is there twice in a topic", () => {
  for (const { topics: narrower } of topics()) {
    expect(narrower!.filter((topic) => topic.name.length > 24)).toEqual([]);
    expect(new Set(narrower!.map((topic) => topic.name)).size).toBe(narrower!.length);
  }
});

test("a topic's number is the number of its videos", async () => {
  for (const topic of topics()) {
    const videos = inTopic(topic.id);
    expect(videos.length).toBe(topic.count);
    for (const narrow of topic.topics!) expect(videos.filter((video) => video.categories.includes(narrow.id)).length).toBe(narrow.count);
  }
  const sheet = (await getSheet({ page: "explore", id: "games" }))!;
  expect(sheet.videos.length).toBe(inTopic("games").length);
  expect(sheet.whole).toBe(true);
});

test("the page of all topics shows others every day, never one twice, and no news", () => {
  const [today, tomorrow] = [bestOf(6, 0), bestOf(6, 1)];
  const all = Object.values(today).flat();
  expect(all.length).toBe(16 * 6);
  expect(new Set(all.map((item) => item.vid)).size).toBe(all.length);
  expect(all.some((item) => item.shelfLife === "news")).toBe(false);
  for (const id of Object.keys(today)) expect(tomorrow[id].some((item) => today[id].includes(item))).toBe(false);
  expect(lasting().length).toBeLessThan(library().length);
});

test("a series that lost a video has words that still fit", () => {
  const all = allSeries();
  expect(all.length).toBe(27);
  expect(all.filter((item) => item.gone && !ours.series[item.id]).map((item) => item.id)).toEqual([]);
  expect(Object.keys(ours.series).filter((id) => !all.some((item) => item.id === id && item.gone))).toEqual([]);
  for (const item of all) {
    expect(item.videos).toContain(item.cover);
    expect([item.notes.length, item.items.length]).toEqual([item.videos.length, item.videos.length]);
  }
});

test("pages that are not there are not made up", async () => {
  for (const path of ["/explore/nothing", "/explore/games/nothing", "/explore/games/web-development", "/series/nothing"]) expect([path, await getFirst(path)]).toEqual([path, null]);
  const first = (await getFirst("/explore/games"))!;
  expect([first.sheet!.whole, first.sheet!.videos.length]).toEqual([false, 24]);
  expect((await getFirst("/explore/games/chess-board-games"))!.sheet!.videos.every((video) => video.g!.includes("chess-board-games"))).toBe(true);
  expect(await getSheet(parse("/search?q=")!)).toBeNull();
});

test("Home comes with the series it shows", async () => {
  const first = (await getFirst("/"))!;
  expect(first.sheet!.videos.length).toBeGreaterThan(2);
  expect(first.shelf.library!.series.some((series) => series.videos.join() === first.sheet!.videos.map((video) => video.v).join())).toBe(true);
});

test("a video that is here already is not looked up", async () => {
  const found = (await getAny("fNk_zzaMoSs"))!;
  expect("video" in found && found.video.t).toStartWith("Vectors");
  expect(await getAny("not a video")).toBeNull();
});
