"use client";

// The Chinese view. It sits on the watch page of a video that has a transcript and is on a network
// marked "reader": the line being spoken under the player, the transcript beside it, a card for each
// word, and the controls for saying lines back (shadowing). It follows the video through the player bus.

import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { CloseIcon, ExternalIcon } from "@/components/icons";
import { useLibrary } from "@/components/library";
import { iconButtonClass, pillBgClass, pillClass, pillOnClass } from "@/components/ui";
import { ignoresKeys } from "@/components/watch-actions";
import { NOWHERE, RANGE, chunksOf, clock, coverage, entryHref, follow, hasCard, stopOf, verdict, type Line, type Reading, type WordInfo } from "@/lib/matcha/reader";
import { BANDS } from "@/lib/matcha/schema";
import { player, playerNow, playerTime, subscribe } from "@/lib/player-bus";

type Anchor = { left: number; top: number; bottom: number; width: number };
type Card = { word: number; anchor: Anchor; resume: boolean };

type ReaderValue = {
  reading: Reading;
  /** The line on show, or -1 before the first one. */
  shown: number;
  /** Playback speed, 1 is normal. */
  rate: number;
  loop: boolean;
  /** True when the Translate button has uncovered the English of the line on show. */
  uncovered: boolean;
  /** Play from a line. */
  go(line: number): void;
  /** -1 the line before, 0 this line again, 1 the next line. */
  step(by: -1 | 0 | 1): void;
  setLoop(on: boolean): void;
  translate(): void;
  openWord(word: number, from: HTMLElement): void;
};

const ReaderContext = createContext<ReaderValue | null>(null);

function useReader(): ReaderValue {
  const value = useContext(ReaderContext);
  if (!value) throw new Error("The Chinese view's parts belong inside ReaderProvider");
  return value;
}

/** After the view moves the video itself, the end of a line is not acted on for this many milliseconds. */
const QUIET = 300;

