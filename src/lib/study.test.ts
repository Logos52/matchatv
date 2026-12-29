import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";

import { minutes, NOTES, parseStudy, readStudy } from "@/lib/study";

const vid = "nxi9M5jVTs0";
const files = fs.readdirSync(NOTES).filter((name) => name.endsWith(".md"));

test("reads the few forms the notes use, and nothing else", () => {
  const text = `# Title\n\nMatt Palmer · [Watch on YouTube](https://www.youtube.com/watch?v=${vid})\n\nFirst line\nof one paragraph, with **bold** words.\n\n## A heading\n\n- [0:31](https://www.youtube.com/watch?v=${vid}&t=31s) What it is.\n- [a page](https://example.com/x) and <b>markup</b>\n\n<figure>\n<picture>\n\n<img src="x.light.png" alt="Three levels">\n</picture>\n<figcaption>What it\nshows.</figcaption>\n</figure>\n\n[bad](javascript:alert)`;
  expect(parseStudy(text, vid)).toEqual([
    { p: ["First line of one paragraph, with ", { b: "bold" }, " words."] },
    { h: "A heading" },
    { ul: [[{ at: 31, x: "0:31" }, " What it is."], [{ href: "https://example.com/x", x: "a page" }, " and <b>markup</b>"]] },
    { fig: vid, alt: "Three levels", cap: "What it shows." },
    { p: ["bad"] },
  ]);
  expect(minutes([{ h: "two words" }])).toBe(1);
  expect(readStudy("aaaaaaaaaaa")).toBeUndefined();
  expect(readStudy("../../../etc")).toBeUndefined();
});

test("every note on the site can be read, and its pictures and moments are there", () => {
  expect(files.length).toBeGreaterThan(5);
  for (const name of files) {
    const id = name.replace(/\.md$/, "");
    const { mins, blocks } = readStudy(id)!;
    expect(mins).toBeLessThan(8);
    expect("p" in blocks[0]).toBe(true);
    for (const block of blocks) {
      if ("fig" in block) for (const mode of ["light", "dark"]) expect(fs.existsSync(path.join("public", "notes", `${block.fig}.${mode}.svg`))).toBe(true);
    }
    // The last list is the moments, in the order of the video.
    const last = blocks.at(-1)!;
    const times = "ul" in last ? last.ul.map(([first]) => (typeof first === "object" && "at" in first ? first.at : -1)) : [];
    expect([name, times.length > 2, times.every((at, index) => at >= 0 && (index === 0 || at > times[index - 1]))]).toEqual([name, true, true]);
    // Own words, not lines from the talk.
    expect(fs.readFileSync(path.join(NOTES, name), "utf8").replace(/<[^>]+>/g, "")).not.toMatch(/["“][^"”]{80,}["”]/);
  }
});
