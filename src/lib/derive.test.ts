import { expect, test } from "bun:test";

import { addressOf, after, arranged, front, frontOf, going, homeOf, mixed, pick, pinIn, pinned, pinsFrom, sectionAt, startOf } from "@/lib/derive";
import { EMPTY, type My } from "@/lib/my";
import type { Section, Shelf, Video } from "@/lib/shelf-types";

const section = (id: string, videos: string[], pin?: number): Section => ({ id, name: id, about: "", icon: "", color: "", group: "Learn", channels: [], count: videos.length, videos, ...(pin ? { pin } : {}) });
const shelf: Shelf = { groups: ["Learn"], sections: [section("x", ["x1", "x2", "x3"], 2), section("y", ["y1", "y2"], 1), section("z", ["z1"]), section("none", [], 3)], channels: {}, videos: {}, whole: true };
const my = (part: Partial<My>): My => ({ ...EMPTY, ...part });

test("pinned sections stand in their own order, and one's own choice wins", () => {
  expect(pinned(shelf, EMPTY).map((item) => item.id)).toEqual(["y", "x", "none"]);
  expect(pinned(shelf, my({ pins: ["z", "gone", "x"] })).map((item) => item.id)).toEqual(["z", "x"]);
});

test("what follows skips what was seen and goes round to the start", () => {
  expect(after(["a", "b", "c", "d"], "c", my({ seen: { a: 1 } }), 9)).toEqual(["d", "b"]);
  expect(after(["a", "b"], "elsewhere", EMPTY, 1)).toEqual(["a"]);
});

test("Home goes on with the last video, or starts with the first pinned section", () => {
  expect(front(shelf, EMPTY, 0, () => true)).toMatchObject({ lead: "y1", started: false });
  const started = front(shelf, my({ at: { x2: [60, 600, 1] } }), 0, () => true);
  expect(started).toMatchObject({ lead: "x2", started: true });
  // One from each pinned section that has videos, never the one on top.
  expect(started.picks.map((pick) => [pick.section.id, pick.vid])).toEqual([["y", "y1"], ["x", "x1"]]);
  expect(front(shelf, my({ at: { gone: [60, 600, 1] } }), 0, (vid) => vid !== "gone").started).toBe(false);
});

test("something to play takes turns between the pinned sections and leaves out what is on the page", () => {
  expect(mixed(shelf, EMPTY, new Set(["y1"]), undefined, 4)).toEqual(["y2", "x1", "x2", "x3"]);
  expect(mixed(shelf, EMPTY, new Set(), "y", 2)).toEqual(["x1", "x2"]);
});

test("a section's front page: the pinned ones, then the best unseen from other channels", () => {
  const pool = [["a1", "a"], ["a2", "a"], ["b1", "b"], ["t1", "ted"], ["c1", "c"], ["a3", "a"], ["b2", "b"], ["d1", "d"]].map(([v, c]): Video => ({ v, t: v, c }));
  const own = section("x", pool.map((video) => video.v));
  const ids = (some: Section, mine = EMPTY) => frontOf(some, mine, pool, (id) => id === "ted").map((pin) => pin.v);
  expect(ids(own)).toEqual(["a1", "b1", "c1", "d1", "a2", "a3"]);
  expect(ids(own, my({ seen: { a1: 1, b1: 1 } }))).toEqual(["a2", "c1", "b2", "d1", "a3"]);
  // Pinned by hand: they stay when they were seen, and one that is not here is passed over.
  expect(ids({ ...own, front: [{ v: "b2", s: 60 }, { v: "gone" }] }, my({ seen: { b2: 1 } }))).toEqual(["b2", "a1", "c1", "d1", "a2", "b1"]);
  expect(frontOf({ ...own, front: pool.map(({ v }) => ({ v })) }, EMPTY, pool, () => false).length).toBe(8);
});

test("a pinned part starts at its beginning, or where someone stopped in it", () => {
  const pin = { v: "a", s: 100, e: 200 };
  expect([startOf(pin, EMPTY), startOf(pin, my({ at: { a: [150, 900, 1] } })), startOf(pin, my({ at: { a: [500, 900, 1] } })), startOf(pin, my({ at: { a: [20, 900, 1] } })), startOf({ v: "a" }, EMPTY)]).toEqual([100, 150, 100, 100, undefined]);
});

