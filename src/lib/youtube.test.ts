import { afterEach, beforeEach, expect, test } from "bun:test";

import { channelInfos, gather, lengths, recent, secondsOf, told, uploads } from "@/lib/youtube";

const real = globalThis.fetch;
let asked: URL[] = [];
const answer = (reply: (url: URL) => unknown) => {
  globalThis.fetch = (async (input: string) => {
    const url = new URL(input);
    asked.push(url);
    const body = reply(url);
    return typeof body === "number" ? new Response("{}", { status: body }) : Response.json(body);
  }) as unknown as typeof fetch;
};
beforeEach(() => {
  asked = [];
  process.env.YOUTUBE_API_KEY = "test";
});
afterEach(() => {
  globalThis.fetch = real;
  delete process.env.YOUTUBE_API_KEY;
});

test("reads YouTube's way of writing a length", () => {
  expect([secondsOf("PT1H2M3S"), secondsOf("PT45S"), secondsOf("P1DT1S"), secondsOf("P0D"), secondsOf("junk"), secondsOf(undefined)]).toEqual([3723, 45, 86_401, undefined, undefined, undefined]);
});

test("lengths come 50 to a call", async () => {
  answer((url) => ({ items: url.searchParams.get("id")!.split(",").map((id) => ({ id, contentDetails: { duration: id === "live" ? "P0D" : "PT2M" } })) }));
  const found = await lengths(["live", ...Array.from({ length: 60 }, (_, at) => `v${at}`)]);
  expect([asked.length, Object.keys(found).length, found.v0, found.live]).toEqual([2, 60, 120, undefined]);
});

test("a channel YouTube does not know is left out", async () => {
  answer((url) => (url.searchParams.get("forHandle") === "@gone" ? { items: [] } : { items: [{ snippet: { thumbnails: { medium: { url: "face" } } }, contentDetails: { relatedPlaylists: { uploads: "UU1" } } }] }));
  expect(await channelInfos(["here", "gone"])).toEqual({ here: { face: "face", uploads: "UU1" } });
});

test("uploads: no Shorts and no live streams, and the new ones are a few from each channel, newest first", async () => {
  const item = (id: string, day: string) => ({ snippet: { title: id }, contentDetails: { videoId: id, videoPublishedAt: `2026-12-${day}T10:00:00Z` } });
  const lists: Record<string, unknown> = { A: { items: [item("a1", "20"), item("a2", "19"), item("a3", "18"), item("old", "01")] }, B: { items: [item("short", "22"), item("live", "22"), item("b1", "21")] }, C: 404 };
  const long: Record<string, string> = { short: "PT3M", live: "P0D" };
  answer((url) => (url.pathname.endsWith("playlistItems") ? lists[url.searchParams.get("playlistId")!] : { items: url.searchParams.get("id")!.split(",").map((id) => ({ id, contentDetails: { duration: long[id] ?? "PT10M" } })) }));
  const all = await uploads(["A", "B", "C"]);
  expect(Object.entries(all).map(([list, videos]) => [list, videos.map((video) => video.vid)])).toEqual([["A", ["a1", "a2", "a3", "old"]], ["B", ["b1"]]]);
  expect(recent(all, "2026-12-05", 2, 10).map(({ vid, list, seconds }) => [vid, list, seconds])).toEqual([["b1", "B", 600], ["a1", "A", 600], ["a2", "A", 600]]);
  expect(recent(all, "2026-12-05", 2, 2).map(({ vid }) => vid)).toEqual(["b1", "a1"]);
});

test("a channel that mostly makes Shorts is looked at further back", async () => {
  const items = (list: string) => ({ items: Array.from({ length: 40 }, (_, at) => ({ snippet: { title: `${list}${at}` }, contentDetails: { videoId: `${list}${at}`, videoPublishedAt: `2026-12-${String(28 - Math.floor(at / 2)).padStart(2, "0")}T${String(23 - (at % 2)).padStart(2, "0")}:00:00Z` } })) });
  answer((url) => (url.pathname.endsWith("playlistItems") ? items(url.searchParams.get("playlistId")!) : { items: url.searchParams.get("id")!.split(",").map((id) => ({ id, contentDetails: { duration: id[0] === "s" && Number(id.slice(1)) < 20 ? "PT50S" : "PT10M" } })) }));
  const all = await uploads(["s", "m"]);
  expect([all.s.length, all.s[0].vid, all.m.length, all.m[0].vid]).toEqual([15, "s20", 15, "m0"]);
  // The other channel's older videos are not asked about.
  expect(asked.some((url) => url.searchParams.get("id")?.split(",").includes("m20"))).toBe(false);
});

test("one failure is passed over, many are an error, so a bad moment is never kept", async () => {
  const job = (failing: number) => async (at: number) => {
    if (at < failing) throw new Error("no answer");
    return at;
  };
  const list = Array.from({ length: 40 }, (_, at) => at);
  expect((await gather(list, 10, job(3))).length).toBe(37);
  await expect(gather(list, 10, job(6))).rejects.toThrow("no answer");
  answer(() => 403);
  await expect(channelInfos(["a", "b"])).rejects.toThrow("YouTube answered 403 to channels");
});

test("an error never carries the key", async () => {
  process.env.YOUTUBE_API_KEY = "secret-key";
  answer(() => 400);
  const message = await lengths(["a"]).catch((error: Error) => `${error.message}${error.stack}`);
  expect(message).not.toContain("secret-key");
});

test("one video: its chapters come from the description, and it says whether someone paid to be in it", async () => {
  const snippet = { description: "0:00 Start\n1:00 Middle\n2:00 End" };
  const chapters = [{ at: 0, label: "Start" }, { at: 60, label: "Middle" }, { at: 120, label: "End" }];
  answer(() => ({ items: [{ snippet, paidProductPlacementDetails: { hasPaidProductPlacement: true } }] }));
  expect(await told("abcdefghijk")).toEqual({ chapters, paid: true });
  expect([asked.length, asked[0].searchParams.get("part")]).toEqual([1, "snippet,paidProductPlacementDetails"]);
  answer(() => ({ items: [{ snippet, paidProductPlacementDetails: { hasPaidProductPlacement: false } }] }));
  expect(await told("abcdefghijk")).toEqual({ chapters });
  // A key that may not read that part.
  answer((url) => (url.searchParams.get("part") === "snippet" ? { items: [{ snippet }] } : 403));
  expect(await told("abcdefghijk")).toEqual({ chapters });
  answer(() => 403);
  await expect(told("abcdefghijk")).rejects.toThrow("YouTube answered 403 to videos");
  answer(() => ({ items: [] }));
  expect(await told("abcdefghijk")).toEqual({ chapters: [] });
});