export function ReaderProvider({ reading, children }: { reading: Reading; children: React.ReactNode }) {
  const { zh } = useLibrary();
  const { lines, words } = reading;
  /** The line the video is on. */
  const [at, setAt] = useState(-1);
  /** The line kept on show after the video paused at its end, so it can be said back. */
  const [held, setHeld] = useState<number | null>(null);
  const [rate, setRate] = useState(1);
  const [loop, setLoop] = useState(false);
  const [uncoveredLine, setUncoveredLine] = useState<number | null>(null);
  const [card, setCard] = useState<Card | null>(null);
  const shown = held ?? at;

  const track = useRef(NOWHERE);
  const quiet = useRef(0);
  // The latest values, for the callbacks below that must not be rebuilt on every line.
  const live = useRef({ loop, pauseEach: zh.pauseEach, pauseOnCard: zh.pauseOnCard, shown, card });
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    live.current = { loop, pauseEach: zh.pauseEach, pauseOnCard: zh.pauseOnCard, shown, card };
  });

  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const sample = playerNow();
      const result = follow(lines, track.current, playerTime());
      track.current = result.now;
      const { loop: looping, pauseEach } = live.current;
      if (sample.playing && result.finished >= 0 && (looping || pauseEach) && performance.now() >= quiet.current) {
        // The video has just played to the end of a line. Each command below comes straight back through
        // `heard`, so this pass stops here and lets those passes set the state.
        const line = result.finished;
        track.current = NOWHERE;
        quiet.current = performance.now() + QUIET;
        if (pauseEach) player.pause();
        // Looping goes back to the line's start. Pausing parks the video exactly on the line's end.
        player.seek(looping ? lines[line].start : stopOf(lines, line));
        if (pauseEach) setHeld(line);
        return;
      }
      setAt(result.now.line);
      setRate(sample.rate);
      if (sample.playing) {
        setHeld(null);
        frame = requestAnimationFrame(tick);
      }
    };
    const heard = () => {
      cancelAnimationFrame(frame);
      tick();
    };
    const stop = subscribe(heard);
    tick();
    return () => {
      stop();
      cancelAnimationFrame(frame);
    };
  }, [lines]);

  const go = useCallback(
    (line: number) => {
      if (line < 0 || line >= lines.length) return;
      track.current = NOWHERE;
      quiet.current = performance.now() + QUIET;
      setHeld(null);
      player.seek(lines[line].start);
      player.play();
    },
    [lines],
  );
  const step = useCallback((by: -1 | 0 | 1) => go(Math.min(Math.max(live.current.shown + by, 0), lines.length - 1)), [go, lines]);
  const translate = useCallback(() => setUncoveredLine((old) => (old === live.current.shown ? null : live.current.shown)), []);

  const openWord = useCallback((word: number, from: HTMLElement) => {
    const box = from.getBoundingClientRect();
    // A card that is already open has paused the video. The new card takes over its promise to resume.
    const resume = live.current.card?.resume || (live.current.pauseOnCard && playerNow().playing);
    if (playerNow().playing && live.current.pauseOnCard) player.pause();
    opener.current?.removeAttribute("data-open");
    from.setAttribute("data-open", "");
    opener.current = from;
    setCard({ word, anchor: { left: box.left, top: box.top, bottom: box.bottom, width: box.width }, resume });
  }, []);
  const closeCard = useCallback(() => {
    const open = live.current.card;
    if (!open) return;
    setCard(null);
    opener.current?.removeAttribute("data-open");
    if (open.resume) player.play();
    if (opener.current?.isConnected && document.activeElement?.closest("[data-word-card]")) opener.current.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.shiftKey || ignoresKeys(event)) return;
      const act = { a: () => step(-1), s: () => step(0), d: () => step(1), r: () => setLoop((on) => !on), t: translate }[event.key];
      if (!act) return;
      event.preventDefault();
      act();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, translate]);

  const value = useMemo<ReaderValue>(
    () => ({ reading, shown, rate, loop, uncovered: shown >= 0 && uncoveredLine === shown, go, step, setLoop, translate, openWord }),
    [reading, shown, rate, loop, uncoveredLine, go, step, translate, openWord],
  );
  return (
    <ReaderContext.Provider value={value}>
      {children}
      {card ? <WordCard key={card.word} word={words[card.word]} anchor={card.anchor} opener={opener} onClose={closeCard} /> : null}
    </ReaderContext.Provider>
  );
}

/** A line's text, with each word that has a card as a button. `data-b` is the word's level as a number, for the tint. */
function Parts({ line, words }: { line: Line; words: readonly WordInfo[] }) {
  return chunksOf(line.parts).map((chunk, index) => {
    if (typeof chunk === "string") return chunk;
    const word = words[chunk.word];
    const level = word.band ? BANDS.indexOf(word.band) : undefined;
    const shown = hasCard(word) ? (
      <button key={index} type="button" className="zh-w" data-w={chunk.word} data-b={level}>
        {word.text}
      </button>
    ) : (
      <span key={index} data-b={level}>
        {word.text}
      </span>
    );
    if (!chunk.before && !chunk.after) return shown;
    // The word and its punctuation never part at a line's end.
    return (
      <span key={index} className="zh-k">
        {chunk.before}
        {shown}
        {chunk.after}
      </span>
    );
  });
}

