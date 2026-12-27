import { expect, test } from "bun:test";

import { library } from "@/lib/library";
import { reason } from "@/lib/reason";

test("says why without naming who said it", () => {
  expect(reason("HN commenters recommend it as the go-to explanation of phased arrays")).toBe("The go-to explanation of phased arrays.");
  expect(reason("Commenters repeatedly cite this video to explain why time slows down.")).toBe("Often used to explain why time slows down.");
  expect(reason("HN commenters bring it up when threads turn to noise.")).toBe("Useful when threads turn to noise.");
  expect(reason("A calm look at bridges.")).toBe("A calm look at bridges.");
  expect(reason("")).toBe("");
});

test("no line in the library names Hacker News by its initials or its commenters", () => {
  const bad = library().map((item) => reason(item.whyHn)).filter((line) => /\bHN\b|\bcommenters\b/i.test(line) || /^[a-z]/.test(line) || /\s{2,}/.test(line));
  expect(bad).toEqual([]);
});
