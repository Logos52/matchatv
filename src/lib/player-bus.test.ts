import { expect, test } from "bun:test";

import { isStale, merged, timeAt, type PlayerNow } from "./player-bus";

const idle: PlayerNow = { time: 0, playing: false, on: false, rate: 1, duration: 0, at: 0, live: false };

test("time runs on between reports while the video plays, at its speed", () => {
  const playing = merged(idle, { currentTime: 10, playerState: 1 }, 1000);
  expect(playing).toEqual({ time: 10, playing: true, on: true, rate: 1, duration: 0, at: 1000, live: true });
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

test("a report from before the page moved the video is told apart by its time", () => {
  const moved = { to: 3, until: 1500 };
  // Still on its way when the video was sent to 0:03: it says 0:42.
  expect(isStale({ currentTime: 42 }, moved, 1100)).toBe(true);
  // The video answering from its new place, a report with no time, and a late report after things settled.
  expect([isStale({ currentTime: 3.2 }, moved, 1100), isStale({ playerState: 1 }, moved, 1100), isStale({ currentTime: 42 }, moved, 1600), isStale({ currentTime: 42 }, null, 1100)]).toEqual([false, false, false, false]);
});
