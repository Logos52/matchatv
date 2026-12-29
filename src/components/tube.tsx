"use client";

import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref, type RefObject } from "react";

import { change } from "@/components/use-my";
import { played } from "@/lib/my";
import { connect, isOn, playerNow, report } from "@/lib/player-bus";
import { isPlayerEnded, parsePlayerInfo, PLAYER_ORIGIN, playerCommand, playerEvent, seekTarget, type PlayerInfo, type WatchAction } from "@/lib/player-message";

/** What to play. `key` changes when the player has to be made anew. */
export type Reel = { key: number; vid: string; from: number; auto: boolean; until?: number };

export type TubeHandle = {
  /** Puts another video in the player that is already there. False when it is not ready to take one. */
  load: (vid: string, from: number, until?: number) => boolean;
  /** Stop at this second, or play to the end. */
  stopAt: (until: number | undefined) => void;
  run: (action: Exclude<WatchAction, { type: "next" | "previous" }>) => void;
};

/** The id in a message about which video is loaded. YouTube sends it when the video changes. */
function videoIn(data: unknown): string | null {
  try {
    const info = (JSON.parse(data as string) as { info?: { videoData?: { video_id?: unknown } } }).info;
    return typeof info?.videoData?.video_id === "string" ? info.videoData.video_id : null;
  } catch {
    return null;
  }
}

const SAVE_EVERY = 5;
/** The player tells its time a few times a second. This many seconds past the end of a part is a jump. */
const PAST = 3;
/** Time reports of the last video can still arrive after a new one was asked for. After this many ms they are believed again. */
const PATIENCE = 4000;

/**
 * YouTube's own player. It is one element for the life of the page: the styles put it over its place on the
 * watch page, or small at the side, and it is never taken out and put back, because that would restart it.
 * `flipRef` holds where the picture was a moment ago, so the player can grow out of it.
 */
