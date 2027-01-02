import { expect, test } from "bun:test";

import { connect, IDLE as idle, isStale, merged, player, playerNow, renew, report, timeAt } from "./player-bus";

test("time runs on between reports while the video plays, at its speed", () => {
  const playing = merged(idle, { currentTime: 10, playerState: 1 }, 1000);
  expect(playing).toEqual({ ...idle, time: 10, playing: true, on: true, begun: true, at: 1000, live: true });
  expect(timeAt(playing, 1500)).toBe(10.5);
  const slow = merged(playing, { playbackRate: 0.5 }, 2000);
  // The second played at normal speed is kept, and the time after it runs at half speed.
  expect([slow.time, slow.rate, timeAt(slow, 3000)]).toEqual([11, 0.5, 11.5]);
});

test("a paused or silent player does not run on", () => {
  const playing = merged(idle, { currentTime: 10, playerState: 1 }, 1000);
  const paused = merged(playing, { playerState: 2 }, 1400);
  expect([paused.time, timeAt(paused, 9000)]).toEqual([10.4, 10.4]);
  // No word from the player for a long time: it has stalled, so the time stops a little past the last report.
  expect(timeAt(playing, 60_000)).toBe(11.5);
  // Waiting for data: the time stands still, but the video is still meant to run.
  const waiting = merged(playing, { playerState: 3 }, 1400);
  expect([waiting.playing, waiting.on, timeAt(waiting, 9000)]).toEqual([false, true, 10.4]);
  // A report that says nothing about time or state leaves the clock alone.
  const longer = merged(playing, { duration: 300 }, 1700);
  expect([longer.time, longer.at, longer.duration]).toEqual([10, 1000, 300]);
});

test("a video has begun once it ran, and has ended until it runs again", () => {
  const states = [3, 1, 2, 0, 3, 1];
  const seen: [boolean, boolean][] = [];
  let now = idle;
  for (const playerState of states) {
    now = merged(now, { playerState }, 1000);
    seen.push([now.begun, now.ended]);
  }
  // Loading, playing, paused, at the end, loading again, playing again.
  expect(seen).toEqual([[false, false], [true, false], [true, false], [true, true], [true, true], [true, false]]);
});

test("a report from before the page moved the video is told apart by its time", () => {
  const moved = { to: 3, until: 1500 };
  // Still on its way when the video was sent to 0:03: it says 0:42.
  expect(isStale({ currentTime: 42 }, moved, 1100)).toBe(true);
  // The video answering from its new place, a report with no time, and a late report after things settled.
  expect([isStale({ currentTime: 3.2 }, moved, 1100), isStale({ playerState: 1 }, moved, 1100), isStale({ currentTime: 42 }, moved, 1600), isStale({ currentTime: 42 }, null, 1100)]).toEqual([false, false, false, false]);
});

test("sound, captions and how much has arrived are kept from one report to the next", () => {
  const captions = { tracks: [{ code: "en", name: "English" }], first: "en", into: [] };
  const first = merged(idle, { volume: 40, muted: true, loaded: 0.2, quality: "hd720", captions }, 1000);
  const then = merged(first, { muted: false, captions: null }, 2000);
  expect([then.volume, then.muted, then.loaded, then.quality, then.captions]).toEqual([40, false, 0.2, "hd720", null]);
});

test("commands are believed at once, and a late report does not undo them", () => {
  const sent: unknown[] = [];
  const leave = connect((func, args, expected) => {
    sent.push([func, ...args]);
    report(expected, true);
  });
  player.volume(130);
  player.volume(30);
  report({ volume: 100, muted: false });
  expect([playerNow().volume, sent]).toEqual([30, [["setVolume", 100], ["setVolume", 30]]]);
  // All the way down is off, and a little up is on again.
  player.volume(0);
  expect(playerNow().muted).toBe(true);
  player.mute();
  expect([playerNow().muted, playerNow().volume]).toEqual([false, 50]);
  player.toggle();
  expect(playerNow().on).toBe(true);
  player.toggle();
  expect(playerNow().on).toBe(false);
  player.captions();
  expect([playerNow().shown, sent.at(-1)]).toEqual([true, ["loadModule", "captions"]]);
  player.track({ code: "en", name: "English", auto: true }, { code: "zh-Hant", name: "Chinese (Traditional)" });
  expect(sent.at(-1)).toEqual(["setOption", "captions", "track", { languageCode: "en", kind: "asr", translationLanguage: { languageCode: "zh-Hant", languageName: "Chinese (Traditional)" } }]);
  expect(playerNow().into?.code).toBe("zh-Hant");
  // The next video: how loud and how fast stays, what the last one had does not.
  player.rate(1.5);
  report({ captions: null, duration: 300 });
  renew(12);
  expect([playerNow().volume, playerNow().rate, playerNow().duration, playerNow().captions, playerNow().into, playerNow().time, playerNow().on]).toEqual([50, 1.5, 0, undefined, undefined, 12, true]);
  leave();
  expect(playerNow()).toBe(idle);
});
