"use client";

import { useSyncExternalStore } from "react";

import { change } from "@/components/use-my";
import type { My } from "@/lib/my";
import { IDLE, player, playerNow, playerTime, subscribe, type PlayerNow } from "@/lib/player-bus";
import type { Language, Track } from "@/lib/player-message";

/** One thing about what the video is doing. The player says something a few times a second, and this only speaks up when that one thing changed. */
export const usePlayer = <T,>(pick: (now: PlayerNow) => T): T => useSyncExternalStore(subscribe, () => pick(playerNow()), () => pick(IDLE));

const second = () => Math.floor(playerTime());
function everySecond(listener: () => void) {
  const timer = window.setInterval(listener, 250);
  const leave = subscribe(listener);
  return () => {
    window.clearInterval(timer);
    leave();
  };
}
/** Whole seconds into the video. */
export const useSecond = (): number => useSyncExternalStore(everySecond, second, () => 0);
/** The video is this far in, or further. */
export const usePast = (seconds: number): boolean => useSyncExternalStore(everySecond, () => playerTime() >= seconds, () => false);

const keepSound = (slowly = false) => change((my) => ({ ...my, sound: { volume: playerNow().volume, muted: playerNow().muted } }), slowly);
const keepCaptions = (captions: Partial<My["captions"]>) => change((my) => ({ ...my, captions: { ...my.captions, ...captions } }));

/** What someone chooses for the sound and the captions. It is kept: the next video and the next visit begin with it. */
export const choose = {
  volume(value: number) {
    player.volume(value);
    // A slider says this many times a second.
    keepSound(true);
  },
  mute() {
    player.mute();
    keepSound();
  },
  captions(on: boolean) {
    player.captions(on);
    keepCaptions({ on });
  },
  /** A translation is for this video only, as on YouTube. */
  track(track: Track, into?: Language) {
    player.track(track, into);
    keepCaptions({ on: true, lang: track.code });
  },
  size(size: number) {
    player.size(size);
    keepCaptions({ size });
  },
};