test("Home takes a section's pinned videos before the rest", () => {
  const own: Section = { ...section("x", ["p1", "p2", "x1", "x2"]), front: [{ v: "p1" }, { v: "p2" }] };
  expect([0, 1, 2].map((day) => pick(own, EMPTY, day, undefined))).toEqual(["p1", "p2", "p1"]);
  expect(pick(own, my({ seen: { p1: 1, p2: 1 } }), 0, undefined)).toBe("x1");
});

test("a divided section: its parts have addresses, and Home takes from all of them", () => {
  const part = (id: string, videos: string[]): Section => ({ ...section(id, videos), of: "lab", front: videos.map((v) => ({ v })) });
  const lab: Section = { ...section("lab", ["talk", "a1", "b1", "a2"]), front: [{ v: "talk", s: 60 }], parts: [part("a", ["a1", "a2"]), part("b", ["b1"])], channels: ["shared"] };
  expect([lab, ...lab.parts!].map((item) => addressOf(item))).toEqual(["/section/lab", "/section/lab/a", "/section/lab/b"]);
  expect(addressOf(lab.parts![1], "channels")).toBe("/section/lab/b/channels");
  expect([sectionAt([lab], "lab"), sectionAt([lab], "lab", "b"), sectionAt([lab], "lab", "gone"), sectionAt([lab], "a")]).toEqual([lab, lab.parts![1], undefined, undefined]);
  expect([0, 1, 2, 3, 4].map((day) => pick(lab, EMPTY, day, undefined))).toEqual(["talk", "a1", "b1", "a2", "talk"]);
  expect([pinIn(lab, "talk"), pinIn(lab, "b1"), pinIn(lab, "gone")]).toEqual([{ v: "talk", s: 60 }, { v: "b1" }, undefined]);
  // Its own front page holds what covers all of it. The parts follow below.
  expect(frontOf(lab, EMPTY, lab.videos!.map((v) => ({ v, t: v, c: "c" })), () => false)).toEqual([{ v: "talk", s: 60 }]);
  // A channel lives where all its videos are, unless someone comes from the divided section.
  const whole: Shelf = { ...shelf, sections: [lab, { ...section("home", []), channels: ["shared"] }] };
  expect([homeOf(whole, "shared")?.id, homeOf(whole, "shared", "lab")?.id, homeOf({ ...whole, sections: [lab] }, "shared")?.id]).toEqual(["home", "lab", "lab"]);
});

test("what was pinned from a channel, wherever it was pinned", () => {
  const video = (v: string, c: string): Video => ({ v, t: v, c });
  const lab: Section = { ...section("lab", ["a", "b"]), front: [{ v: "a", s: 60, t: "Part" }], parts: [{ ...section("one", ["b"]), of: "lab", front: [{ v: "b" }] }] };
  const some: Shelf = { ...shelf, sections: [lab, { ...section("x", ["a", "c"]), front: [{ v: "a" }, { v: "c" }] }], videos: { a: video("a", "ch"), b: video("b", "ch"), c: video("c", "other") } };
  expect(pinsFrom(some, "ch")).toEqual([{ v: "a", s: 60, t: "Part" }, { v: "b" }]);
  expect(pinsFrom(some, "nobody")).toEqual([]);
});

test("a list by length: filters by it, and puts unknown lengths last", () => {
  const videos: Video[] = [{ v: "long", t: "B", c: "" }, { v: "unknown", t: "C", c: "" }, { v: "short", t: "A", c: "" }];
  const lengths = { long: 4000, short: 300 };
  const ids = (choice: Parameters<typeof arranged>[3]) => arranged(videos, EMPTY, lengths, choice).map((video) => video.v);
  expect(ids({ show: "all", size: "any", order: "short" })).toEqual(["short", "long", "unknown"]);
  expect(ids({ show: "all", size: "s", order: "best" })).toEqual(["short"]);
  expect(ids({ show: "all", size: "l", order: "best" })).toEqual(["long"]);
  expect(ids({ show: "all", size: "any", order: "az" })).toEqual(["short", "long", "unknown"]);
});

test("channels someone is part way through", () => {
  const card = (c: string) => ({ t: "", c, cn: "" });
  expect(going(my({ cards: { a: card("one"), b: card("one"), c: card("two") }, seen: { a: 5 }, at: { b: [60, 600, 3], c: [60, 600, 9] } }))).toEqual([{ id: "two", seen: 0, when: 9 }, { id: "one", seen: 1, when: 5 }]);
});
