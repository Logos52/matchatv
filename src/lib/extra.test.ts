import { expect, test } from "bun:test";

import { grouped, named, onShelf } from "@/lib/extra";
import { shelf } from "@/lib/shelf";

test("what is kept has the same name in every build", async () => {
  const ask = named("youtube-things", async (id: string) => `answer to ${id}`);
  expect(`${ask}`).toBe("youtube-things");
  expect(await ask("a")).toBe("answer to a");
});

test("a channel that joins changes its own group and no other", () => {
  const handles = Object.values(shelf().channels).flatMap(({ handle }) => (handle ? [handle] : []));
  const before = grouped(handles).map((group) => group.join());
  const after = grouped(["ANewOne", ...handles.toReversed()]).map((group) => group.join());
  expect(before.length).toBe(12);
  expect(after.filter((group) => !before.includes(group)).length).toBe(1);
  expect(grouped(handles).flat().toSorted()).toEqual(handles.toSorted());
});

test("an upload that is on the shelf already is not there twice", () => {
  const all = shelf();
  const [vid, { c }] = Object.entries(all.videos)[0];
  expect(onShelf(all, c, [{ vid, title: "x", when: "2026-12-01T00:00:00Z", seconds: 600 }, { vid: "new", title: "New", when: "2026-12-02T10:00:00Z", seconds: 700 }])).toEqual([{ v: "new", t: "New", c, d: "2026-12-02", n: 700 }]);
});
