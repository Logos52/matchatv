import { expect, test } from "bun:test";

import { addLine, clock, dayGroup, editLine, editList, EMPTY, history, isHidden, isSeen, isStarted, leftOf, markdown, markSeen, merged, mins, played, pruned, putIn, read, shownAgain, takeOut, underway, withList, type My } from "@/lib/my";

const with_ = (part: Partial<My>): My => ({ ...EMPTY, ...part });

test("a video is started after ten seconds and seen near its end", () => {
  expect(isStarted(played(EMPTY, "a", 9, 600, 1), "a")).toBe(false);
  const half = played(EMPTY, "a", 300, 600, 1);
  expect([isStarted(half, "a"), isSeen(half, "a"), leftOf(half, "a")]).toEqual([true, false, 300]);
  const done = played(half, "a", 560, 600, 2);
  expect([isStarted(done, "a"), isSeen(done, "a"), done.seen.a]).toEqual([false, true, 2]);
  // Going back to the start of a video that was seen does not undo it.
  expect(isSeen(played(done, "a", 5, 600, 3), "a")).toBe(true);
});

test("marking as not seen forgets the place too", () => {
  const seen = played(EMPTY, "a", 590, 600, 1);
  expect(markSeen(seen, "a", false, 2)).toMatchObject({ seen: {}, at: {} });
});

test("what is underway and watched, the last one first", () => {
  const my = with_({ at: { a: [50, 100, 1], b: [50, 100, 3], c: [2, 100, 9] }, seen: { d: 2 } });
  expect(underway(my)).toEqual(["b", "a"]);
  expect(history(my)).toEqual([["b", 3], ["d", 2], ["a", 1]]);
});

test("note lines keep the order of the video, and an emptied one goes", () => {
  let my = addLine(EMPTY, "a", { s: 70.8, x: " later " }, 1);
  my = addLine(my, "a", { s: 12, x: "first" }, 2);
  expect(my.notes.a).toEqual({ when: 2, lines: [{ s: 12, x: "first" }, { s: 70, x: "later" }] });
  expect(addLine(my, "a", { s: 1, x: "  " }, 3)).toBe(my);
  expect(editLine(my, "a", 0, "first ", 3)).toBe(my);
  my = editLine(my, "a", 1, "", 4);
  expect(my.notes.a.lines).toEqual([{ s: 12, x: "first" }]);
  expect(editLine(my, "a", 0, " ", 5).notes).toEqual({});
});

test("notes as Markdown link each time to its moment", () => {
  expect(markdown("AF8d72mA41M", { t: "A title", cn: "A channel" }, { when: 1, lines: [{ s: 72, x: "two\nlines" }] })).toBe(
    "# A title\n\n[A channel on YouTube](https://www.youtube.com/watch?v=AF8d72mA41M)\n\n- [1:12](https://www.youtube.com/watch?v=AF8d72mA41M&t=72s) two lines\n",
  );
});

test("junk in storage or a backup is left out, and good things stay", () => {
  expect(read(null)).toBe(EMPTY);
  expect(read("text")).toBe(EMPTY);
  const my = read({ queue: ["a", "a", 3, ""], at: { a: [1, 2, 3], b: [1, "2", 3], c: [-1, 2, 3] }, notes: { a: { when: 1, lines: [{ s: 1.5, x: "yes" }, { s: 2 }, "no"] }, b: { lines: [] } }, shade: 9, panel: "x", auto: false, pins: "x" });
  expect(my).toEqual({ ...EMPTY, queue: ["a"], at: { a: [1, 2, 3] }, notes: { a: { when: 1, lines: [{ s: 1, x: "yes" }] } }, auto: false });
  expect(read(JSON.parse(JSON.stringify(my)))).toEqual(my);
});

test("a backup joins what is here, and nothing on either side is lost", () => {
  const here = with_({ saved: ["a"], seen: { a: 5 }, at: { a: [10, 100, 5] }, notes: { a: { when: 5, lines: [{ s: 1, x: "here" }] } }, shade: 4 });
  const backup = with_({ saved: ["b", "a"], seen: { a: 3, b: 4 }, at: { a: [90, 100, 9], b: [20, 100, 1] }, notes: { a: { when: 2, lines: [{ s: 1, x: "here" }, { s: 0, x: "there" }] } }, shade: 1 });
  const both = merged(here, backup);
  expect(both).toMatchObject({ saved: ["a", "b"], seen: { a: 5, b: 4 }, at: { a: [90, 100, 9], b: [20, 100, 1] }, shade: 4 });
  expect(both.notes.a).toEqual({ when: 5, lines: [{ s: 0, x: "there" }, { s: 1, x: "here" }] });
  expect(merged(both, backup)).toEqual(both);
});

