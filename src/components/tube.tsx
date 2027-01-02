"use client";

import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref, type RefObject } from "react";

import { vars } from "@/components/parts";
import { change, myNow } from "@/components/use-my";
import { played } from "@/lib/my";
import { connect, player, playerNow, renew, report } from "@/lib/player-bus";
import { adIn, isPlayerEnded, parsePlayerInfo, PLAYER_ORIGIN, playerCommand, playerEvent, trackFor, type PlayerInfo } from "@/lib/player-message";

/** What to play. `key` changes when the player has to be made anew. `theirs`: with YouTube's own controls. */
export type Reel = { key: number; vid: string; from: number; auto: boolean; until?: number; theirs?: boolean };

export type TubeHandle = {
  /** Puts another video in the player that is already there. False when it is not ready to take one. */
  load: (vid: string, from: number, until?: number) => boolean;
  /** Stop at this second, or play to the end. */
  stopAt: (until: number | undefined) => void;
  /** Full screen, and back. */
  full: () => void;
};

/** With a mouse the page's own controls lie in the picture. A finger gets YouTube's, which are made for it. */
const MOUSE = "(hover: hover) and (pointer: fine)";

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
/** When the captions are put right again, in ms after a video begins to run. The later times are for captions that should be off. */
const AGAIN = [300, 1200, 3000];
/** A player that has loaded and says nothing for this many ms takes no commands. */
const DEAF = 8000;

/*
 * When a video starts or goes on, YouTube writes its title and a few buttons of its own into the picture for a moment.
 * On youtube.com they aren't there, so here they stay out of sight. For as long as they are there the frame is wider than
 * the picture, so they come to lie beside it. Only the sign in the middle is left, and that gets tiny: the frame is laid
 * out TALL pixels high and shown smaller, which changes nothing about the picture and the captions.
 */
/** Any more pixels than this, and YouTube sends 4K. */
const TALL = 2670;
/** YouTube takes them away this many ms after the video began to run. While it is paused before that, they stay. */
const WORDS = 4600;
/** Its notice of paid promotion stays longer: until this many ms after a video began. */
const NOTICE = 25_000;
/** Safari's engine lays a smaller frame out as it should and then paints only a corner of it (seen in 26.6). There it keeps its size. */
const plain = () => navigator.vendor.startsWith("Apple");
/** How much wider on each side, in the frame's own pixels: as much as the title takes up, or the buttons at the right. */
const beside = (title: string) => Math.max(480, [...title].reduce((width, letter) => width + (letter > "\u2e80" ? 24 : 14), 140));

/** A video that should run and doesn't move for this many ms: there is an ad, or YouTube has something to say. */
const STILL = 2500;
/** The same while it is loading, when it may only be slow. */
const LATE = 6000;
/** What YouTube tells only when asked. */
const ASKED = ["onStateChange", "onError", "onAutoplayBlocked", "onAdStart", "onAdEnd", "onAdStateChange"];

/** The speed someone chose. YouTube keeps it until the page is closed, and so does this. */
let speed = 1;

type Props = {
  reel: Reel;
  vid: string;
  title: string;
  poster: string;
  /** Someone paid to be in this video. */
  paid: boolean;
  /** Where the picture was a moment ago, so the player can grow out of it. */
  flipRef: RefObject<DOMRect | null>;
  small: boolean;
  onEnd: () => void;
  /** YouTube's player doesn't listen. */
  onDeaf: () => void;
  /** The page's own controls. They are away while the picture has to be YouTube's alone. */
  controls: React.ReactNode;
  children: React.ReactNode;
  ref: Ref<TubeHandle>;
};

/**
 * YouTube's own player. It is one element for the life of the page: the styles put it over its place on the
 * watch page, or small at the side, and it is never taken out and put back, because that would restart it.
 */
