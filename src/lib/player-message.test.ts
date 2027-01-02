import { expect, test } from "bun:test";

import { isPlayerEnded, PLAYER_ORIGIN } from "./player-message";

test("detects ended from infoDelivery and onStateChange", () => {
  expect(isPlayerEnded(PLAYER_ORIGIN, JSON.stringify({ event: "infoDelivery", info: { playerState: 0 } }))).toBe(true);
  expect(isPlayerEnded(PLAYER_ORIGIN, JSON.stringify({ event: "onStateChange", info: 0 }))).toBe(true);
});

test("ignores other states, origins, and junk", () => {
  expect(isPlayerEnded(PLAYER_ORIGIN, JSON.stringify({ event: "infoDelivery", info: { playerState: 1 } }))).toBe(false);
  expect(isPlayerEnded(PLAYER_ORIGIN, JSON.stringify({ event: "onStateChange", info: 1 }))).toBe(false);
  expect(isPlayerEnded("https://evil.test", JSON.stringify({ event: "onStateChange", info: 0 }))).toBe(false);
  expect(isPlayerEnded(PLAYER_ORIGIN, "nope")).toBe(false);
  expect(isPlayerEnded(PLAYER_ORIGIN, { event: "onStateChange", info: 0 })).toBe(false);
});

import { adIn, chapterAt, chapterFrom, nextRate, parsePlayerInfo, playerCommand, playerEvent, qualityName, seekTarget, trackFor, watchAction } from "./player-message";

test("names the event of a player message", () => {
  expect(playerEvent(PLAYER_ORIGIN, JSON.stringify({ event: "onReady", info: null }))).toBe("onReady");
  expect([playerEvent("https://evil.test", JSON.stringify({ event: "onReady" })), playerEvent(PLAYER_ORIGIN, "nope"), playerEvent(PLAYER_ORIGIN, JSON.stringify({ info: 1 }))]).toEqual([null, null, null]);
});

test("parses infoDelivery fields and rejects the rest", () => {
  const data = JSON.stringify({ event: "infoDelivery", info: { currentTime: 12.5, duration: 100, playerState: 1, muted: true, volume: 50 } });
  expect(parsePlayerInfo(PLAYER_ORIGIN, data)).toEqual({ currentTime: 12.5, duration: 100, playerState: 1, muted: true, volume: 50 });
  expect(parsePlayerInfo("https://evil.test", data)).toBeNull();
  expect(parsePlayerInfo(PLAYER_ORIGIN, JSON.stringify({ event: "onReady" }))).toBeNull();
  expect(parsePlayerInfo(PLAYER_ORIGIN, "nope")).toBeNull();
  // The speed arrives the same way, when the viewer or the page changes it.
  expect(parsePlayerInfo(PLAYER_ORIGIN, JSON.stringify({ event: "infoDelivery", info: { playbackRate: 0.75 } }))).toEqual({ playbackRate: 0.75 });
  expect(parsePlayerInfo(PLAYER_ORIGIN, JSON.stringify({ event: "infoDelivery", info: { playbackRate: 0 } }))).toEqual({});
  // The player's first report has the same fields under another name.
  expect(parsePlayerInfo(PLAYER_ORIGIN, JSON.stringify({ event: "initialDelivery", info: { currentTime: 0, duration: 612, playerState: -1, playbackRate: 1 } }))).toEqual({ currentTime: 0, duration: 612, playerState: -1, playbackRate: 1 });
});

test("tells how large the player is laid out, and whether the video is live", () => {
  const info = { size: { width: 4747, height: 2670 }, videoData: { isLive: false }, playbackQuality: "hd1080", videoLoadedFraction: 0.3 };
  expect(parsePlayerInfo(PLAYER_ORIGIN, JSON.stringify({ event: "infoDelivery", info }))).toEqual({ height: 2670, stream: false, quality: "hd1080", loaded: 0.3 });
});

test("hears when an ad is on", () => {
  const say = (event: string, info: unknown = null, origin = PLAYER_ORIGIN) => adIn(origin, JSON.stringify({ event, info }));
  expect([say("onAdStart", "id"), say("onAdEnd", "id"), say("onAdStateChange", 1), say("onAdStateChange", 0), say("onAdStateChange", -1)]).toEqual([true, false, true, false, false]);
  expect([say("onStateChange", 1), say("infoDelivery", {}), say("onAdStart", "id", "https://evil.test"), adIn(PLAYER_ORIGIN, "nope")]).toEqual([null, null, null, null]);
});

test("builds commands", () => {
  expect(JSON.parse(playerCommand("seekTo", [5, true]))).toEqual({ event: "command", func: "seekTo", args: [5, true] });
  expect(JSON.parse(playerCommand("playVideo"))).toEqual({ event: "command", func: "playVideo", args: [] });
});

