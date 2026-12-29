"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { useApp } from "@/components/context";
import { A, Face, Hit, Icon, keepCard, Long, Meta, Pic, short, Track, vars } from "@/components/parts";
import { change } from "@/components/use-my";
import { going, goingSeries } from "@/lib/derive";
import { addLine, clock, dayGroup, editLine, markdown, type Line } from "@/lib/my";
import { player, playerNow, playerTime, subscribe } from "@/lib/player-bus";
import { to } from "@/lib/route";
import type { Video } from "@/lib/shelf-types";

export type Side = "next" | "notes";

/** What plays next: what someone queued, or what follows in the list they are in. */
export function useNext(): { videos: Video[]; queued: boolean } {
  const { my, video, follows } = useApp();
  const queue = my.queue.flatMap((vid) => video(vid) ?? []);
  return queue.length ? { videos: queue, queued: true } : { videos: follows.flatMap((vid) => video(vid) ?? []), queued: false };
}

export function UpNext() {
  const { my, shelf, channel } = useApp();
  const { videos, queued } = useNext();
  const channels = going(my).flatMap(({ id, seen, when }) => {
    const own = channel(id);
    return own?.count ? [{ key: id, href: to.channel(id), name: short(own.name), icon: <Face id={id} name={own.name} size={34} />, seen, count: own.count, when }] : [];
  });
  const series = goingSeries(shelf, my).map((item) => ({ key: `series ${item.id}`, href: to.series(item.id), name: item.series.name, icon: <Icon name="album-2-fill" />, seen: item.seen, count: item.series.videos.length, when: item.when }));
  const started = [...channels, ...series].sort((a, b) => b.when - a.when);
  return (
    <>
      {videos.length ? (
        <ul className="q">
          {videos.slice(0, queued ? 30 : 4).map((video) => (
            <li key={video.v}>
              <div>
                <b className="two">
                  <Hit video={video}>{video.t}</Hit>
                </b>
                <Meta video={video} plain after={<Long video={video} />} />
              </div>
              {queued ? (
                <button type="button" className="dots" aria-label={`Remove ${video.t} from Up next`} title="Remove" onClick={() => change((now) => ({ ...now, queue: now.queue.filter((vid) => vid !== video.v) }))}>
                  <Icon name="close-line" />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="note">Nothing lined up. Press the three dots next to a video and choose Add to Up next.</p>
      )}
      {started.length ? (
        <div className="going">
          <h2>Keep going</h2>
          <ul>
            {started.slice(0, 4).map(({ key, href, name, icon, seen, count }) => (
              <li key={key}>
                {icon}
                <div className="meter">
                  <b className="cut">
                    <A className="hit" href={href}>{name}</A>
                  </b>
                  <span className="n">
                    {Math.min(seen, count)} of {count}
                  </span>
                  <Track part={seen} whole={count} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </>
  );
}

export function Sides({ side, set }: { side: Side; set: (side: Side) => void }) {
  return (
    <div className="seg" style={vars({ "--i": side === "next" ? 0 : 1 })} role="group" aria-label="Beside the video">
      <button type="button" aria-pressed={side === "next"} onClick={() => set("next")}>Up next</button>
      <button type="button" aria-pressed={side === "notes"} onClick={() => set("notes")}>Notes</button>
    </div>
  );
}

export function WatchNext() {
  const { my } = useApp();
  const { videos } = useNext();
  return (
    <>
      <div className="auto">
        Autoplay
        <button type="button" className="sw" role="switch" aria-label="Autoplay" aria-checked={my.auto} onClick={() => change((now) => ({ ...now, auto: !now.auto }))} />
      </div>
      <ul className="wq">
        {videos.slice(0, 12).map((video) => (
          <li key={video.v}>
            <Pic vid={video.v} />
            <div>
              <b className="three">
                <Hit video={video}>{video.t}</Hit>
              </b>
              <Meta video={video} plain after={<Long video={video} />} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

const second = () => Math.floor(playerTime());
function everySecond(listener: () => void) {
  const timer = window.setInterval(listener, 500);
  const leave = subscribe(listener);
  return () => {
    window.clearInterval(timer);
    leave();
  };
}

function LineOf({ vid, line, index }: { vid: string; line: Line; index: number }) {
  const at = clock(line.s);
  return (
    <li>
      <button type="button" aria-label={`Go to ${at}`} onClick={() => player.seek(line.s)}>
        {at}
      </button>
      <p
        contentEditable="plaintext-only"
        suppressContentEditableWarning
        role="textbox"
        aria-label={`Note at ${at}`}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.currentTarget.blur();
          }
          if (event.key === "Escape") event.currentTarget.blur();
        }}
        onBlur={(event) => change((my) => editLine(my, vid, index, event.currentTarget.innerText, Date.now()))}
      >
        {line.x}
      </p>
    </li>
  );
}

/** The notes for a video, on a sheet of their own. The last line is always empty and shows where the video is. */
export function Paper({ vid, focus }: { vid: string; focus: number }) {
  const { my, now, video, channel, menu, copy } = useApp();
  const note = my.notes[vid];
  const lines = note?.lines ?? [];
  const time = useSyncExternalStore(everySecond, second, () => 0);
  /** Where the video was when this line was begun. */
  const [begun, setBegun] = useState<number | null>(null);
  const resume = useRef(false);
  const field = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (focus) field.current?.focus();
  }, [focus]);

  const item = video(vid);
  const settle = () => {
    setBegun(null);
    if (resume.current) player.play();
    resume.current = false;
  };
  const keep = () => {
    const text = field.current?.innerText.trim() ?? "";
    if (!text || !field.current) return settle();
    if (item) keepCard(item, channel(item.c));
    const at = begun ?? second();
    change((was) => addLine(was, vid, { s: at, x: text }, Date.now()));
    field.current.textContent = "";
    settle();
  };
  return (
    <div className="paper">
      <header>
        <span className="n">{note ? dayGroup(note.when, now) : ""}</span>
        <button
          type="button"
          className="dots"
          aria-label="More for this note"
          aria-haspopup="menu"
          onClick={(event) =>
            menu(event.currentTarget, "Notes", [
              ...(note && item ? [{ text: "Copy as Markdown", run: () => copy(markdown(vid, { t: item.t, cn: channel(item.c)?.name ?? "" }, note), "Copied. Paste it into your notes app") }, "-" as const] : []),
              { text: "Pause while I write", on: my.pause, run: () => change((was) => ({ ...was, pause: !was.pause })) },
            ])
          }
        >
          <Icon name="more-1-fill" />
        </button>
      </header>
      <ol
        onClick={(event) => {
          if (event.target === event.currentTarget) field.current?.focus();
        }}
      >
        {lines.map((line, index) => (
          <LineOf key={`${line.s}-${line.x}`} vid={vid} line={line} index={index} />
        ))}
        <li>
          <time>{clock(begun ?? time)}</time>
          <p
            ref={field}
            contentEditable="plaintext-only"
            suppressContentEditableWarning
            role="textbox"
            aria-label="New note"
            data-ph={lines.length ? "Write a note" : "Write a note. It keeps this moment."}
            onInput={(event) => {
              const empty = !event.currentTarget.innerText.trim();
              // An emptied field can keep a line break, which would hide the hint.
              if (empty) event.currentTarget.textContent = "";
              if (empty) return settle();
              if (begun !== null) return;
              setBegun(second());
              if (my.pause && playerNow().on) {
                resume.current = true;
                player.pause();
              }
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                keep();
              }
              if (event.key === "Escape") event.currentTarget.blur();
            }}
            onBlur={keep}
          />
        </li>
      </ol>
    </div>
  );
}