export function Tube({ reel, vid, title, poster, paid, flipRef, small, onEnd, onDeaf, controls, children, ref }: Props) {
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
  /** The video that has begun to run. */
  const running = useRef("");
  /** It should be running. */
  const wanted = useRef(reel.auto);
  /** YouTube's own word for what it is doing, and when the video moved last. */
  const state = useRef<number | undefined>(undefined);
  const moved = useRef(0);
  const ad = useRef(false);
  const failed = useRef(false);
  const leaving = useRef(0);
  /** When this video began to run. */
  const began = useRef(0);
  const calls = useRef({ end: onEnd, deaf: onDeaf, paid });
  useEffect(() => {
    calls.current = { end: onEnd, deaf: onDeaf, paid };
  }, [onEnd, onDeaf, paid]);

  /** The picture is YouTube's, and the controls are the page's. */
  const [own] = useState(() => !reel.theirs && window.matchMedia(MOUSE).matches);
  /** An ad is on, or a message from YouTube. Nothing may be in its way then. */
  const [aside, setAside] = useState(false);
  const [src] = useState(() => {
    const query = new URLSearchParams({ rel: "0", enablejsapi: "1", playsinline: "1", controls: own ? "0" : "1", origin: window.location.origin });
    // What a channel lays over its video can't be pressed through the page's controls.
    if (own) query.set("iv_load_policy", "3");
    if (myNow().captions.on) query.set("cc_load_policy", "1");
    if (reel.auto) query.set("autoplay", "1");
    if (reel.from > 0) query.set("start", String(Math.floor(reel.from)));
    return `${PLAYER_ORIGIN}/embed/${reel.vid}?${query}`;
  });

  /** YouTube's words are about to come into the picture. */
  const wordsCome = useCallback(() => {
    window.clearTimeout(leaving.current);
    screen.current?.setAttribute("data-words", "");
  }, []);
  const wordsGo = useCallback(() => {
    const go = () => {
      const notice = calls.current.paid ? began.current + NOTICE - performance.now() : 0;
      if (notice > 0) leaving.current = window.setTimeout(go, notice);
      else screen.current?.removeAttribute("data-words");
    };
    window.clearTimeout(leaving.current);
    leaving.current = window.setTimeout(go, WORDS);
  }, []);

  useLayoutEffect(() => {
    const node = screen.current;
    if (!own || !node) return;
    const fit = (height: number) => node.style.setProperty("--z", (height / TALL).toFixed(5));
    fit(node.offsetHeight);
    wordsCome();
    const watch = new ResizeObserver(([{ contentRect }]) => fit(contentRect.height));
    watch.observe(node);
    return () => watch.disconnect();
  }, [own, wordsCome]);

  useImperativeHandle(ref, () => {
    return {
      stopAt(until) {
        part.current = until;
      },
      load(next, from, until) {
        if (!ready.current) return false;
        part.current = until;
        if (next === loaded.current.vid) {
          player.play();
          return true;
        }
        loaded.current = { vid: next, waiting: performance.now() + PATIENCE };
        held.current = false;
        saved.current = -SAVE_EVERY;
        ended.current = false;
        running.current = "";
        info.current = {};
        wanted.current = true;
        moved.current = performance.now();
        ad.current = failed.current = false;
        setAside(false);
        wordsCome();
        renew(from);
        frame.current?.contentWindow?.postMessage(playerCommand("loadVideoById", [{ videoId: next, startSeconds: Math.floor(from) }]), PLAYER_ORIGIN);
        return true;
      },
      full() {
        if (document.fullscreenElement) void document.exitFullscreen();
        else box.current?.requestFullscreen?.().catch(() => undefined);
      },
    };
  }, [wordsCome]);

  useEffect(() => {
    const send = (func: string, args: unknown[]) => frame.current?.contentWindow?.postMessage(playerCommand(func, args), PLAYER_ORIGIN);
    const greet = () => frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), PLAYER_ORIGIN);
    // The player answers a greeting once it can listen. When that is is not known, so it is greeted until it does.
    let tries = 0;
    const greeting = window.setInterval(() => {
      if (heard.current || ++tries > 80) window.clearInterval(greeting);
      else greet();
    }, 250);
    /** Gives the picture to YouTube while that is needed, and takes it back after. */
    const look = () => {
      if (!playerNow().on) moved.current = performance.now();
      const still = performance.now() - moved.current > (state.current === 1 ? STILL : LATE);
      const next = ad.current || failed.current || still;
      setAside(next);
      // Someone who pressed something there left the keyboard with YouTube.
      if (own && !next && document.activeElement === frame.current) box.current?.focus({ preventScroll: true });
    };
    const looking = window.setInterval(look, 500);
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
        for (const one of ASKED) send("addEventListener", [one]);
        // YouTube forgets these from one visit to the next.
        const { sound } = myNow();
        if (sound.volume !== playerNow().volume) player.volume(sound.volume);
        if (sound.muted) player.mute(true);
        if (speed !== 1) player.rate(speed);
      }
      const sponsored = adIn(event.origin, event.data);
      if (sponsored !== null) {
        ad.current = sponsored;
        moved.current = performance.now();
        return look();
      }
      if (name === "onError") {
        failed.current = true;
        return look();
      }
      // The browser wants a press first.
      if (name === "onAutoplayBlocked") {
        wanted.current = false;
        return report({ playerState: 2 }, true);
      }
      const about = videoIn(event.data);
      if (loaded.current.waiting) {
        if (about === loaded.current.vid || performance.now() > loaded.current.waiting) loaded.current.waiting = 0;
        else return;
      } else if (about && about !== loaded.current.vid) return;
      const update = parsePlayerInfo(event.origin, event.data);
      // Another browser that doesn't make the frame smaller. YouTube's words keep their size there.
      if (own && update?.height !== undefined && update.height < TALL * 0.8) screen.current?.setAttribute("data-plain", "");
      if (update?.captions) {
        // YouTube puts them on with every video.
        const first = !playerNow().captions;
        report(update);
        if (first) {
          report({ shown: true }, true);
          caption();
        }
      } else if (update) {
        const told = update.playerState;
        if (told === 1 && running.current !== loaded.current.vid) began.current = performance.now();
        if (told === 1 && state.current !== 1) wordsGo();
        else if (told !== undefined && told !== 1) window.clearTimeout(leaving.current);
        // Stopped, and not from here: by a key for music, or by the browser. When it goes on, YouTube writes again.
        if (told === 2 && !held.current) wordsCome();
        if (told !== undefined) state.current = told;
        if (told === 1 && running.current !== loaded.current.vid) {
          running.current = loaded.current.vid;
          // Captions are announced before the video runs. Once it does and nothing was said, it has none.
          if (playerNow().captions === undefined) report({ captions: null, shown: false }, true);
          // And it puts them on once more when the video runs, without a word.
          const { vid: now } = loaded.current;
          for (const ms of AGAIN) window.setTimeout(() => frame.current && loaded.current.vid === now && (ms === AGAIN[0] || !myNow().captions.on) && caption(), ms);
        }
        if (told === 1) held.current = false;
        if (told === 0 || told === 2) wanted.current = false;
        if (told === 1) wanted.current = true;
        // Not begun, and not stopped either: it is on its way, or an ad comes first.
        if ((told === -1 || told === 5) && wanted.current) update.playerState = 3;
        if (told === 3 && held.current) update.playerState = 2;
        if (update.currentTime !== undefined && Math.abs(update.currentTime - (info.current.currentTime ?? 0)) > 0.01) moved.current = performance.now();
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
          player.pause();
          save(true);
          calls.current.end();
        }
      }
      // The end is told twice, by two kinds of message. Playing again makes room for a new one.
      if (info.current.playerState === 1) ended.current = false;
      if (isPlayerEnded(event.origin, event.data) && !ended.current) {
        ended.current = true;
        calls.current.end();
      }
    };
    /** Puts the captions as this person left them. */
    const caption = () => {
      const { captions, into } = playerNow();
      const { on, lang, size } = myNow().captions;
      if (!captions) return;
      if (!on) return player.captions(false);
      const track = trackFor(captions.tracks, lang);
      if (track && (into || track.code !== captions.first)) player.track(track, into);
      if (size) player.size(size);
    };
    window.addEventListener("message", onMessage);
    const leave = connect((func, args, expect) => {
      const over = state.current === 0;
      if (func === "playVideo" || (func === "seekTo" && over)) {
        wanted.current = true;
        moved.current = performance.now();
        if (state.current !== 1) wordsCome();
      }
      send(func, args);
      if (expect.playerState !== undefined) held.current = expect.playerState === 2;
      if (held.current) wanted.current = false;
      if (expect.playbackRate) speed = expect.playbackRate;
      // Switched on again, they come in the language YouTube likes best.
      if (func === "loadModule") window.setTimeout(() => frame.current && caption(), AGAIN[0]);
      info.current = { ...info.current, ...expect };
      report(expect, true);
    });
    moved.current = performance.now();
    if (reel.auto) renew(reel.from);
    return () => {
      window.clearInterval(greeting);
      window.clearInterval(looking);
      window.clearTimeout(leaving.current);
      window.removeEventListener("message", onMessage);
      save(true);
      leave();
    };
    // `reel` stays the same for as long as this player is here: another one comes with another key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [own, wordsCome, wordsGo]);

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
    <section className="tube" ref={box} tabIndex={-1} aria-label="Video player">
      <div className="screen" ref={screen} data-own={own ? "" : undefined} data-plain={own && plain() ? "" : undefined} data-aside={aside ? "" : undefined} style={own ? vars({ "--x": `${beside(title)}px` }) : undefined}>
        {/* The picture shows until the player has loaded over it. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={poster} alt="" />
        <iframe
          ref={frame}
          src={src}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          // Under the page's controls there is nothing in it for the keyboard.
          tabIndex={own && !aside ? -1 : undefined}
          // Should YouTube ever stop listening, the page's controls are of no use. Then it gets its own back.
          onLoad={() => own && window.setTimeout(() => frame.current && !heard.current && calls.current.deaf(), DEAF)}
        />
        {own && !aside ? controls : null}
      </div>
      {children}
    </section>
  );
}
