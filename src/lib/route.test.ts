import { expect, test } from "bun:test";

import { LISTS, parse, to } from "@/lib/route";

test("every address the app writes is one it can read", () => {
  expect(parse(to.home)).toEqual({ page: "home" });
  expect(parse(to.section("yuzu-science"))).toEqual({ page: "section", id: "yuzu-science", tab: "videos" });
  expect(parse(to.section("a b", "channels"))).toEqual({ page: "section", id: "a b", tab: "channels" });
  expect(parse(to.channel("韓勾"))).toEqual({ page: "channel", id: "韓勾" });
  expect(parse(to.watch("AF8d72mA41M"))).toEqual({ page: "watch", vid: "AF8d72mA41M" });
  for (const id of LISTS) expect(parse(to.list(id))).toEqual({ page: "list", id });
  expect([parse(to.sections), parse(to.next), parse(to.about)]).toEqual([{ page: "sections" }, { page: "next" }, { page: "about" }]);
});

test("anything else is no page", () => {
  for (const path of ["/nothing", "/section", "/section/a/videos", "/section/a/channels/b", "/watch/short", "/watch/AF8d72mA41M/x", "/about/x", "/channel/a/b", "/channel/%E0%A4%A"]) expect([path, parse(path)]).toEqual([path, null]);
});
