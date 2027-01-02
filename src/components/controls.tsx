"use client";

// The controls in the picture, as on YouTube: the same buttons in the same places and sizes. They lie on a layer over
// YouTube's player, whose own controls are off, and the layer takes the mouse too. The owner asked for it this way.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { useApp } from "@/components/context";
import { Glyph, type GlyphName } from "@/components/glyphs";
import { thumb, vars } from "@/components/parts";
import { Panel, PictureMenu, type Sleep, type View } from "@/components/player-menu";
import { choose, usePast, usePlayer, useSecond } from "@/components/use-player";
import { clock } from "@/lib/my";
import { player, playerNow, playerTime, subscribe } from "@/lib/player-bus";
import { chapterAt, type WatchAction } from "@/lib/player-message";
import type { Moment, Video } from "@/lib/shelf-types";

/** What a key or a press on the picture did, shown in the middle for a moment. */
export type Sign = { id: number; glyph?: GlyphName; text?: string };
/** How many seconds someone moved with the keys. */
export type Hop = { id: number; by: number };

/** The controls go this many ms after the mouse moved last. */
const REST = 3000;
/** A press this long, in ms, plays at twice the speed until it ends. */
export const HOLD = 500;
/** While someone drags along the line, the picture follows this often, in ms. */
const FOLLOW = 120;
/** Waiting shorter than this, in ms, goes without a sign. */
const SOON = 500;
/** This many seconds in, the button for the video before goes back to the start of this one, as on YouTube. */
const IN = 3;
/** How long the notice of paid promotion is there, in ms. */
const NOTICE = 10_000;