test("cards nothing points to are dropped", () => {
  const card = { t: "t", c: "c", cn: "C" };
  expect(Object.keys(pruned(with_({ cards: { a: card, b: card, c: card }, queue: ["a"], notes: { b: { when: 1, lines: [{ s: 1, x: "x" }] } } })).cards)).toEqual(["a", "b"]);
});

test("times and days in words", () => {
  expect([clock(0), clock(72.9), clock(5627)]).toEqual(["0:00", "1:12", "1:33:47"]);
  expect([mins(20), mins(2025), mins(3600), mins(5627)]).toEqual(["1 min", "34 min", "1 hr", "1 hr 34 min"]);
  const now = new Date(2026, 11, 27, 9).getTime();
  const on = (month: number, day: number, year = 2026) => dayGroup(new Date(year, month - 1, day, 23).getTime(), now);
  expect([on(12, 27), on(12, 26), on(12, 21), on(12, 1), on(10, 3), on(10, 3, 2025)]).toEqual(["Today", "Yesterday", "Previous 7 days", "Previous 30 days", "October", "October 2025"]);
});

test("lists: made, changed and deleted, and never two with one id", () => {
  const { my: one, list } = withList(EMPTY, "  For the weekend ", ["a"], 1000);
  expect(one.lists).toEqual([{ id: list.id, name: "For the weekend", vids: ["a"] }]);
  const { my: two, list: other } = withList(one, "Talks", [], 1000);
  expect(other.id).not.toBe(list.id);
  expect(editList(two, list.id, (was) => ({ ...was, name: "Sunday" })).lists.map((item) => item.name)).toEqual(["Sunday", "Talks"]);
  expect(editList(two, list.id, () => null).lists.map((item) => item.name)).toEqual(["Talks"]);
});

test("one's own videos in a section: the last one first, and an empty section leaves nothing behind", () => {
  const some = putIn(putIn(EMPTY, "x", "a"), "x", "b");
  expect(some.mine).toEqual({ x: ["b", "a"] });
  expect(putIn(some, "x", "a").mine).toEqual({ x: ["a", "b"] });
  expect(takeOut(takeOut(some, "x", "a"), "x", "b").mine).toEqual({});
});

test("a hidden channel hides its videos, until it is shown again", () => {
  const some = with_({ hidden: { "@a": "A", v9: "Nine" } });
  expect([isHidden(some, { v: "v1", c: "a" }), isHidden(some, { v: "v9", c: "b" }), isHidden(some, { v: "v1", c: "b" })]).toEqual([true, true, false]);
  expect(shownAgain(some, "@a").hidden).toEqual({ v9: "Nine" });
});

test("lists, own videos and what is hidden survive storage, a backup and a clean-up", () => {
  const card = (t: string) => ({ t, c: "c", cn: "C" });
  const some = with_({ cards: { a: card("A"), b: card("B"), z: card("Z") }, lists: [{ id: "l", name: "L", vids: ["a"] }], mine: { x: ["b"] }, series: { s: 5 }, hidden: { q: "Q" }, theme: "dark" });
  expect(read(JSON.parse(JSON.stringify(some)))).toEqual(some);
  expect(Object.keys(pruned(some).cards)).toEqual(["a", "b"]);
  expect(read({ lists: [{ id: "", name: "x" }, { id: "k", name: " " }, { id: "ok", name: "Ok", vids: ["a", 3] }], theme: "pink", mine: { x: [] }, hidden: { a: 3 } })).toEqual({ ...EMPTY, lists: [{ id: "ok", name: "Ok", vids: ["a"] }] });
  const both = merged(with_({ lists: [{ id: "l", name: "Mine", vids: ["b"] }], mine: { x: ["c"], y: ["d"] }, series: { s: 9 } }), some);
  expect(both.lists).toEqual([{ id: "l", name: "Mine", vids: ["b", "a"] }]);
  expect([both.mine, both.series, both.hidden, both.theme]).toEqual([{ x: ["c", "b"], y: ["d"] }, { s: 9 }, { q: "Q" }, "auto"]);
});

test("how the player was left is kept, and a wrong value becomes the normal one", () => {
  const left = { ...EMPTY, wide: true, sound: { volume: 35, muted: true }, captions: { on: false, lang: "zh-TW", size: 2 } };
  expect(read(JSON.parse(JSON.stringify(left)))).toEqual(left);
  expect(read({ wide: "yes", sound: { volume: 400, muted: "no" }, captions: { on: "x", lang: 3, size: 9 } })).toEqual({ ...EMPTY, sound: { volume: 100, muted: false } });
  expect(read({ sound: 3, captions: null })).toEqual(EMPTY);
});
