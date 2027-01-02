import { expect, test } from "bun:test";

import { chaptersIn } from "./chapters";

test("reads the list of times in a description", () => {
  const text = "How it was made.\n\nReferences at 12:30 in the video.\n\n▀▀▀\n0:00 The quest for color\n1:52 The LED\n10:05 – Gallium nitride\n1:02:03 What came after\n\nThanks to 3:16 people.";
  expect(chaptersIn(text)).toEqual([
    { at: 0, label: "The quest for color" },
    { at: 112, label: "The LED" },
    { at: 605, label: "Gallium nitride" },
    { at: 3723, label: "What came after" },
  ]);
});

test("knows the ways people write it", () => {
  const same = [
    { at: 0, label: "Intro" },
    { at: 65, label: "Part 1: Why" },
    { at: 130, label: "End" },
  ];
  expect(chaptersIn("(0:00) Intro\n(1:05) Part 1: Why\n(2:10) End")).toEqual(same);
  expect(chaptersIn("00:00:00 - Intro\n00:01:05 - Part 1: Why\n00:02:10 - End")).toEqual(same);
  expect(chaptersIn("• 0:00 Intro\n• 1:05 Part 1: Why\n• 2:10 End")).toEqual(same);
  expect(chaptersIn("1. 0:00 Intro\n2. 1:05 Part 1: Why\n3. 2:10 End")).toEqual(same);
  expect(chaptersIn("Intro 0:00\nPart 1: Why - 1:05\nEnd (2:10)")).toEqual(same);
  expect(chaptersIn("0:00 - 1:05 Intro\n1:05 - 2:10 Part 1: Why\n2:10 - 3:00 End")).toEqual(same);
  expect(chaptersIn("0:00 開場\n1:05 為什麼\n2:10 結尾").map(({ label }) => label)).toEqual(["開場", "為什麼", "結尾"]);
});

test("is as strict as YouTube", () => {
  expect(chaptersIn("")).toEqual([]);
  expect(chaptersIn("0:00 Intro\n1:05 End")).toEqual([]);
  expect(chaptersIn("0:30 Intro\n1:05 Why\n2:10 End")).toEqual([]);
  expect(chaptersIn("0:00 Intro\n0:05 Why\n2:10 End")).toEqual([]);
  expect(chaptersIn("0:00\n1:05\n2:10")).toEqual([]);
  // Two lists, as in a description in two languages: the first one counts.
  expect(chaptersIn("0:00 One\n1:00 Two\n2:00 Three\n0:00 一\n1:00 二\n2:00 三").map(({ label }) => label)).toEqual(["One", "Two", "Three"]);
});