/** The line being spoken, large, under the player. English sits under it, or waits behind the Translate button. */
export function ReaderNow() {
  const { reading, shown, uncovered, translate, openWord } = useReader();
  const { zh } = useLibrary();
  const line = shown >= 0 ? reading.lines[shown] : undefined;
  const first = reading.lines[0];
  const onClick = (event: React.MouseEvent) => {
    const word = (event.target as HTMLElement).closest<HTMLElement>("[data-w]");
    if (word) openWord(Number(word.dataset.w), word);
  };
  return (
    <section aria-label="The line being spoken" className="zh mt-3 flex min-h-36 flex-col justify-center rounded-2xl bg-surface px-4 py-4 min-[801px]:px-6" data-level={BANDS.indexOf(zh.level)}>
      {line ? (
        <>
          {line.speaker ? <p className="mb-1 text-xs font-medium text-muted">{line.speaker}</p> : null}
          <p lang="zh-Hant" className="text-[26px] leading-[1.45] wrap-anywhere min-[801px]:text-[38px] min-[801px]:leading-[58px]" onClick={onClick}>
            <Parts line={line} words={reading.words} />
          </p>
          {line.tr && (zh.english || uncovered) ? <p className="mt-2 text-base leading-6 text-muted">{line.tr}</p> : null}
          {line.tr && !zh.english && !uncovered ? (
            <div className="mt-2">
              <button type="button" className={pillBgClass} title="Show the English for this line (T)" onClick={translate}>
                Translate
              </button>
            </div>
          ) : null}
          {!line.tr && zh.english ? <p className="mt-2 text-sm text-muted">No English for this line.</p> : null}
        </>
      ) : (
        <p className="text-sm text-muted">{first ? `The first line starts at ${clock(first.start)}.` : "This transcript has no lines."}</p>
      )}
    </section>
  );
}

const SPEEDS = [0.5, 0.75, 1];
const divider = <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-line" />;

/** The buttons for saying lines back: step through lines, loop one, pause after each, slow down. */
export function ReaderControls() {
  const { step, loop, setLoop, rate } = useReader();
  const library = useLibrary();
  const { zh } = library;
  const toggle = (on: boolean) => (on ? pillOnClass : pillClass);
  return (
    <div role="toolbar" aria-label="Line controls" className="no-scrollbar -mx-4 mt-2 flex items-center gap-2 overflow-x-auto px-4 py-1 min-[801px]:mx-0 min-[801px]:flex-wrap min-[801px]:overflow-visible min-[801px]:px-0">
      <button type="button" className={pillClass} aria-label="Previous line" title="Previous line (A)" onClick={() => step(-1)}>
        Back
      </button>
      <button type="button" className={pillClass} aria-label="Play this line again" title="Play this line again (S)" onClick={() => step(0)}>
        Again
      </button>
      <button type="button" className={pillClass} aria-label="Next line" title="Next line (D)" onClick={() => step(1)}>
        Next
      </button>
      {divider}
      <button type="button" className={toggle(loop)} aria-pressed={loop} title="Keep playing this line (R)" onClick={() => setLoop(!loop)}>
        Loop
      </button>
      <button type="button" className={toggle(zh.pauseEach)} aria-pressed={zh.pauseEach} title="Stop after every line, to say it back" onClick={() => library.setZh({ pauseEach: !zh.pauseEach })}>
        Pause each line
      </button>
      {divider}
      <div role="group" aria-label="Speed" className="inline-flex h-8 shrink-0 items-center rounded-full bg-chip">
        {SPEEDS.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={rate === value}
            aria-label={value === 1 ? "Normal speed" : `${value} speed`}
            className={`press h-8 rounded-full px-3 text-[13px] font-medium tabular-nums ${rate === value ? "bg-chip-on text-chip-on-text" : "hover:bg-surface-hover"}`}
            onClick={() => player.rate(value)}
          >
            {value}×
          </button>
        ))}
      </div>
      {divider}
      <button type="button" className={toggle(zh.english)} aria-pressed={zh.english} title="Show the English under every line" onClick={() => library.setZh({ english: !zh.english })}>
        English
      </button>
    </div>
  );
}

const Row = memo(function Row({ line, index, on, english, words }: { line: Line; index: number; on: boolean; english: boolean; words: readonly WordInfo[] }) {
  return (
    <li data-line={index} aria-current={on ? "true" : undefined} className={`flex cursor-pointer gap-3 px-4 py-2.5 ${on ? "bg-wash" : "hover:bg-surface"}`}>
      <button type="button" className={`mt-1 w-11 shrink-0 self-start text-left text-xs tabular-nums ${on ? "font-medium text-primary" : "text-muted hover:text-foreground"}`} aria-label={`Play from ${clock(line.start)}`}>
        {clock(line.start)}
      </button>
      <div className="min-w-0 flex-1">
        {line.speaker ? <p className="text-xs font-medium text-muted">{line.speaker}</p> : null}
        <p lang="zh-Hant" className="text-lg leading-7 wrap-anywhere">
          <Parts line={line} words={words} />
        </p>
        {english && line.tr ? <p className="mt-0.5 text-sm leading-5 text-muted">{line.tr}</p> : null}
      </div>
    </li>
  );
});

