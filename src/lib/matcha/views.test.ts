import { expect, test } from "bun:test";

import type { Card } from "@/lib/types";

import type { Show, Tier } from "./schema";
import { resolveNetwork, stubCard, type Library } from "./select";
import { VIEWS, cameFrom, entriesOf, fromShow, groupEntries, isTiered, isView, sameAs, showHref, viewAt, viewHref } from "./views";

test("the start view lives at the root and the others under /v/", () => {
  expect(viewHref("modes")).toBe("/");
  expect(viewHref("modes", { tier: "learn" })).toBe("/?tier=learn");
  expect(viewHref("trending", { tab: "talks" })).toBe("/v/trending?tab=talks");
  expect(viewHref("playlists", { set: undefined })).toBe("/v/playlists");
});

test("a path maps back to its view, and anything else is not the home", () => {
  expect(viewAt("/")).toBe("modes");
  for (const view of VIEWS) expect(viewAt(viewHref(view.id))).toBe(view.id);
  for (const path of ["/v/nope", "/v", "/watch/abc", "/n/science", "/settings"]) expect(viewAt(path)).toBeNull();
});

test("the pages folded in from HTube are views, and a tier does not narrow them", () => {
  for (const id of ["feed", "trending", "topics", "playlists", "subscriptions"]) {
    expect(isView(id)).toBe(true);
    if (isView(id)) expect(isTiered(id)).toBe(false);
  }
  for (const id of ["modes", "networks", "custom"] as const) expect(isTiered(id)).toBe(true);
});

test("a video opened from a show carries its network and show, and the watch page reads them back", () => {
  expect(showHref("science", "veritasium")).toBe("/n/science/veritasium");
  expect(fromShow("science", "veritasium")).toBe("on=science/veritasium");
  expect(cameFrom("science/veritasium")).toEqual({ network: "science", show: "veritasium" });
  for (const junk of [undefined, "", "science", "/veritasium"]) expect(cameFrom(junk)).toEqual({});
});

const tier: Tier = { id: "learn", name: "Learn" };
const libraries = new Map<string, Library>();
const show = (network: string, id: string, title: string, videos: [string, string][]): Show => ({
  id,
  network,
  title,
  kind: "creator",
  videos: videos.map(([vid, type]) => ({ vid, title: vid, type })),
});
const card = (vid: string): Card => stubCard({ vid });

test("the view builder groups videos by tier, network, show or type", () => {
  const travel = resolveNetwork({ id: "travel", name: "Travel", tier: "learn" }, tier, [show("travel", "dee", "Dee", [["SHARED00000", "vlog"], ["DEE00000001", "vlog"]]), show("travel", "eli", "Eli", [["ELI00000001", "guide"]])], libraries);
  const food = resolveNetwork({ id: "food", name: "Food", tier: "learn" }, tier, [show("food", "mia", "Mia", [["SHARED00000", "vlog"]])], libraries);
  const entries = entriesOf([travel, food], 8);
  expect(entries.map((entry) => [entry.networkId, entry.showId, entry.card.vid])).toEqual([
    ["travel", "dee", "SHARED00000"],
    ["travel", "eli", "ELI00000001"],
    ["travel", "dee", "DEE00000001"],
    ["food", "mia", "SHARED00000"],
  ]);

  // A video on two networks shows under both. Grouped by type it shows once.
  expect(groupEntries(entries, "network").map((group) => [group.name, group.items.length])).toEqual([["Travel", 3], ["Food", 1]]);
  // Grouped by show, the videos come show by show, and a show is named with its network.
  const byShow = groupEntries(entriesOf([travel, food], 8, "show"), "show");
  expect(byShow.map((group) => [group.name, group.items.length])).toEqual([["Dee on Travel", 2], ["Eli on Travel", 1], ["Mia on Food", 1]]);
  expect(groupEntries(entries, "type").map((group) => [group.name, group.items.length])).toEqual([["Vlog", 2], ["Guide", 1]]);
  expect(groupEntries(entries, "none")[0].items.length).toBe(3);
  expect(card("AAAAAAAAAAA").title).toBe("AAAAAAAAAAA");
});

test("the builder says when a combination is already a named view", () => {
  expect(sameAs("rows", "network")?.view).toBe("networks");
  expect(sameAs("list", "type")).toBeNull();
});
