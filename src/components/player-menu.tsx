"use client";

// What opens in the picture: the settings behind the gear, the chapters, and the menu of the right mouse button.
// YouTube's own, as far as its player lets another page do these things.

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

import { useApp } from "@/components/context";
import { Glyph, type GlyphName } from "@/components/glyphs";
import { vars } from "@/components/parts";
import { choose, usePlayer } from "@/components/use-player";
import { clock, SIZES } from "@/lib/my";
import { player, playerTime } from "@/lib/player-bus";
import { chapterAt, qualityName, trackFor, type Language } from "@/lib/player-message";
import type { Moment } from "@/lib/shelf-types";

/** When to stop: a time on the clock, or the end of this video. */
export type Sleep = number | "end" | null;
export type View = "settings" | "captions" | "size" | "translate" | "sleep" | "speed" | "quality" | "chapters";

type Row =
  /** Leads to a list of its own. */
  | { glyph: GlyphName; text: string; value: string; to: View }
  | { text: string; to: View }
  /** One of several. */
  | { text: string; value?: string; on: boolean; run: () => void };

const MINUTES = [10, 15, 20, 30, 45, 60];
const SPEEDS = [1, 1.25, 1.5, 2];

/** YouTube can translate into more than 150 languages. The ones of this browser, Traditional Chinese and English come first. */
function likely(all: readonly Language[]): Language[] {
  const first = [...navigator.languages.flatMap((code) => [code, code.split("-")[0]]), "zh-Hant", "en"];
  const near = all.filter(({ code }) => first.includes(code)).sort((a, b) => first.indexOf(a.code) - first.indexOf(b.code));
  return [...near, ...all.filter((one) => !near.includes(one))];
}

/** When a menu closes with the keyboard in it, `home` says where that goes. */
function useLeave(box: RefObject<HTMLElement | null>, home: () => void) {
  useLayoutEffect(() => {
    const node = box.current;
    return () => {
      if (node?.contains(document.activeElement)) queueMicrotask(() => node.isConnected || home());
    };
  }, [box, home]);
}

