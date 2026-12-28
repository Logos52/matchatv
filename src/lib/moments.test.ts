import { expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { MOMENTS, problemsIn, readMoments } from "@/lib/moments";

const good = {
  vid: "nxi9M5jVTs0",
  title: "From Assistant to Software Factory - 3 levels",
  channel: "Matt Palmer",
  lang: "en",
  summary: "One or two plain sentences.",
  moments: [{ at: 0, label: "The first" }, { at: 95, label: "The second" }, { at: 300, label: "The third" }],
};

test("every summary file on the site is right", () => {
  const files = fs.existsSync(MOMENTS) ? fs.readdirSync(MOMENTS).filter((name) => name.endsWith(".json")) : [];
  expect(files.flatMap((name) => problemsIn(name, JSON.parse(fs.readFileSync(path.join(MOMENTS, name), "utf8"))))).toEqual([]);
});

test("says what is wrong with a file", () => {
  expect(problemsIn("nxi9M5jVTs0.json", good)).toEqual([]);
  expect(problemsIn("other.json", good).length).toBe(1);
  expect(problemsIn("nxi9M5jVTs0.json", { ...good, summary: "x".repeat(241), lang: "English" }).length).toBe(2);
  expect(problemsIn("nxi9M5jVTs0.json", { ...good, moments: good.moments.slice(1) }).length).toBe(1);
  expect(problemsIn("nxi9M5jVTs0.json", { ...good, moments: [{ at: 9, label: "Later" }, { at: 3, label: "Earlier" }, { at: 20.5, label: "one two three four five six seven eight nine ten eleven" }] }).length).toBe(3);
  expect(problemsIn("nxi9M5jVTs0.json", null).length).toBeGreaterThan(3);
});

test("a video in Chinese keeps its summary folded, and a wrong file shows nothing", () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "moments-"));
  const put = (data: object) => fs.writeFileSync(path.join(folder, `${good.vid}.json`), JSON.stringify(data));
  put(good);
  expect(readMoments(good.vid, folder)).toEqual({ about: good.summary, moments: good.moments });
  put({ ...good, lang: "zh-Hant" });
  expect(readMoments(good.vid, folder).fold).toBe(true);
  put({ ...good, moments: [] });
  expect(readMoments(good.vid, folder)).toEqual({});
  expect(readMoments("7_kbBlaCQ9k", folder)).toEqual({});
  fs.rmSync(folder, { recursive: true });
});