/** True for a while after the mouse moved, and for as long as it is on the controls. */
function useAwake() {
  const [awake, setAwake] = useState(true);
  const timer = useRef(0);
  const kept = useRef(false);
  const wake = useCallback(() => {
    setAwake(true);
    window.clearTimeout(timer.current);
    if (!kept.current) timer.current = window.setTimeout(() => setAwake(false), REST);
  }, []);
  const keep = useCallback(
    (on: boolean) => {
      kept.current = on;
      wake();
    },
    [wake],
  );
  const rest = useCallback(() => {
    kept.current = false;
    window.clearTimeout(timer.current);
    setAwake(false);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return { awake, wake, keep, rest };
}

/** The line that shows where the video is, in one piece for every chapter. Press or drag it to go somewhere else. */
function Line({ marks, live, hop, onDrag }: { marks: Moment[]; live: boolean; hop: Hop | null; onDrag: (on: boolean) => void }) {
  const duration = usePlayer((now) => now.duration);
  const loaded = usePlayer((now) => now.loaded);
  const box = useRef<HTMLDivElement>(null);
  const range = useRef<HTMLInputElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  /** Where someone is dragging to, in seconds. */
  const drag = useRef<{ to: number | null; told: number }>({ to: null, told: 0 });
  /** Where they point, from 0 to 1. */
  const [point, setPoint] = useState<number | null>(null);

  const draw = useCallback(() => {
    const time = drag.current.to ?? playerTime();
    const whole = playerNow().duration;
    box.current?.style.setProperty("--at", whole ? Math.min(1, time / whole).toFixed(5) : "0");
    if (range.current && drag.current.to === null) range.current.value = String(time);
  }, []);
  // It moves with every frame while it can be seen and the video runs.
  useEffect(() => {
    if (!live) return;
    let frame = 0;
    const turn = () => {
      draw();
      frame = playerNow().playing ? requestAnimationFrame(turn) : 0;
    };
    const wake = () => void (frame ||= requestAnimationFrame(turn));
    draw();
    wake();
    const leave = subscribe(wake);
    return () => {
      cancelAnimationFrame(frame);
      leave();
    };
  }, [draw, live]);
  // Over the mouse, but never past the ends of the line.
  useLayoutEffect(() => {
    if (point === null || !tip.current || !box.current) return;
    const half = tip.current.offsetWidth / 2;
    const wide = box.current.offsetWidth;
    tip.current.style.left = `${Math.max(0, Math.min(point * wide, wide - half) - half)}px`;
  });

  const whole = duration || 1;
  const pieces = (marks[0]?.at === 0 ? marks : [{ at: 0, label: "" }, ...marks]).filter(({ at }) => at < whole);
  const here = point === null ? -1 : chapterAt(pieces, point * whole);
  const done = () => {
    const { to } = drag.current;
    drag.current = { to: null, told: 0 };
    onDrag(false);
    if (to !== null) player.seek(to);
  };
  return (
    <div
      className="line"
      ref={box}
      style={vars({ "--got": loaded, "--aim": point ?? 0 })}
      onPointerMove={(event) => {
        const { left, width } = event.currentTarget.getBoundingClientRect();
        if (duration) setPoint(Math.min(1, Math.max(0, (event.clientX - left) / width)));
      }}
      onPointerLeave={() => setPoint(null)}
    >
      {pieces.map(({ at }, index) => (
        <i key={at} data-on={pieces.length > 1 && index === here ? "" : undefined} style={vars({ "--s": at / whole, "--l": ((pieces[index + 1]?.at ?? whole) - at) / whole })}>
          <b className="got" />
          <b className="aim" />
          <b className="done" />
        </i>
      ))}
      {hop ? (
        <em>
          {hop.by < 0 ? "-" : "+"}
          {Math.abs(hop.by)}
        </em>
      ) : (
        <u />
      )}
      <input
        ref={range}
        type="range"
        min={0}
        max={whole}
        step="any"
        defaultValue={0}
        aria-label="Seek slider"
        aria-valuetext={`${clock(playerTime())} of ${clock(duration)}`}
        onPointerDown={() => {
          drag.current.to = playerTime();
          onDrag(true);
        }}
        onChange={(event) => {
          const to = Number(event.target.value);
          if (drag.current.to === null) return player.seek(to);
          drag.current.to = to;
          draw();
          if (performance.now() - drag.current.told < FOLLOW) return;
          drag.current.told = performance.now();
          player.seek(to, false);
        }}
        onPointerUp={done}
        onPointerCancel={done}
      />
      {point !== null ? (
        <span className="tip" ref={tip}>
          <b>{clock(point * whole)}</b>
          {pieces[here]?.label ? <span className="cut">{pieces[here].label}</span> : null}
        </span>
      ) : null}
    </div>
  );
}

type ToolProps = { glyph: GlyphName; label: string; /** The key for it. */ hint?: string; /** The video it leads to. */ video?: Video } & React.ButtonHTMLAttributes<HTMLButtonElement>;

function Tool({ glyph, label, hint, video, className = "", ...rest }: ToolProps) {
  return (
    <button type="button" className={`tool ${className}`} aria-label={video ? `${label}: ${video.t}` : label} aria-keyshortcuts={hint} {...rest}>
      <Glyph name={glyph} />
      <span className={`hint${video ? " shows" : ""}`} aria-hidden>
        <span>
          {label}
          {hint ? <kbd>{hint}</kbd> : null}
        </span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {video ? <img src={thumb(video.v, "small")} alt="" loading="lazy" /> : null}
      </span>
    </button>
  );
}

function Time() {
  const time = useSecond();
  const duration = usePlayer((now) => now.duration);
  const stream = usePlayer((now) => now.stream);
  /** It tells how much is left. */
  const [left, setLeft] = useState(false);
  if (stream) return <span className="pill time on-air">Live</span>;
  return (
    <button type="button" className="pill time" data-long={duration >= 3600 ? "" : undefined} aria-label={left ? "Show the time passed" : "Show the time left"} onClick={() => setLeft(!left)}>
      <b>{left ? `-${clock(Math.max(0, duration - time))}` : clock(time)}</b>
      <span> / {clock(duration)}</span>
    </button>
  );
}

function Chapter({ marks, open, onPress }: { marks: Moment[]; open: boolean; onPress: (button: HTMLElement) => void }) {
  const name = usePlayer(() => marks[chapterAt(marks, playerTime())]?.label);
  return name ? (
    <button type="button" className="pill chapter" aria-label={`Chapter: ${name}`} aria-haspopup="menu" aria-expanded={open} onClick={(event) => onPress(event.currentTarget)}>
      <span className="cut">{name}</span>
      <Glyph name="right" />
    </button>
  ) : null;
}

/** The ring that turns while the video is on its way. */
function Waiting() {
  const waits = usePlayer((now) => now.on && !now.playing);
  const [long, setLong] = useState(false);
  useEffect(() => {
    if (!waits) return;
    const timer = window.setTimeout(() => setLong(true), SOON);
    return () => {
      window.clearTimeout(timer);
      setLong(false);
    };
  }, [waits]);
  return waits && long ? <span className="ring" role="status" aria-label="Loading" /> : null;
}

/** YouTube shows this when a video begins that someone paid to be in. Its own is out of sight here, so the page says it. */
function Paid() {
  const begun = usePlayer((now) => now.begun);
  const [over, setOver] = useState(false);
  useEffect(() => {
    if (!begun) return;
    const timer = window.setTimeout(() => setOver(true), NOTICE);
    return () => window.clearTimeout(timer);
  }, [begun]);
  return begun && !over ? (
    <a className="paid" href="https://support.google.com/youtube?p=ppp" target="_blank" rel="noreferrer">
      Includes paid promotion
    </a>
  ) : null;
}

export type ControlsProps = {
  act: (action: WatchAction, from?: "picture") => void;
  vid: string;
  title: string;
  /** Someone paid to be in this video. */
  paid: boolean;
  /** The chapters, or the moments where it has none. */
  marks: Moment[];
  next?: Video;
  before?: Video;
  /** At the side of another page. */
  small: boolean;
  full: boolean;
  /** Theater mode is on. */
  wide: boolean;
  sign: Sign | null;
  hop: Hop | null;
  /** It plays at twice the speed for as long as a press lasts. */
  fast: boolean;
  hold: (on: boolean) => void;
  loop: boolean;
  sleep: Sleep;
  set: { loop: (on: boolean) => void; sleep: (when: Sleep) => void; theirs: (on: boolean) => void };
  /** In full screen: what the page has to say. */
  children?: React.ReactNode;
};

export function Controls({ act, vid, title, paid, marks, next, before, small, full, wide, sign, hop, fast, hold, loop, sleep, set, children }: ControlsProps) {
  const { my } = useApp();
  const box = useRef<HTMLDivElement>(null);
  const on = usePlayer((now) => now.on);
  const begun = usePlayer((now) => now.begun);
  const ended = usePlayer((now) => now.ended);
  const stream = usePlayer((now) => now.stream);
  const level = usePlayer((now) => (now.muted ? 0 : now.volume));
  const muted = usePlayer((now) => now.muted);
  const captions = usePlayer((now) => now.captions);
  const shown = usePlayer((now) => now.shown);
  const past = usePast(IN);
  const { awake, wake, keep, rest } = useAwake();
  const [panel, setPanel] = useState<{ view: View; left?: number } | null>(null);
  /** Where the right mouse button was pressed. */
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  /** Where the mouse was last. A page that changes under it also counts as a move, and that isn't one. */
  const mouse = useRef("");
  /** The press on the picture that is going on. */
  const press = useRef({ timer: 0, fast: false, closing: false });
  /** The button that opened what is open. */
  const opener = useRef<HTMLElement | null>(null);
  /** The keyboard is not lost with a menu that closes: it goes back to its button, or to the player when the mouse was used. */
  const home = useCallback(() => {
    const button = box.current?.dataset.mouse === undefined ? opener.current : null;
    (button ?? box.current?.closest<HTMLElement>(".tube"))?.focus({ preventScroll: true });
  }, []);

  // Until it is known what this video has, the button tells what was chosen.
  const lit = captions === undefined ? my.captions.on : shown;
  // YouTube draws the captions, so nothing can lift them out from under the controls. Someone who stops to read them gets
  // the controls out of the way like while it plays.
  const reading = shown && Boolean(captions) && begun && !ended;
  const show = awake || dragging || panel !== null || spot !== null || (!on && !reading);
  /** Before the first picture, and after the last, YouTube has things of its own there. */
  const covered = !begun || ended;

  useEffect(() => {
    let was = playerNow();
    return subscribe(() => {
      const now = playerNow();
      if (now.on !== was.on || now.begun !== was.begun) wake();
      was = now;
    });
  }, [wake]);
  // A press anywhere else closes what is open. The picture sees to that itself.
  const open = panel !== null || spot !== null;
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      const target = event.target as Element | null;
      if (target?.closest?.(".set, .press, .over [aria-haspopup]")) return;
      setPanel(null);
      setSpot(null);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const openPanel = (view: View, button: HTMLElement, left?: number) => {
    opener.current = button;
    setSpot(null);
    setPanel((was) => (was?.view === view ? null : { view, left }));
  };
  const letGo = () => {
    window.clearTimeout(press.current.timer);
    if (press.current.fast) hold(false);
  };
  const play = (
    <Tool
      glyph={on ? "pause" : ended ? "again" : "play"}
      label={on ? "Pause" : ended ? "Replay" : "Play"}
      hint="k"
      className="main"
      onClick={() => act({ type: "toggle" })}
    />
  );
  const ways = [
    before && (!past || stream) ? <Tool key="before" glyph="before" label="Previous" hint="SHIFT+p" video={before} onClick={() => act({ type: "previous" })} /> : <Tool key="before" glyph="before" label="Replay" disabled={stream} onClick={() => player.seek(0)} />,
    next ? <Tool key="next" glyph="next" label="Next" hint="SHIFT+n" video={next} onClick={() => act({ type: "next" })} /> : null,
  ];
  const line = stream ? null : <Line marks={marks} live={show || small || hop !== null} hop={hop} onDrag={setDragging} />;

  return (
    <div
      ref={box}
      className="over"
      role="group"
      aria-label="Player controls"
      data-show={show ? "" : undefined}
      data-open={open ? "" : undefined}
      data-hop={hop ? "" : undefined}
      data-words={reading ? "" : undefined}
      onPointerMove={(event) => {
        const at = `${event.clientX} ${event.clientY}`;
        if (at !== mouse.current) wake();
        mouse.current = at;
      }}
      onPointerLeave={rest}
      // What a menu begins with is only marked for someone who got there with the keyboard.
      onPointerDownCapture={(event) => void (event.currentTarget.dataset.mouse = "")}
      onKeyDownCapture={(event) => void delete event.currentTarget.dataset.mouse}
      // A press with the mouse leaves the keyboard with the player, and not with the button that was pressed.
      onMouseDown={(event) => {
        if ((event.target as Element).closest("input, .set")) return;
        event.preventDefault();
        box.current?.closest<HTMLElement>(".tube")?.focus({ preventScroll: true });
      }}
    >
      {covered ? (
        <span className="cover" key={vid}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={thumb(vid, "small")} alt="" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={thumb(vid, "large")} alt="" onLoad={(event) => void (event.currentTarget.hidden = event.currentTarget.naturalWidth <= 120)} />
        </span>
      ) : null}
      <div
        className="press"
        onPointerDown={(event) => {
          if (event.button) return;
          press.current = { timer: 0, fast: false, closing: open };
          setPanel(null);
          setSpot(null);
          if (open || small || !playerNow().playing) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          press.current.timer = window.setTimeout(() => {
            press.current.fast = true;
            hold(true);
          }, HOLD);
        }}
        onPointerUp={letGo}
        onPointerCancel={letGo}
        onClick={() => {
          if (press.current.closing || press.current.fast) return;
          if (small) act({ type: "mini" });
          else act({ type: "toggle" }, "picture");
        }}
        onDoubleClick={() => (small || press.current.closing ? undefined : act({ type: "full" }))}
        onContextMenu={(event) => {
          // A second time, and the browser's own menu opens.
          if (spot || small) return setSpot(null);
          event.preventDefault();
          const { left, top } = event.currentTarget.getBoundingClientRect();
          setPanel(null);
          setSpot({ x: event.clientX - left, y: event.clientY - top });
        }}
      />
      <Waiting />
      {!on && covered && !small ? (
        <span className="start">
          <Glyph name={ended ? "again" : "play"} />
        </span>
      ) : null}
      {sign ? (
        <span key={sign.id} className="sign">
          {sign.glyph ? (
            <span>
              <Glyph name={sign.glyph} />
            </span>
          ) : null}
          {sign.text ? <b>{sign.text}</b> : null}
        </span>
      ) : null}
      {fast ? (
        <b className="twice">
          2x
          <Glyph name="faster" />
        </b>
      ) : null}
      {full ? <b className="title cut">{title}</b> : null}
      {paid && !small ? <Paid key={vid} /> : null}
      {children ? <div className="says">{children}</div> : null}
      {small ? (
        <>
          <div className="mid">
            {ways[0]}
            {play}
            {ways[1]}
          </div>
          {line}
        </>
      ) : (
        <div className="deck" onPointerEnter={() => keep(true)} onPointerLeave={() => keep(false)}>
          {line}
          <div className="row">
            <span className="pill">{play}</span>
            <span className="pill ways">{ways}</span>
            <span className="pill loud">
              <Tool glyph={!level ? "mute" : level < 50 ? "soft" : "loud"} label={muted ? "Unmute" : "Mute"} hint="m" onClick={() => act({ type: "mute" })} />
              <input type="range" min={0} max={100} value={level} style={vars({ "--v": `${level}%` })} aria-label="Volume" onChange={(event) => choose.volume(Number(event.target.value))} />
            </span>
            <Time />
            <Chapter marks={marks} open={panel?.view === "chapters"} onPress={(button) => openPanel("chapters", button, button.getBoundingClientRect().left - (box.current?.getBoundingClientRect().left ?? 0))} />
            <span className="gap" />
            <span className="pill ends">
              <Tool glyph={lit ? "captions" : "captions-off"} label={captions === null ? "Subtitles/closed captions unavailable" : "Subtitles/closed captions"} hint={captions === null ? undefined : "c"} aria-pressed={lit} disabled={captions === null} onClick={() => act({ type: "captions" })} />
              <Tool glyph="settings" label="Settings" className="gear" aria-haspopup="menu" aria-expanded={panel !== null && panel.view !== "chapters"} onClick={(event) => openPanel("settings", event.currentTarget)} />
              <Tool glyph={wide ? "theater-off" : "theater"} label={wide ? "Default view" : "Theater mode"} hint="t" className="theater" onClick={() => act({ type: "wide" })} />
              <Tool glyph={full ? "full-off" : "full"} label={full ? "Exit full screen" : "Full screen"} hint="f" className="last" onClick={() => act({ type: "full" })} />
            </span>
          </div>
        </div>
      )}
      {panel ? <Panel key={panel.view} first={panel.view} left={panel.left} marks={marks} sleep={sleep} set={set} home={home} close={() => setPanel(null)} /> : null}
      {spot ? <PictureMenu {...spot} vid={vid} loop={loop} setLoop={set.loop} mini={() => act({ type: "mini" })} home={home} close={() => setSpot(null)} /> : null}
    </div>
  );
}
