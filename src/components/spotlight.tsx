"use client";

import { useEffect, useRef, useState } from "react";

import { useApp } from "@/components/context";
import { Face, Icon, SectionIcon, short, vars } from "@/components/parts";
import { addressOf, pinned } from "@/lib/derive";
import { clock } from "@/lib/my";
import { to } from "@/lib/route";
import type { Channel, Video } from "@/lib/shelf-types";

type Found = { videos: Video[]; channels: Record<string, Channel> };
type Choice = { key: string; icon: React.ReactNode; text: string; side: string; run: () => void };

const has = (text: string, words: string[]) => {
  const low = text.toLowerCase();
  return words.every((word) => low.includes(word));
};

/** Search over everything: sections, channels, videos, and what you wrote. */
export function Spotlight({ close, learn }: { close: () => void; learn: (found: Found) => void }) {
  const { shelf, extra, my, channel, video, go, play } = useApp();
  const [text, setText] = useState("");
  const [at, setAt] = useState(0);
  const [far, setFar] = useState<{ query: string; found: Found }>({ query: "", found: { videos: [], channels: {} } });
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const query = text.trim().toLowerCase();
  const words = query.split(/\s+/).filter(Boolean);

  useEffect(() => input.current?.focus(), []);

  // The shelf is searched here at once. The rest of the library is asked for a moment after typing stops.
  useEffect(() => {
    if (query.length < 2) return;
    const stop = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const answer = await fetch(`/api/find?${new URLSearchParams({ q: query })}`, { signal: stop.signal });
        if (answer.ok) setFar({ query, found: (await answer.json()) as Found });
      } catch {
        // Stopped, or no connection: what was found here still shows.
      }
    }, 160);
    return () => {
      stop.abort();
      window.clearTimeout(timer);
    };
  }, [query]);

  const act = (run: () => void) => () => {
    close();
    run();
  };
  const nameOf = new Map(shelf.sections.map((section) => [section.id, section.name]));
  const sections = words.length ? shelf.sections.flatMap((section) => [section, ...(section.parts ?? [])]).filter((section) => has(section.name, words)).slice(0, 4) : pinned(shelf, my).slice(0, 4);
  const channels = words.length ? Object.entries(shelf.channels).filter(([, own]) => has(own.name, words)).sort((a, b) => b[1].count - a[1].count).slice(0, 5) : [];
  const near = words.length
    ? [...extra.fresh, ...Object.values(shelf.videos)]
        .filter((item) => has(`${item.t} ${channel(item.c)?.name ?? ""}`, words))
        .sort((a, b) => Number(b.t.toLowerCase().includes(query)) - Number(a.t.toLowerCase().includes(query)))
        .slice(0, 6)
    : [];
  const known = new Set(near.map((item) => item.v));
  const rest = far.query === query ? far.found.videos.filter((item) => !known.has(item.v)).slice(0, 8 - near.length) : [];
  const notes = words.length ? Object.entries(my.notes).flatMap(([vid, note]) => note.lines.filter((line) => has(line.x, words)).map((line) => ({ vid, line }))).slice(0, 4) : [];

  const groups: [string, Choice[]][] = [
    ["Sections", sections.map((section) => ({ key: addressOf(section), icon: <SectionIcon section={section} />, text: section.name, side: (section.of && nameOf.get(section.of)) || `${section.channels.length} channels`, run: () => go(addressOf(section, section.count ? "videos" : "channels")) }))],
    ["Channels", channels.map(([id, own]) => ({ key: id, icon: <Face id={id} name={own.name} size={28} />, text: own.name, side: own.count ? `${own.count} videos` : "", run: () => go(to.channel(id)) }))],
    [
      "Videos",
      [...near, ...rest].map((item) => ({
        key: item.v,
        icon: <Icon name="play" style={vars({ "--c": "var(--md)" })} />,
        text: item.t,
        side: short(channel(item.c)?.name ?? far.found.channels[item.c]?.name ?? ""),
        run: () => {
          learn(far.found);
          play(item.v);
        },
      })),
    ],
    ["Your notes", notes.map(({ vid, line }, index) => ({ key: `${vid}-${line.s}-${index}`, icon: <Icon name="edit-4-fill" />, text: line.x, side: video(vid) ? clock(line.s) : "", run: () => play(vid, { notes: true }) }))],
  ];
  const shown = groups.filter(([, items]) => items.length);
  const all = shown.flatMap(([, items]) => items);
  const chosen = Math.min(at, Math.max(all.length - 1, 0));
  const move = (by: number) => {
    const next = all.length ? (chosen + by + all.length) % all.length : 0;
    setAt(next);
    list.current?.querySelectorAll("[role=option]")[next]?.scrollIntoView({ block: "nearest" });
  };

  return (
    <>
      <div className="veil" onClick={close} />
      <div className="spot" role="dialog" aria-modal="true" aria-label="Search">
        <label>
          <Icon name="search-2-line" />
          <input
            ref={input}
            value={text}
            placeholder="Search"
            aria-label="Search videos, channels, sections and notes"
            role="combobox"
            aria-expanded={all.length > 0}
            aria-controls="found"
            aria-activedescendant={all.length ? `found-${chosen}` : undefined}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            onChange={(event) => {
              setText(event.target.value);
              setAt(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                move(event.key === "ArrowDown" ? 1 : -1);
              }
              if (event.key === "Enter" && !event.nativeEvent.isComposing && all[chosen]) {
                event.preventDefault();
                act(all[chosen].run)();
              }
              if (event.key === "Tab") event.preventDefault();
            }}
          />
        </label>
        <div ref={list} id="found" role="listbox" aria-label="Results">
          {shown.map(([name, items]) => (
            <div key={name} role="group" aria-label={name}>
              <h4>{name}</h4>
              {items.map((item) => {
                const index = all.indexOf(item);
                return (
                  <div key={item.key} id={`found-${index}`} role="option" aria-selected={index === chosen} onClick={act(item.run)} onMouseMove={() => index !== at && setAt(index)}>
                    {item.icon}
                    <span className="cut">{item.text}</span>
                    <span className="n">{item.side}</span>
                  </div>
                );
              })}
            </div>
          ))}
          {words.length && !all.length ? <p className="note" style={{ padding: "16px 12px" }}>Nothing matches “{text.trim()}”.</p> : null}
        </div>
      </div>
    </>
  );
}
