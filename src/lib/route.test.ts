import { expect, test } from "bun:test";

import { LISTS, parse, to } from "@/lib/route";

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

test("anything else is no page", () => {
  for (const path of ["/nothing", "/section", "/section/a/b/c", "/section/a/channels/b", "/section/a/channels/channels", "/section/a/b/channels/c", "/watch/short", "/watch/AF8d72mA41M/x", "/about/x", "/channel/a/b", "/channel/%E0%A4%A"]) expect([path, parse(path)]).toEqual([path, null]);
});
