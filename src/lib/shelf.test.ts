import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";

import { ICONS } from "@/lib/icons";
import { buildShelf, channelsIn, inTurn, readLink, readList, readPick, slice, slug, tidy } from "@/lib/shelf";

const shelf = buildShelf();
const listFile = fs.readFileSync(path.join(process.cwd(), "channel-list", "channels.md"), "utf8");

test("reads a section, its subject and its channels from the channel list", () => {
  const [section] = readList("# Channels\n\n## Tofu Design\n**Subject:** Design\n\n- [Name | With a bar](https://www.youtube.com/@handle) — what it is about\n- [No text](https://www.youtube.com/@other)\n\n## Empty\n");
  expect(section).toEqual({ name: "Tofu Design", about: "Design", picks: [], channels: [{ name: "Name | With a bar", handle: "handle", about: "what it is about" }, { name: "No text", handle: "other", about: "" }], parts: [] });
});

test("a smaller heading divides the section above it", () => {
  const [lab, next, ...none] = readList("### Lost\n- [A](https://www.youtube.com/@a)\n\n## Lab\n- [B](https://www.youtube.com/@b)\n\n### One\n**Subject:** The first\n1. [T](https://youtu.be/wyM8cSv85hk) — B\n- [C](https://www.youtube.com/@c)\n\n### Two\n\n## Next\n- [D](https://www.youtube.com/@d)\n");
  expect([lab.name, lab.channels.length, lab.parts.map((part) => [part.name, part.about, part.picks.length, part.channels.length])]).toEqual(["Lab", 1, [["One", "The first", 1, 1], ["Two", "", 0, 0]]]);
  expect(channelsIn(lab).map((channel) => channel.name)).toEqual(["B", "C"]);
  expect([next.name, next.parts, none]).toEqual(["Next", [], []]);
});

test("every channel in the list is on the shelf, in the sections that name it", () => {
  const list = readList(listFile);
  expect(shelf.sections.map((section) => section.name)).toEqual(list.map((section) => section.name));
  // A channel can sit in more than one part of a divided section. The shelf lists it once.
  for (const section of list) expect(shelf.sections.find((item) => item.name === section.name)!.channels).toEqual([...new Set(channelsIn(section).map(({ handle }) => handle.toLowerCase()))]);
  // A line the reader skips would drop a channel without a word.
  expect(list.flatMap(channelsIn).length).toBe(listFile.split("\n").filter((line) => line.startsWith("- [")).length);
  expect(list.flatMap((section) => [section, ...section.parts]).flatMap((section) => section.picks).length).toBe(listFile.split("\n").filter((line) => /^\d+\. \[/.test(line)).length);
});

test("the first five sections are the pinned ones", () => {
  expect(shelf.sections.map((section) => section.pin)).toEqual(shelf.sections.map((_, at) => (at < 5 ? at + 1 : undefined)));
});

test("reads the video and the start from any YouTube address", () => {
  const vid = "7_kbBlaCQ9k";
  expect([`https://www.youtube.com/watch?v=${vid}`, `https://youtu.be/${vid}`, `https://m.youtube.com/watch?v=${vid}&list=PL1`].map(readLink)).toEqual([{ vid }, { vid }, { vid }]);
  expect([`https://www.youtube.com/watch?v=${vid}&t=3234s`, `https://youtu.be/${vid}?t=3234`, `https://youtu.be/${vid}?t=53m54s`, `https://www.youtube.com/watch?t=0h53m54s&v=${vid}`].map((link) => readLink(link)?.start)).toEqual([3234, 3234, 3234, 3234]);
  expect(["https://youtube.com/@name", "https://example.com/watch?v=7_kbBlaCQ9k", "not a link", "https://youtu.be/short"].map(readLink)).toEqual([null, null, null, null]);
});

test("reads a pinned video, and a pinned part of one", () => {
  expect(readPick("3. [Why AI Agents Are Turning Into Bots — Lauren Tan & Matt Palmer](https://www.youtube.com/watch?v=wyM8cSv85hk) — Latent Space")).toEqual({ vid: "wyM8cSv85hk", title: "Why AI Agents Are Turning Into Bots — Lauren Tan & Matt Palmer", channel: "Latent Space" });
  expect(readPick('1. [Software factories — "Everything is developer experience" (53:54–58:38)](https://www.youtube.com/watch?v=7_kbBlaCQ9k&t=3234s) — Matt Palmer — headliner: unpacks the triangle')).toEqual({
    vid: "7_kbBlaCQ9k",
    title: "Software factories",
    channel: "Matt Palmer",
    why: "Unpacks the triangle.",
    start: 3234,
    end: 3518,
    part: "Everything is developer experience",
  });
  expect([readPick("- [A channel](https://www.youtube.com/@handle) — about"), readPick("1. [No channel](https://youtu.be/wyM8cSv85hk)")]).toEqual([null, null]);
});

test("pinned videos lead their section, and a part keeps its own reason", () => {
  for (const { name, picks } of readList(listFile)) {
    const section = shelf.sections.find((item) => item.name === name)!;
    expect((section.front ?? []).map((pin) => pin.v)).toEqual(picks.map((pick) => pick.vid));
    expect(section.videos!.slice(0, picks.length)).toEqual(picks.map((pick) => pick.vid));
    for (const [at, pick] of picks.entries()) if (pick.part) expect(section.front![at]).toMatchObject({ s: pick.start, t: pick.part, w: pick.why });
  }
});

test("a video pinned twice keeps the first reason, and shows the other one only where it was given", () => {
  const first = new Map<string, string>();
  for (const section of readList(listFile).flatMap((item) => [item, ...item.parts]))
    for (const { vid, why, part } of section.picks) {
      if (!why || part) continue;
      if (!first.has(vid)) first.set(vid, why);
      const pin = shelf.sections.flatMap((item) => [item, ...(item.parts ?? [])]).find((item) => item.name === section.name)!.front!.find((item) => item.v === vid)!;
      expect([section.name, vid, pin.w ?? shelf.videos[vid].w]).toEqual([section.name, vid, why]);
    }
  for (const [vid, why] of first) expect([vid, shelf.videos[vid].w]).toEqual([vid, why]);
});

test("a divided section shows what was picked for its parts, and nothing else", () => {
  const list = readList(listFile).filter((section) => section.parts.length);
  expect(list.map((section) => [section.name, section.parts.map((part) => part.name)])).toEqual([["Flow Loop Lab", ["Flow state", "Cognitive load", "Feedback loops"]]]);
  for (const { name, picks, parts } of list) {
    const section = shelf.sections.find((item) => item.name === name)!;
    expect(section.parts!.map((part) => [part.name, part.of, part.videos])).toEqual(parts.map((part) => [part.name, section.id, part.picks.map((pick) => pick.vid)]));
    for (const part of section.parts!) expect([part.name, part.count >= 5, part.count === part.videos!.length, Boolean(part.about), part.color]).toEqual([part.name, true, true, true, section.color]);
    expect(section.videos!.toSorted()).toEqual([...new Set([...picks, ...parts.flatMap((part) => part.picks)].map((pick) => pick.vid))].sort());
    // Every part has one near the top, where Home picks from.
    const near = section.videos!.slice(0, picks.length + parts.length);
    for (const part of section.parts!) expect(near).toContain(part.videos![0]);
  }
});

test("the channels of a section take turns, and talks about everything come last", () => {
  expect(inTurn([["a1", "a2", "a3"], [], ["b1"], ["c1", "c2"]])).toEqual(["a1", "b1", "c1", "a2", "c2", "a3"]);
  const broad = (vid: string) => Boolean(shelf.channels[shelf.videos[vid].c].broad);
  for (const section of shelf.sections.filter((item) => !item.parts)) {
    const chosen = section.videos!.slice(section.front?.length ?? 0);
    expect([section.name, chosen.findLastIndex((vid) => !broad(vid)) < (chosen.findIndex(broad) + 1 || Infinity)]).toEqual([section.name, true]);
  }
});

test("sections.json knows every section, and only real icons", () => {
  const looks = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "matcha", "sections.json"), "utf8")) as { groups: string[]; sections: { name: string; icon: string; group: string; parts?: Record<string, string> }[] };
  expect(looks.sections.map((look) => look.name).sort()).toEqual(shelf.sections.map((section) => section.name).sort());
  for (const look of looks.sections) expect([look.name, look.icon in ICONS, looks.groups.includes(look.group)]).toEqual([look.name, true, true]);
  for (const { name, parts } of shelf.sections) {
    const icons = looks.sections.find((look) => look.name === name)!.parts;
    expect([name, icons && Object.keys(icons)]).toEqual([name, parts?.map((part) => part.name)]);
    for (const icon of Object.values(icons ?? {})) expect([icon, icon in ICONS]).toEqual([icon, true]);
  }
});