test("knows what captions a video has", () => {
  const about = (captions: unknown) => parsePlayerInfo(PLAYER_ORIGIN, JSON.stringify({ event: "apiInfoDelivery", info: { namespaces: ["captions"], captions } }));
  const en = { languageCode: "en", languageName: "English", displayName: "English", kind: "" };
  const zh = { languageCode: "zh-TW", languageName: "Chinese (Taiwan)", displayName: "Chinese (Taiwan) - Chinese (Taiwan)", kind: "" };
  const into = [{ languageCode: "zh-Hant", languageName: "Chinese (Traditional)" }, { languageCode: 3 }];
  expect(about({ track: en, tracklist: [en, zh], translationLanguages: into })).toEqual({ captions: { tracks: [{ code: "en", name: "English" }, { code: "zh-TW", name: "Chinese (Taiwan)" }], first: "en", into: [{ code: "zh-Hant", name: "Chinese (Traditional)" }] } });
  // Captions YouTube wrote itself are not in the list, only in use.
  expect(about({ track: { ...en, displayName: "English (auto-generated)", kind: "asr" }, tracklist: [] })).toEqual({ captions: { tracks: [{ code: "en", name: "English (auto-generated)", auto: true }], first: "en", into: [] } });
  expect([about({ track: {}, tracklist: [] }), about(undefined), about("x")]).toEqual([null, null, null]);
});

test("finds captions in the language someone wants", () => {
  const tracks = ["en", "zh", "zh-TW"].map((code) => ({ code, name: code }));
  expect([trackFor(tracks, "zh-TW")?.code, trackFor(tracks, "zh-CN")?.code, trackFor(tracks, "en-GB")?.code, trackFor(tracks, "de"), trackFor(tracks, "")]).toEqual(["zh-TW", "zh", "en", undefined, undefined]);
});

test("names the quality as YouTube does", () => {
  expect(["hd2160", "hd1080", "hd720", "large", "tiny", "unknown", "auto", ""].map(qualityName)).toEqual(["2160p", "1080p", "720p", "480p", "144p", "", "", ""]);
});

test("maps keys to what they do on YouTube", () => {
  expect(watchAction("k", false)).toEqual({ type: "toggle" });
  expect(watchAction(" ", false)).toEqual({ type: "toggle" });
  expect(watchAction("j", false)).toEqual({ type: "seek", by: -10 });
  expect(watchAction("ArrowRight", false)).toEqual({ type: "seek", by: 5 });
  expect(watchAction("4", false)).toEqual({ type: "seekPercent", percent: 40 });
  expect([watchAction("Home", false), watchAction("End", false)]).toEqual([{ type: "seekPercent", percent: 0 }, { type: "seekPercent", percent: 100 }]);
  expect(watchAction("N", true)).toEqual({ type: "next" });
  expect(watchAction("P", true)).toEqual({ type: "previous" });
  expect(["t", "f", "i", "c", "m"].map((key) => watchAction(key, false)?.type)).toEqual(["wide", "full", "mini", "captions", "mute"]);
  // These are typed with the shift key.
  expect([watchAction(">", true), watchAction("<", true), watchAction("?", true), watchAction("+", true)]).toEqual([{ type: "rate", by: 1 }, { type: "rate", by: -1 }, { type: "help" }, { type: "size", by: 1 }]);
  expect([watchAction("ArrowRight", false, true), watchAction("ArrowLeft", false, true), watchAction("k", false, true)]).toEqual([{ type: "chapter", by: 1 }, { type: "chapter", by: -1 }, null]);
  // Caps lock is on.
  expect(watchAction("K", false)).toEqual({ type: "toggle" });
  expect([watchAction("x", false), watchAction("a", true), watchAction("k", true), watchAction("Enter", false)]).toEqual([null, null, null, null]);
});

test("steps through the speeds", () => {
  expect([nextRate(1, 1), nextRate(1, -1), nextRate(2, 1), nextRate(0.25, -1), nextRate(1.05, 1), nextRate(1.05, -1)]).toEqual([1.25, 0.75, 2, 0.25, 1.3, 0.8]);
});

test("moves from chapter to chapter", () => {
  const chapters = [{ at: 0 }, { at: 60 }, { at: 120 }];
  expect([chapterAt(chapters, 0), chapterAt(chapters, 59.9), chapterAt(chapters, 60), chapterAt(chapters, 999), chapterAt([{ at: 10 }], 5), chapterAt([], 5)]).toEqual([0, 0, 1, 2, -1, -1]);
  expect([chapterFrom(chapters, 30, 1), chapterFrom(chapters, 130, 1)]).toEqual([60, undefined]);
  // Well into a chapter, back leads to its start. Just after the start, to the one before.
  expect([chapterFrom(chapters, 90, -1), chapterFrom(chapters, 61, -1), chapterFrom(chapters, 1, -1)]).toEqual([60, 0, 0]);
  expect([chapterFrom([], 30, 1), chapterFrom([], 30, -1), chapterFrom([{ at: 10 }], 5, -1)]).toEqual([undefined, undefined, 10]);
});

test("clamps seeks", () => {
  expect(seekTarget(3, 100, { by: -10 })).toBe(0);
  expect(seekTarget(95, 100, { by: 10 })).toBe(100);
  expect(seekTarget(50, 200, { percent: 30 })).toBe(60);
  expect(seekTarget(50, 0, { by: 10 })).toBe(60);
});
