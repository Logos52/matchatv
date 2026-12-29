import { expect, test } from "bun:test";

import { search } from "@/lib/library";
import { fit, holds } from "@/lib/match";

test("a word by itself is a better answer than one that starts with it, or has it inside", () => {
  expect([holds("rust and go", "rust"), holds("rusty things", "rust"), holds("can you trust it", "rust"), holds("go", "rust")]).toEqual([3, 2, 1, 0]);
  expect(holds("trust rust", "rust")).toBe(3);
  expect(holds("the c++ talk", "c++")).toBe(3);
  // No spaces in Chinese.
  expect(holds("看電影學中文", "中文")).toBe(3);
});

test("every word has to be somewhere, and the title counts most", () => {
  expect(fit("rust async", "Rust's Journey to Async/Await", "InfoQ")).toBeGreaterThan(fit("rust async", "Rust in 2021", "InfoQ", "about async"));
  expect(fit("rust async", "Rust in 2021", "InfoQ")).toBe(0);
  expect(fit("", "Anything", "Anyone")).toBe(0);
  expect(fit("simple made easy", "\"Simple Made Easy\" - Rich Hickey", "Strange Loop")).toBeGreaterThan(10);
});

test("searching the library for rust does not begin with trust", () => {
  const found = search("rust", 200);
  expect(found.slice(0, 20).every((item) => holds(item.title.toLowerCase(), "rust") > 1)).toBe(true);
  expect(search("rich hickey", 5).every((item) => /hickey/i.test(item.title + item.whyHn))).toBe(true);
  expect(search("  ")).toEqual([]);
});
