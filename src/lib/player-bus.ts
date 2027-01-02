// One player per page. It reports what the video is doing here and takes commands from here, so every other
// part of the page (the controls, the notes, the keys) can follow the video and move it.

import type { Captions, Language, PlayerInfo, Track } from "./player-message";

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
  /** 0 to 100. */
  volume: number;
  muted: boolean;
  /** How much of the video has arrived, 0 to 1. */
  loaded: number;
  quality: string;
  /** Live right now: there is no length to move in. */
  stream: boolean;
  /** This video has run since it was put in, and it came to its end. */
  begun: boolean;
  ended: boolean;
  /** What captions the video has. Null: none. Undefined: not known yet. */
  captions?: Captions | null;
  /** Captions are on the picture. */
  shown: boolean;
  /** What they are translated into. */
  into?: Language | null;
};

export const IDLE: PlayerNow = { time: 0, playing: false, on: false, rate: 1, duration: 0, at: 0, live: false, volume: 100, muted: false, loaded: 0, quality: "", stream: false, begun: false, ended: false, shown: false };
/** The player reports its time a few times a second. Past this many seconds of silence it has stalled. */
const SILENCE = 1.5;

type Command = (func: string, args: unknown[], expect: PlayerInfo) => void;
/** Where the page last moved the video to, and the clock time until which older reports may still arrive. */
type Move = { to: number; until: number };
/** How long, in milliseconds, a report from before a move can take to arrive. */
const SETTLE = 500;
/** A report this many seconds from where the video was moved to comes from before the move. */
const NEAR = 1;
/** The same for the sound and the speed: how long after the page changed them a report can still tell the old value. */
const ECHO = 300;

let now = IDLE;
let move: Move | null = null;
let changed = -Infinity;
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
    next.begun = was.begun || next.playing;
    // Someone who plays it again sees it once it runs again.
    next.ended = update.playerState === 0 || (was.ended && !next.playing);
  }
  if (update.playbackRate !== undefined) next.rate = update.playbackRate;
  for (const key of ["duration", "volume", "muted", "loaded", "quality", "stream", "captions", "shown", "into"] as const) if (update[key] !== undefined) Object.assign(next, { [key]: update[key] });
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
  if (own && (update.volume ?? update.muted ?? update.playbackRate) !== undefined) changed = at;
  let heard = update;
  if (!own && isStale(update, move, at)) heard = { ...heard, currentTime: undefined };
  if (!own && at - changed < ECHO) heard = { ...heard, volume: undefined, muted: undefined, playbackRate: undefined };
  now = merged(now, heard, at);
  listeners.forEach((listener) => listener());
}

/** Another video goes into the player. What was known about the last one is forgotten. */
export function renew(time: number): void {
  const { rate, volume, muted, shown } = now;
  now = { ...IDLE, live: true, rate, volume, muted, shown };
  report({ currentTime: time, playerState: 3 }, true);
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
  /** `settled` is false while someone still drags: YouTube then shows what it has, and loads nothing new. */
  seek(to: number, settled = true) {
    const time = Math.max(0, to);
    command?.("seekTo", [time, settled], { currentTime: time });
  },
  play() {
    command?.("playVideo", [], { playerState: 1 });
  },
  pause() {
    command?.("pauseVideo", [], { playerState: 2 });
  },
  toggle() {
    if (now.on) player.pause();
    else player.play();
  },
  rate(value: number) {
    command?.("setPlaybackRate", [value], { playbackRate: value });
  },
  volume(value: number) {
    const volume = Math.min(100, Math.max(0, Math.round(value)));
    command?.("setVolume", [volume], { volume });
    if (now.muted !== (volume === 0)) player.mute(volume === 0);
  },
  mute(off = !now.muted) {
    command?.(off ? "mute" : "unMute", [], { muted: off });
    // Sound that was turned all the way down and is switched on again should be heard.
    if (!off && !now.volume) player.volume(50);
  },
  captions(on = !now.shown) {
    command?.(on ? "loadModule" : "unloadModule", ["captions"], { shown: on });
  },
  /** Captions in this language, or translated from it. */
  track(track: Track, into?: Language | null) {
    report({ into: into ?? null }, true);
    if (!now.shown) player.captions(true);
    command?.("setOption", ["captions", "track", { languageCode: track.code, ...(track.auto ? { kind: "asr" } : {}), ...(into ? { translationLanguage: { languageCode: into.code, languageName: into.name } } : {}) }], {});
  },
  /** How large the captions are: -1 to 3, and 0 is normal. */
  size(value: number) {
    command?.("setOption", ["captions", "fontSize", value], {});
  },
};