export function Tube({ reel, vid, title, poster, flipRef, small, onEnd, children, ref }: { reel: Reel; vid: string; title: string; poster: string; flipRef: RefObject<DOMRect | null>; small: boolean; onEnd: () => void; children: React.ReactNode; ref: Ref<TubeHandle> }) {
  const box = useRef<HTMLElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const info = useRef<PlayerInfo>({});
  const heard = useRef(false);
  const ready = useRef(false);
  /** The video on screen, as far as is known, and until when an answer about a new one is awaited. */
  const loaded = useRef<{ vid: string; waiting: number }>({ vid: reel.vid, waiting: 0 });
  /** Paused from this page. A paused video can still say it is loading, and that must not count as running. */
  const held = useRef(false);
  /** Where the part being watched ends. Gone once it was reached, so pressing play goes on from there. */
  const part = useRef(reel.until);
  const saved = useRef(-SAVE_EVERY);
  const ended = useRef(false);
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  }, [onEnd]);

  const [src] = useState(() => {
    const query = new URLSearchParams({ rel: "0", enablejsapi: "1", playsinline: "1", cc_load_policy: "1", origin: window.location.origin });
    if (reel.auto) query.set("autoplay", "1");
    if (reel.from > 0) query.set("start", String(Math.floor(reel.from)));
    return `${PLAYER_ORIGIN}/embed/${reel.vid}?${query}`;
  });

  useImperativeHandle(ref, () => {
    const send = (func: string, args: unknown[] = []) => frame.current?.contentWindow?.postMessage(playerCommand(func, args), PLAYER_ORIGIN);
    const note = (update: PlayerInfo) => {
      info.current = { ...info.current, ...update };
      report(update, true);
    };
    return {
      stopAt(until) {
        part.current = until;
      },
      load(next, from, until) {
        if (!ready.current) return false;
        part.current = until;
        if (next === loaded.current.vid) {
          send("playVideo");
          return true;
        }
        loaded.current = { vid: next, waiting: performance.now() + PATIENCE };
        held.current = false;
        saved.current = -SAVE_EVERY;
        ended.current = false;
        info.current = {};
        report({ currentTime: from, duration: 0, playerState: 3 }, true);
        send("loadVideoById", [{ videoId: next, startSeconds: Math.floor(from) }]);
        return true;
      },
      run(action) {
        const state = info.current;
        if (action.type === "toggle") {
          const on = isOn(state.playerState);
          held.current = on;
          send(on ? "pauseVideo" : "playVideo");
          note({ playerState: on ? 2 : 1 });
        } else if (action.type === "mute") {
          send(state.muted ? "unMute" : "mute");
          note({ muted: !state.muted });
        } else if (action.type === "fullscreen") {
          if (document.fullscreenElement) void document.exitFullscreen();
          else void screen.current?.requestFullscreen?.();
        } else {
          const target = seekTarget(playerNow().time, state.duration ?? 0, action);
          send("seekTo", [target, true]);
          note({ currentTime: target });
        }
      },
    };
  }, []);

  useEffect(() => {
    const send = (func: string, args: unknown[]) => frame.current?.contentWindow?.postMessage(playerCommand(func, args), PLAYER_ORIGIN);
    const greet = () => frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), PLAYER_ORIGIN);
    // The player answers a greeting once it can listen. When that is is not known, so it is greeted until it does.
    let tries = 0;
    const timer = window.setInterval(() => {
      if (heard.current || ++tries > 80) window.clearInterval(timer);
      else greet();
    }, 250);
    const save = (force: boolean) => {
      const { currentTime = 0, duration = 0 } = info.current;
      if (duration <= 0 || (!force && Math.abs(currentTime - saved.current) < SAVE_EVERY)) return;
      saved.current = currentTime;
      change((my) => played(my, loaded.current.vid, currentTime, duration, Date.now()), !force);
    };
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow) return;
      const name = playerEvent(event.origin, event.data);
      if (!name) return;
      heard.current = true;
      if ((name === "onReady" || name === "alreadyInitialized") && !ready.current) {
        ready.current = true;
        send("addEventListener", ["onStateChange"]);
      }
      const about = videoIn(event.data);
      if (loaded.current.waiting) {
        if (about === loaded.current.vid || performance.now() > loaded.current.waiting) loaded.current.waiting = 0;
        else return;
      } else if (about && about !== loaded.current.vid) return;
      const update = parsePlayerInfo(event.origin, event.data);
      if (update) {
        if (update.playerState === 1) held.current = false;
        if (update.playerState === 3 && held.current) update.playerState = 2;
        const before = info.current.playerState;
        info.current = { ...info.current, ...update };
        report(update);
        save(update.playerState !== undefined && update.playerState !== before && update.playerState !== 1);
      }
      // A part of a video ends like a video does. Someone who jumped past its end wants to be there.
      const time = update?.currentTime;
      if (part.current !== undefined && time !== undefined && time >= part.current && info.current.playerState === 1) {
        const reached = time < part.current + PAST;
        part.current = undefined;
        if (reached) {
          held.current = true;
          send("pauseVideo", []);
          info.current = { ...info.current, playerState: 2 };
          report({ playerState: 2 }, true);
          save(true);
          end.current();
        }
      }
      // The end is told twice, by two kinds of message. Playing again makes room for a new one.
      if (info.current.playerState === 1) ended.current = false;
      if (isPlayerEnded(event.origin, event.data) && !ended.current) {
        ended.current = true;
        end.current();
      }
    };
    window.addEventListener("message", onMessage);
    const leave = connect((func, args, expect) => {
      send(func, args);
      if (expect.playerState !== undefined) held.current = expect.playerState === 2;
      info.current = { ...info.current, ...expect };
      report(expect, true);
    });
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("message", onMessage);
      save(true);
      leave();
    };
  }, []);

  // Grow out of the picture that was pressed, or slide between large and small.
  useLayoutEffect(() => {
    const was = flipRef.current;
    flipRef.current = null;
    const node = box.current;
    const now = screen.current?.getBoundingClientRect();
    if (!was || !node || !now?.width || !was.width || window.matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    node.animate([{ transform: `translate(${was.left - now.left}px,${was.top - now.top}px) scale(${was.width / now.width},${was.height / now.height})` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.32,.72,0,1)" });
  }, [flipRef, small, vid]);

  return (
    <section className="tube" ref={box} aria-label="Video player">
      <div className="screen" ref={screen}>
        {/* The picture shows until the player has loaded over it. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={poster} alt="" />
        <iframe ref={frame} src={src} title={title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
      </div>
      {children}
    </section>
  );
}