test("hand picks come after the pinned ones, with their own line", () => {
  const picks = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "matcha", "picks.json"), "utf8")) as Record<string, { vid: string; why?: string }[]>;
  for (const [name, chosen] of Object.entries(picks)) {
    const section = shelf.sections.find((item) => item.name === name)!;
    const pins = new Set(section.front?.map((pin) => pin.v));
    const rest = chosen.filter((pick) => !pins.has(pick.vid));
    expect(section.videos!.slice(pins.size, pins.size + rest.length)).toEqual(rest.map((pick) => pick.vid));
    for (const pick of rest) if (pick.why) expect(shelf.videos[pick.vid].w).toBe(pick.why);
  }
});

test("everything named on the shelf is there, and the counts are right", () => {
  for (const section of shelf.sections) {
    expect(section.count).toBe(section.videos!.length);
    const pins = new Set([section, ...(section.parts ?? [])].flatMap((item) => item.front ?? []).map((pin) => pin.v));
    for (const vid of section.videos!) if (!pins.has(vid)) expect(section.channels).toContain(shelf.videos[vid].c);
  }
  for (const [id, channel] of Object.entries(shelf.channels)) {
    // One that is here for a pinned video has the rest of its videos in the library.
    if (channel.more) expect([id, channel.handle, channel.count >= channel.videos!.length]).toEqual([id, undefined, true]);
    else expect([id, channel.count]).toEqual([id, channel.videos!.length]);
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

test("a slice has the videos of a part on that section's page only", () => {
  const lab = shelf.sections.find((section) => section.parts)!;
  const parts = (section: string) => slice(shelf, { videos: lab.videos!, section }).sections.find((item) => item.id === lab.id)!.parts!.map((part) => part.videos);
  expect(parts(lab.id)).toEqual(lab.parts!.map((part) => part.videos));
  expect(parts("yuzu-science")).toEqual(lab.parts!.map(() => undefined));
});
