import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";

import { ICONS } from "@/lib/icons";
import { buildShelf, readList, slice, slug, tidy } from "@/lib/shelf";

const shelf = buildShelf();
const listFile = fs.readFileSync(path.join(process.cwd(), "channel-list", "channels.md"), "utf8");

test("reads a section, its subject and its channels from the channel list", () => {
  const [section] = readList("# Channels\n\n## Tofu Design\n**Subject:** Design\n\n- [Name | With a bar](https://www.youtube.com/@handle) — what it is about\n- [No text](https://www.youtube.com/@other)\n\n## Empty\n");
  expect(section).toEqual({ name: "Tofu Design", about: "Design", channels: [{ name: "Name | With a bar", handle: "handle", about: "what it is about" }, { name: "No text", handle: "other", about: "" }] });
});

test("every channel in the list is on the shelf, in the sections that name it", () => {
  const list = readList(listFile);
  expect(shelf.sections.map((section) => section.name).sort()).toEqual(list.map((section) => section.name).sort());
  for (const { name, channels } of list) expect(shelf.sections.find((section) => section.name === name)!.channels).toEqual(channels.map(({ handle }) => handle.toLowerCase()));
  // A line the reader skips would drop a channel without a word.
  expect(list.flatMap((section) => section.channels).length).toBe(listFile.split("\n").filter((line) => line.startsWith("- [")).length);
});

test("sections.json knows every section, and only real icons", () => {
  const looks = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "matcha", "sections.json"), "utf8")) as { groups: string[]; sections: { name: string; icon: string; group: string }[] };
  expect(looks.sections.map((look) => look.name).sort()).toEqual(shelf.sections.map((section) => section.name).sort());
  for (const look of looks.sections) expect([look.name, look.icon in ICONS, looks.groups.includes(look.group)]).toEqual([look.name, true, true]);
});

test("hand picks come first in their section, with their own line", () => {
  const picks = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "matcha", "picks.json"), "utf8")) as Record<string, { vid: string; why?: string }[]>;
  for (const [name, chosen] of Object.entries(picks)) {
    const section = shelf.sections.find((item) => item.name === name)!;
    expect(section.videos!.slice(0, chosen.length)).toEqual(chosen.map((pick) => pick.vid));
    for (const pick of chosen) if (pick.why) expect(shelf.videos[pick.vid].w).toBe(pick.why);
  }
});

test("everything named on the shelf is there, and the counts are right", () => {
  for (const section of shelf.sections) {
    expect(section.count).toBe(section.videos!.length);
    for (const vid of section.videos!) expect(section.channels).toContain(shelf.videos[vid].c);
  }
  for (const [id, channel] of Object.entries(shelf.channels)) {
    expect(channel.count).toBe(channel.videos!.length);
    for (const vid of channel.videos!) expect(shelf.videos[vid].c).toBe(id);
  }
  expect(new Set(shelf.sections.map((section) => section.id)).size).toBe(shelf.sections.length);
});

test("a title loses its own channel's name at the end, and nothing else", () => {
  expect(tidy("What Is Time? | PBS Space Time", "PBS Space Time")).toBe("What Is Time?");
  expect(tidy("The Egg - A Short Story", "Kurzgesagt – In a Nutshell")).toBe("The Egg - A Short Story");
  expect(tidy("Vsauce - Vsauce", "Vsauce")).toBe("Vsauce");
  expect(slug("Cosmos & Curiosity")).toBe("cosmos-and-curiosity");
});

test("a slice holds what the page needs and names every channel in it", () => {
  const [section] = shelf.sections.filter((item) => item.count > 3);
  const part = slice(shelf, { videos: section.videos!.slice(0, 3), section: section.id });
  expect(Object.keys(part.videos)).toEqual(section.videos!.slice(0, 3));
  expect(part.whole).toBe(false);
  expect(part.sections.find((item) => item.id === section.id)!.videos).toEqual(section.videos!.slice(0, 3));
  for (const video of Object.values(part.videos)) expect(part.channels[video.c].name).toBe(shelf.channels[video.c].name);
  expect(JSON.stringify(part).length).toBeLessThan(60_000);
});
