"use client";

import { useEffect, useState } from "react";

import { useApp } from "@/components/context";
import { Palette, type Choice } from "@/components/palette";
import { Face, Icon, keepCard, SectionIcon, short, vars } from "@/components/parts";
import { addressOf, pinned } from "@/lib/derive";
import { fit } from "@/lib/match";
import { clock } from "@/lib/my";
import { linkIn, to } from "@/lib/route";
import type { Channel, Video } from "@/lib/shelf-types";

export type Found = { videos: Video[]; channels: Record<string, Channel> };
/** What a pasted link leads to. `kept`: a channel that is left out of the whole site. */
type Linked = { vid: string; video?: Video; channel?: Channel; kept?: string };

const has = (text: string, words: string[]) => {
  const low = text.toLowerCase();
  return words.every((word) => low.includes(word));
};

const play = <Icon name="play" style={vars({ "--c": "var(--md)" })} />;

/** Search over everything: sections, channels, videos, and what you wrote. A YouTube link opens its video here. */
export function Spotlight({ close, learn }: { close: () => void; learn: (found: Found) => void }) {
  const app = useApp();
  const { shelf, extra, my, channel, video, go } = app;
  const [text, setText] = useState("");
  const [far, setFar] = useState<{ query: string; found: Found }>({ query: "", found: { videos: [], channels: {} } });
  const [linked, setLinked] = useState<Linked | null>(null);
  const query = text.trim().toLowerCase();
  const words = query.split(/\s+/).filter(Boolean);
  const link = linkIn(text);
  const linkVid = link?.vid;

  // The shelf is searched here at once. The rest of the library is asked for a moment after typing stops.
  useEffect(() => {
    if (query.length < 2) return;
    const stop = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        if (linkVid) {
          const answer = await fetch(`/api/any/${linkVid}`, { signal: stop.signal });
          return setLinked({ vid: linkVid, ...(answer.ok ? ((await answer.json()) as Omit<Linked, "vid">) : {}) });
        }
        const answer = await fetch(`/api/find?${new URLSearchParams({ q: query })}`, { signal: stop.signal });
        if (answer.ok) setFar({ query, found: (await answer.json()) as Found });
      } catch {
        // Stopped, or no connection: what was found here still shows.
      }
    }, linkVid ? 0 : 160);
    return () => {
      stop.abort();
      window.clearTimeout(timer);
    };
  }, [query, linkVid]);

  const fromLink = (): Choice[] => {
    if (!link) return [];
    const found = linked?.vid === link.vid ? linked : undefined;
    const known = video(link.vid) ?? found?.video;
    if (known) {
      const own = channel(known.c) ?? found?.channel;
      return [
        {
          key: link.vid,
          icon: play,
          text: known.t,
          side: short(own?.name ?? ""),
          run: () => {
            learn({ videos: [known], channels: own ? { [known.c]: own } : {} });
            keepCard(known, own);
            app.play(link.vid, { at: link.at });
          },
        },
      ];
    }
    const say = !found ? "Looking it up" : found.kept ? `${found.kept} is left out of Matcha TV` : "YouTube doesn’t let this one play here";
    return [{ key: "link", icon: <Icon name="information-fill" />, text: say }];
  };

  const nameOf = new Map(shelf.sections.map((section) => [section.id, section.name]));
  const sections = words.length ? shelf.sections.flatMap((section) => [section, ...(section.parts ?? [])]).filter((section) => has(section.name, words)).slice(0, 4) : pinned(shelf, my).slice(0, 4);
  const lists = words.length ? my.lists.filter((list) => has(list.name, words)).slice(0, 3) : [];
  const channels = words.length ? Object.entries(shelf.channels).filter(([, own]) => has(own.name, words)).sort((a, b) => b[1].count - a[1].count).slice(0, 5) : [];
  const near = words.length
    ? [...extra.fresh, ...Object.values(shelf.videos)]
        .map((item) => ({ item, rank: fit(query, item.t, channel(item.c)?.name ?? "") }))
        .filter(({ rank }) => rank)
        .sort((a, b) => b.rank - a.rank)
        .slice(0, 6)
        .map(({ item }) => item)
    : [];
  const known = new Set(near.map((item) => item.v));
  const rest = far.query === query ? far.found.videos.filter((item) => !known.has(item.v)).slice(0, 8 - near.length) : [];
  const notes = words.length ? Object.entries(my.notes).flatMap(([vid, note]) => note.lines.filter((line) => has(line.x, words)).map((line) => ({ vid, line }))).slice(0, 4) : [];

  const groups: [string, Choice[]][] = link
    ? [["From YouTube", fromLink()]]
    : [
        ["Sections", sections.map((section) => ({ key: addressOf(section), icon: <SectionIcon section={section} />, text: section.name, side: (section.of && nameOf.get(section.of)) || `${section.channels.length} channels`, run: () => go(addressOf(section, section.count ? "videos" : "channels")) }))],
        ["Your lists", lists.map((list) => ({ key: list.id, icon: <Icon name="bookmarks-fill" />, text: list.name, side: `${list.vids.length} videos`, run: () => go(to.own(list.id)) }))],
        ["Channels", channels.map(([id, own]) => ({ key: id, icon: <Face id={id} name={own.name} size={28} />, text: own.name, side: own.count ? `${own.count} videos` : "", run: () => go(to.channel(id)) }))],
        [
          "Videos",
          [...near, ...rest].map((item) => ({
            key: item.v,
            icon: play,
            text: item.t,
            side: short(channel(item.c)?.name ?? far.found.channels[item.c]?.name ?? ""),
            run: () => {
              learn(far.found);
              app.play(item.v);
            },
          })),
        ],
        ["", query.length > 1 && near.length + rest.length ? [{ key: "all", icon: <Icon name="search-2-line" />, text: `All results for “${text.trim()}”`, run: () => go(to.search(text.trim())) }] : []],
        ["Your notes", notes.map(({ vid, line }, index) => ({ key: `${vid}-${line.s}-${index}`, icon: <Icon name="edit-4-fill" />, text: line.x, side: video(vid) ? clock(line.s) : "", run: () => app.play(vid, { notes: true }) }))],
      ];
  return <Palette icon="search-2-line" label="Search videos, channels, sections and notes" hint="Search, or paste a YouTube link" text={text} write={setText} groups={groups} none={`Nothing matches “${text.trim()}”.`} close={close} />;
}
