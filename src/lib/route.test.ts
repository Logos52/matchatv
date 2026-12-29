import { expect, test } from "bun:test";

import { linkIn, LISTS, parse, sheetOf, to, viewOf } from "@/lib/route";

test("every address the app writes is one it can read", () => {
  expect(parse(to.home)).toEqual({ page: "home" });
  expect(parse(to.section("yuzu-science"))).toEqual({ page: "section", id: "yuzu-science", tab: "videos" });
  expect(parse(to.section("a b", "channels"))).toEqual({ page: "section", id: "a b", tab: "channels" });
  expect(parse(to.section("lab", "videos", "flow-state"))).toEqual({ page: "section", id: "lab", part: "flow-state", tab: "videos" });
  expect(parse(to.section("a b", "channels", "c/d"))).toEqual({ page: "section", id: "a b", part: "c/d", tab: "channels" });
  expect(parse(to.channel("韓勾"))).toEqual({ page: "channel", id: "韓勾" });
  expect(parse(to.watch("AF8d72mA41M"))).toEqual({ page: "watch", vid: "AF8d72mA41M" });
  expect(parse(to.watch("7_kbBlaCQ9k", 3234))).toEqual({ page: "watch", vid: "7_kbBlaCQ9k", at: 3234 });
  expect(parse("/watch/7_kbBlaCQ9k?t=53m54s")).toEqual({ page: "watch", vid: "7_kbBlaCQ9k", at: 3234 });
  for (const id of LISTS) expect(parse(to.list(id))).toEqual({ page: "list", id });
  expect([parse(to.sections), parse(to.next), parse(to.about)]).toEqual([{ page: "sections" }, { page: "next" }, { page: "about" }]);
});

test("the library's pages have addresses too", () => {
  expect(parse(to.explore())).toEqual({ page: "explore" });
  expect(parse(to.explore("software"))).toEqual({ page: "explore", id: "software" });
  expect(parse(to.explore("software", "web-development"))).toEqual({ page: "explore", id: "software", topic: "web-development" });
  expect([parse(to.series()), parse(to.series("hn-canon"))]).toEqual([{ page: "series" }, { page: "series", id: "hn-canon" }]);
  expect(parse(to.search("c++ & 中文"))).toEqual({ page: "search", q: "c++ & 中文" });
  expect([parse(to.own("abc")), parse(to.hidden)]).toEqual([{ page: "own", id: "abc" }, { page: "hidden" }]);
});

test("a page's videos come from its topic, its series or its search", () => {
  expect(["/explore/software/web-development", "/series/hn-canon", "/search?q=rust", "/series", "/", "/watch/AF8d72mA41M", "/search?q="].map((path) => sheetOf(parse(path)!))).toEqual(["/explore/software", "/series/hn-canon", "/search?q=rust", null, null, null, null]);
});

test("a channel or a video leaves the view as it is", () => {
  expect(["/", "/section/lab", "/list/abc", "/explore/games", "/series", "/channel/veritasium", "/watch/AF8d72mA41M", "/search?q=a"].map((path) => viewOf(parse(path)!))).toEqual(["shelves", "shelves", "shelves", "explore", "series", null, null, null]);
});

test("finds the video in any kind of YouTube link", () => {
  const vid = "AF8d72mA41M";
  for (const link of [`https://www.youtube.com/watch?v=${vid}`, `youtube.com/watch?v=${vid}&list=PLx`, `https://m.youtube.com/watch?app=desktop&v=${vid}`, `https://music.youtube.com/watch?v=${vid}`, `https://youtu.be/${vid}?si=abc`, `https://www.youtube.com/shorts/${vid}`, `https://www.youtube.com/live/${vid}?feature=share`, `https://www.youtube-nocookie.com/embed/${vid}`, `  https://youtu.be/${vid} `]) expect([link, linkIn(link)]).toEqual([link, { vid }]);
  expect(linkIn(`https://youtu.be/${vid}?t=95`)).toEqual({ vid, at: 95 });
  expect(linkIn(`https://www.youtube.com/watch?v=${vid}&t=1m35s`)).toEqual({ vid, at: 95 });
  for (const text of ["", "rust", "programming", vid, "https://www.youtube.com/@veritasium", "https://www.youtube.com/watch?v=short", `https://example.com/watch?v=${vid}`, "https://youtu.be/", "what is c++?"]) expect([text, linkIn(text)]).toEqual([text, undefined]);
});

test("anything else is no page", () => {
  for (const path of ["/nothing", "/section", "/section/a/b/c", "/section/a/channels/b", "/section/a/channels/channels", "/section/a/b/channels/c", "/watch/short", "/watch/AF8d72mA41M/x", "/about/x", "/channel/a/b", "/channel/%E0%A4%A", "/list", "/list/a/b", "/explore/a/b/c", "/series/a/b", "/search/a", "/hidden/a"]) expect([path, parse(path)]).toEqual([path, null]);
});
