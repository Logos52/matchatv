// One player per page. The Player reports what the video is doing here and takes commands from here,
// so another part of the watch page (the Chinese view) can follow the video and move it.

import type { PlayerInfo } from "./player-message";

export type PlayerNow = {
  /** Seconds into the video when the player last said. */
  time: number;
  playing: boolean;
  /** Meant to run: playing, or waiting for the next part to arrive. */
  on: boolean;
  /** Playback speed: 1 is normal. */
  rate: number;
  duration: number;
  /** The clock (performance.now) when `time` was heard, so the time since can be added on. */
  at: number;
  /** False until a player is on the page and has spoken. */
  live: boolean;
};

const IDLE: PlayerNow = { time: 0, playing: false, on: false, rate: 1, duration: 0, at: 0, live: false };
/** The player reports its time a few times a second. Past this many seconds of silence it has stalled. */
const SILENCE = 1.5;

type Command = (func: string, args: unknown[], expect: PlayerInfo) => void;
/** Where the page last moved the video to, and the clock time until which older reports may still arrive. */
type Move = { to: number; until: number };
/** How long, in milliseconds, a report from before a move can take to arrive. */
const SETTLE = 500;
/** A report this many seconds from where the video was moved to comes from before the move. */
const NEAR = 1;

let now = IDLE;
let move: Move | null = null;
let command: Command | null = null;
const listeners = new Set<() => void>();

const clock = () => (typeof performance === "undefined" ? 0 : performance.now());

/** YouTube's states for playing (1) and buffering (3). */
export const isOn = (state: number | undefined) => state === 1 || state === 3;

/** The next state after the player reports `update`. Pure, so it can be tested. */
export function merged(was: PlayerNow, update: PlayerInfo, at: number): PlayerNow {
  const next = { ...was, live: true };
  // Carry the running time forward before the speed or the state changes under it.
  const moved = update.currentTime ?? timeAt(was, at);
  if (update.currentTime !== undefined || update.playerState !== undefined || update.playbackRate !== undefined) {
    next.time = moved;
    next.at = at;
  }
  if (update.playerState !== undefined) {
    next.playing = update.playerState === 1;
    next.on = isOn(update.playerState);
  }
  if (update.playbackRate !== undefined) next.rate = update.playbackRate;
  if (update.duration !== undefined) next.duration = update.duration;
  return next;
}

/** Where the video is at clock `at`: the last time heard, plus the time played since. */
export function timeAt(sample: PlayerNow, at: number): number {
  if (!sample.playing) return sample.time;
  const since = Math.min(Math.max((at - sample.at) / 1000, 0), SILENCE);
  return sample.time + since * sample.rate;
}

/** True when a report carries a time from before the page moved the video. Its time is then left out. */
export function isStale(update: PlayerInfo, moved: Move | null, at: number): boolean {
  return moved !== null && at < moved.until && update.currentTime !== undefined && Math.abs(update.currentTime - moved.to) > NEAR;
}

/**
 * Called by the Player with everything the video reports. `own` marks what one of the page's own
 * commands is about to do: it is believed at once, so the page does not wait for the video to answer.
 */
export function report(update: PlayerInfo, own = false): void {
  const at = clock();
  if (own && update.currentTime !== undefined) move = { to: update.currentTime, until: at + SETTLE };
  now = merged(now, !own && isStale(update, move, at) ? { ...update, currentTime: undefined } : update, at);
  listeners.forEach((listener) => listener());
}

/** Called by the Player when it mounts. Returns the call that undoes it. */
export function connect(run: Command): () => void {
  command = run;
  return () => {
    if (command !== run) return;
    command = null;
    now = IDLE;
    move = null;
    listeners.forEach((listener) => listener());
  };
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const playerNow = (): PlayerNow => now;
export const playerTime = (): number => timeAt(now, clock());

/** Commands for the player on the page. Each does nothing when there is none. */
export const player = {
  seek(to: number) {
    command?.("seekTo", [Math.max(0, to), true], { currentTime: Math.max(0, to) });
  },
  play() {
    command?.("playVideo", [], { playerState: 1 });
  },
  pause() {
    command?.("pauseVideo", [], { playerState: 2 });
  },
  rate(value: number) {
    command?.("setPlaybackRate", [value], { playbackRate: value });
  },
};