/** How long, in milliseconds, the transcript stays where the viewer scrolled it before it follows the video again. */
const HANDS_OFF = 4000;

/** The whole transcript. It follows the video, a line plays when it is tapped, and each word opens its card. */
export function ReaderTranscript({ note }: { note: string }) {
  const { reading, shown, go, openWord } = useReader();
  const library = useLibrary();
  const { zh } = library;
  const panel = useRef<HTMLDivElement>(null);
  const touched = useRef(-HANDS_OFF);
  const cover = useMemo(() => coverage(reading, zh.level), [reading, zh.level]);
  useEffect(() => {
    const box = panel.current;
    if (!box || shown < 0 || performance.now() - touched.current < HANDS_OFF) return;
    const row = box.querySelector<HTMLElement>(`[data-line="${shown}"]`);
    if (!row) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The panel scrolls, never the page: the line on show settles a third of the way down.
    box.scrollTo({ top: row.offsetTop - box.clientHeight / 3, behavior: calm ? "auto" : "smooth" });
  }, [shown]);
  const touch = () => {
    touched.current = performance.now();
  };
  const onClick = (event: React.MouseEvent) => {
    const target = event.target as HTMLElement;
    const word = target.closest<HTMLElement>("[data-w]");
    if (word) return openWord(Number(word.dataset.w), word);
    const row = target.closest<HTMLElement>("[data-line]");
    if (!row) return;
    // The viewer picked a line, so the transcript goes back to following from there.
    touched.current = -HANDS_OFF;
    go(Number(row.dataset.line));
  };
  const judged = verdict(cover.percent);
  return (
    <section aria-labelledby="transcript-title" className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-line bg-raised">
      <header className="shrink-0 border-b border-line px-4 py-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="transcript-title" className="text-base font-bold">
            Transcript
          </h2>
          {note ? <p className="min-w-0 truncate text-xs text-muted">{note}</p> : null}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <label className="inline-flex items-center gap-2">
            <span className="text-muted">Your level</span>
            <select className="h-8 rounded-lg bg-surface px-2 text-sm font-medium" value={zh.level} onChange={(event) => library.setZh({ level: event.target.value as (typeof BANDS)[number] })}>
              {BANDS.map((band) => (
                <option key={band}>{band}</option>
              ))}
            </select>
          </label>
          {cover.percent === null ? (
            <span className="text-muted">No word levels for this video</span>
          ) : (
            <span className="inline-flex items-center gap-2" title={`${cover.known.toLocaleString("en-US")} of the ${cover.words.toLocaleString("en-US")} levelled words said are at or below your level. ${RANGE.low} to ${RANGE.high} percent is in range.`}>
              <span className="font-medium tabular-nums">{cover.percent}% known</span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${judged === "In your range" ? "bg-wash text-primary" : "bg-surface"}`}>{judged}</span>
            </span>
          )}
        </div>
        {cover.percent === null ? null : <p className="mt-1 text-xs text-muted">Dotted words are above your level.</p>}
      </header>
      <div ref={panel} data-scroller className="zh relative min-h-0 flex-1 overflow-y-auto overscroll-contain" data-level={BANDS.indexOf(zh.level)} onWheel={touch} onTouchMove={touch} onKeyDown={touch}>
        <ol className="py-1" onClick={onClick}>
          {reading.lines.map((line, index) => (
            <Row key={index} line={line} index={index} on={index === shown} english={zh.english} words={reading.words} />
          ))}
        </ol>
      </div>
    </section>
  );
}

const CARD_WIDTH = 320;
/** The height a card is given room for under its word. With less room than this it opens over the word. */
const CARD_ROOM = 280;

/** Where the card goes for a word at `anchor`: under it, or over it when the word sits low on the screen. */
function spotBy(anchor: Anchor, below: boolean): React.CSSProperties {
  const left = Math.min(Math.max(anchor.left + anchor.width / 2 - CARD_WIDTH / 2, 12), window.innerWidth - CARD_WIDTH - 12);
  return below ? { left, top: anchor.bottom + 8 } : { left, bottom: window.innerHeight - anchor.top + 8 };
}

/** One word: reading, meaning, level, and the way to its full entry. Opens by the word, or as a sheet on a phone. */
function WordCard({ word, anchor, opener, onClose }: { word: WordInfo; anchor: Anchor; opener: React.RefObject<HTMLElement | null>; onClose: () => void }) {
  const { zh } = useLibrary();
  const box = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  // Read once, when the card opens: a card is only ever made in the browser, after a tap.
  const [sheet] = useState(() => window.matchMedia("(max-width: 639px)").matches);
  const [below] = useState(() => anchor.bottom + CARD_ROOM <= window.innerHeight);
  const [spot, setSpot] = useState<React.CSSProperties>(() => (sheet ? { left: 8, right: 8, bottom: 8 } : spotBy(anchor, below)));
  useEffect(() => {
    close.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const onDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      // A tap on another word swaps the card. Its own click does that, so the card is left alone here.
      if (box.current?.contains(target) || target?.closest?.("[data-w]")) return;
      onClose();
    };
    // The card stays with its word while the page or the transcript scrolls, and goes once the word is out of sight.
    const onScroll = () => {
      const from = opener.current;
      if (sheet || !from?.isConnected) return;
      const at = from.getBoundingClientRect();
      const frame = from.closest<HTMLElement>("[data-scroller]")?.getBoundingClientRect();
      if (at.bottom < Math.max(frame?.top ?? 0, 0) || at.top > Math.min(frame?.bottom ?? window.innerHeight, window.innerHeight)) onClose();
      else setSpot(spotBy({ left: at.left, top: at.top, bottom: at.bottom, width: at.width }, below));
    };
    // A click on the video goes to the player's own frame and never reaches this page. The page losing
    // focus to a frame is how it shows.
    const onBlur = () => {
      if (document.activeElement?.tagName === "IFRAME") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("resize", onClose);
    window.addEventListener("blur", onBlur);
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("resize", onClose);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("scroll", onScroll, { capture: true });
    };
  }, [below, onClose, opener, sheet]);
  const [lead, other] = zh.reading === "zhuyin" ? [word.zy, word.py] : [word.py, word.zy];
  const above = word.band && BANDS.indexOf(word.band) > BANDS.indexOf(zh.level);
  const href = entryHref(word, zh.reading);
  return (
    <div
      ref={box}
      role="dialog"
      aria-label={`Word: ${word.text}`}
      data-word-card
      className={`fixed z-(--z-scrim) rounded-2xl border border-line bg-raised p-4 shadow-xl ${sheet ? "" : "w-[320px]"}`}
      style={spot}
    >
      <div className="flex items-start justify-between gap-3">
        <p lang="zh-Hant" className="text-[32px] font-medium leading-10">
          {word.text}
        </p>
        <button ref={close} type="button" className={`${iconButtonClass} -mr-2 -mt-2`} aria-label="Close" onClick={onClose}>
          <CloseIcon />
        </button>
      </div>
      {lead || other ? (
        <p className="mt-1 text-lg leading-7">
          {lead || other}
          {lead && other ? <span className="ml-3 text-sm text-muted">{other}</span> : null}
        </p>
      ) : null}
      {word.g ? <p className="mt-2 text-sm leading-5">{word.g}</p> : null}
      {word.band ? (
        <p className="mt-3 flex items-center gap-2 text-xs">
          <span className="rounded-md bg-surface px-2 py-1 font-medium">{word.band}</span>
          {above ? <span className="text-muted">Above your level</span> : null}
        </p>
      ) : null}
      {href ? (
        <a className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline [&_svg]:size-4" href={href} target="_blank" rel="noreferrer">
          Full entry on tsumugu-ed.com
          <ExternalIcon />
        </a>
      ) : null}
    </div>
  );
}