function Speed() {
  const rate = usePlayer((now) => now.rate);
  const put = (value: number) => player.rate(Math.min(2, Math.max(0.25, Math.round(value * 20) / 20)));
  return (
    <div className="pace">
      <output>{rate.toFixed(2)}x</output>
      <div>
        <button type="button" aria-label="Slower" onClick={() => put(rate - 0.05)}>
          -
        </button>
        <input type="range" min={0.25} max={2} step={0.05} value={rate} style={vars({ "--v": `${((rate - 0.25) / 1.75) * 100}%` })} aria-label="Playback speed" onChange={(event) => put(Number(event.target.value))} />
        <button type="button" aria-label="Faster" onClick={() => put(rate + 0.05)}>
          +
        </button>
      </div>
      <ul>
        {SPEEDS.map((speed) => (
          <li key={speed}>
            <button type="button" aria-pressed={speed === rate} onClick={() => put(speed)}>
              {speed % 1 ? speed : speed.toFixed(1)}
            </button>
            {speed === 1 ? "Normal" : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

type PanelProps = {
  first: View;
  /** How far from the left it stands. Without this it stands at the right, above the gear. */
  left?: number;
  marks: Moment[];
  sleep: Sleep;
  set: { sleep: (when: Sleep) => void; theirs: (on: boolean) => void };
  home: () => void;
  close: () => void;
};

export function Panel({ first, left, marks, sleep, set, home, close }: PanelProps) {
  const { my } = useApp();
  const box = useRef<HTMLDivElement>(null);
  useLeave(box, home);
  const [{ view, back }, show] = useState({ view: first, back: false });
  const rate = usePlayer((now) => now.rate);
  const captions = usePlayer((now) => now.captions);
  const shown = usePlayer((now) => now.shown);
  const into = usePlayer((now) => now.into);
  const quality = qualityName(usePlayer((now) => now.quality));

  const tracks = captions?.tracks ?? [];
  const using = trackFor(tracks, my.captions.lang) ?? tracks.find(({ code }) => code === captions?.first);
  const done = (run: () => void) => () => {
    run();
    close();
  };
  const [minutesLeft] = useState(() => (typeof sleep === "number" ? Math.max(1, Math.ceil((sleep - Date.now()) / 60_000)) : 0));
  const views: Record<View, { title?: string; up?: View; more?: View; rows?: Row[]; body?: React.ReactNode }> = {
    settings: {
      rows: [
        ...(captions ? [{ glyph: "captions-off" as const, text: "Subtitles/CC", value: !shown ? "Off" : (into?.name ?? using?.name ?? "On"), to: "captions" as const }] : []),
        { glyph: "sleep", text: "Sleep timer", value: sleep === "end" ? "End of video" : minutesLeft ? `${minutesLeft} min` : "Off", to: "sleep" },
        { glyph: "speed", text: "Playback speed", value: rate === 1 ? "Normal" : String(rate), to: "speed" },
        { glyph: "quality", text: "Quality", value: quality ? `Auto (${quality})` : "Auto", to: "quality" },
      ],
    },
    captions: {
      title: "Subtitles/CC",
      up: "settings",
      more: "size",
      rows: [
        { text: "Off", on: !shown, run: () => choose.captions(false) },
        ...tracks.map((track) => ({ text: track.name, on: shown && !into && track === using, run: () => choose.track(track) })),
        ...(using && captions?.into.length ? [{ text: "Auto-translate", to: "translate" as const }] : []),
      ],
    },
    size: { title: "Font size", up: "captions", rows: SIZES.map((size) => ({ text: `${100 + size * 25}%`, on: size === my.captions.size, run: () => choose.size(size) })) },
    translate: { title: "Auto-translate", up: "captions", rows: likely(captions?.into ?? []).map((to) => ({ text: to.name, on: shown && into?.code === to.code, run: () => using && choose.track(using, to) })) },
    sleep: {
      title: "Sleep timer",
      up: "settings",
      rows: [{ text: "Off", on: sleep === null, run: () => set.sleep(null) }, ...MINUTES.map((minutes) => ({ text: `${minutes} minutes`, on: false, run: () => set.sleep(Date.now() + minutes * 60_000) })), { text: "End of video", on: sleep === "end", run: () => set.sleep("end") }],
    },
    speed: { title: "Playback speed", up: "settings", body: <Speed /> },
    quality: {
      title: "Quality",
      up: "settings",
      body: (
        <div className="words-in">
          <p>YouTube lets only its own player controls change the quality. It remembers what you choose there.</p>
          <button type="button" onClick={done(() => set.theirs(true))}>
            Show YouTube’s controls
          </button>
        </div>
      ),
    },
    chapters: { title: "Chapters", rows: marks.map((mark, index) => ({ text: mark.label, value: clock(mark.at), on: index === chapterAt(marks, playerTime()), run: () => player.seek(mark.at) })) },
  };
  const { title, up, more, rows, body } = views[view];

  // As large as what is in it, and it grows from one size to the next.
  useLayoutEffect(() => {
    const inner = box.current?.firstElementChild as HTMLElement | undefined;
    if (!box.current || !inner) return;
    box.current.style.width = `${inner.offsetWidth}px`;
    box.current.style.height = `${inner.offsetHeight}px`;
  });
  useEffect(() => {
    const list = box.current?.querySelector(".list");
    const one = list?.querySelector<HTMLElement>("[aria-checked=true], [aria-pressed=true]") ?? list?.querySelector<HTMLElement>("button");
    one?.focus({ preventScroll: true });
    if (one && list) list.scrollTop = one.offsetTop - list.clientHeight / 2;
  }, [view]);

  return (
    <div
      ref={box}
      className="set"
      role="menu"
      aria-label={title ?? "Settings"}
      style={left === undefined ? undefined : { left, right: "auto" }}
      // A press with the mouse gives the keyboard back to the player, and what was pressed sees to the rest.
      onBlur={({ relatedTarget: to, currentTarget }) => to && !currentTarget.contains(to) && !(to as Element).matches(".tube") && close()}
      onKeyDown={(event) => {
        const on = event.target as HTMLElement;
        const sliding = on.tagName === "INPUT";
        const buttons = [...event.currentTarget.querySelectorAll<HTMLElement>("button, input")];
        const at = buttons.indexOf(on);
        const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
        if (event.key === "Escape") close();
        else if (sliding && /^(Arrow|Home|End|Page)/.test(event.key)) return event.stopPropagation();
        else if (step) buttons[(at + step + buttons.length) % buttons.length]?.focus();
        else if (event.key === "ArrowLeft" && up) show({ view: up, back: true });
        else if (event.key === "ArrowRight" && on.ariaHasPopup) on.click();
        // In the long list a letter leads to the next name that begins with it.
        else if (view === "translate" && /^\p{L}$/u.test(event.key) && !event.metaKey && !event.ctrlKey) [...buttons.slice(at + 1), ...buttons].find((button) => button.innerText.trim().toLowerCase().startsWith(event.key.toLowerCase()))?.focus();
        else return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <div key={view} className="in" data-view={view} data-from={view === first && !back ? undefined : back ? "left" : "right"}>
        {title ? (
          <header>
            {up ? (
              <button type="button" role="menuitem" aria-label={`Back from ${title}`} onClick={() => show({ view: up, back: true })}>
                <Glyph name="left" />
                {title}
              </button>
            ) : (
              <b>{title}</b>
            )}
            {more ? (
              <button type="button" role="menuitem" aria-haspopup="menu" className="options" onClick={() => show({ view: more, back: false })}>
                Options
              </button>
            ) : null}
          </header>
        ) : null}
        <div className="list">
          {body}
          {rows?.map((row) =>
            "to" in row ? (
              <button key={row.text} type="button" role="menuitem" aria-haspopup="menu" className={"glyph" in row ? "lead" : undefined} onClick={() => show({ view: row.to, back: false })}>
                {"glyph" in row ? <Glyph name={row.glyph} /> : null}
                <span>{row.text}</span>
                {"value" in row ? <i>{row.value}</i> : null}
                {"glyph" in row ? <Glyph name="right" /> : null}
              </button>
            ) : (
              <button key={`${row.text} ${row.value}`} type="button" role="menuitemradio" aria-checked={row.on} onClick={done(row.run)}>
                {row.on ? <Glyph name="check" /> : null}
                <span>{row.text}</span>
                {row.value ? <i>{row.value}</i> : null}
              </button>
            ),
          )}
        </div>
      </div>
    </div>
  );
}

type PictureMenuProps = { x: number; y: number; vid: string; loop: boolean; setLoop: (on: boolean) => void; mini: () => void; home: () => void; close: () => void };

/** The menu of the right mouse button, where the mouse is. */
export function PictureMenu({ x, y, vid, loop, setLoop, mini, home, close }: PictureMenuProps) {
  const { copy } = useApp();
  const box = useRef<HTMLDivElement>(null);
  useLeave(box, home);
  useLayoutEffect(() => {
    const node = box.current;
    const room = node?.parentElement;
    if (!node || !room) return;
    node.style.left = `${Math.max(0, Math.min(x, room.clientWidth - node.offsetWidth))}px`;
    node.style.top = `${Math.max(0, Math.min(y, room.clientHeight - node.offsetHeight))}px`;
    node.querySelector("button")?.focus({ preventScroll: true });
  }, [x, y]);
  const link = `https://youtu.be/${vid}`;
  const rows: { glyph: GlyphName; text: string; on?: boolean; run: () => void }[] = [
    { glyph: "loop", text: "Loop", on: loop, run: () => setLoop(!loop) },
    { glyph: "mini", text: "Miniplayer", run: mini },
    { glyph: "link", text: "Copy video URL", run: () => copy(link, "Link copied") },
    {
      glyph: "link",
      text: "Copy video URL at current time",
      run: () => {
        const seconds = Math.floor(playerTime());
        copy(`${link}?t=${seconds}`, `Link copied. It starts at ${clock(seconds)}`);
      },
    },
    { glyph: "code", text: "Copy embed code", run: () => copy(`<iframe width="560" height="315" src="https://www.youtube.com/embed/${vid}" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`, "Embed code copied") },
  ];
  return (
    <div
      ref={box}
      className="set right-click"
      role="menu"
      aria-label="Video"
      onKeyDown={(event) => {
        const buttons = [...event.currentTarget.querySelectorAll("button")];
        const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
        if (event.key === "Escape" || event.key === "Tab") close();
        else if (step) buttons[(buttons.indexOf(event.target as HTMLButtonElement) + step + buttons.length) % buttons.length]?.focus();
        else return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {rows.map(({ glyph, text, on, run }) => (
        <button
          key={text}
          type="button"
          role={on === undefined ? "menuitem" : "menuitemcheckbox"}
          aria-checked={on}
          className="lead"
          onClick={() => {
            close();
            run();
          }}
        >
          <Glyph name={glyph} />
          <span>{text}</span>
          {on ? <Glyph name="check" /> : null}
        </button>
      ))}
    </div>
  );
}
