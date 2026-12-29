"use client";

import type { AnchorHTMLAttributes, CSSProperties, MouseEvent } from "react";

import { useApp, type MenuItem } from "@/components/context";
import { change } from "@/components/use-my";
import { ICONS, type IconName } from "@/lib/icons";
import { sectionAt, startOf } from "@/lib/derive";
import { clock, editList, isSeen, leftOf, markSeen, mins, shownAgain, takeOut, toggled } from "@/lib/my";
import { to } from "@/lib/route";
import type { Channel, Pin, Section, Video } from "@/lib/shelf-types";

export const vars = (values: Record<string, string | number>) => values as CSSProperties;

export function Icon({ name, className, style }: { name: IconName; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden className={className} style={style}>
      <path d={ICONS[name]} />
    </svg>
  );
}

export const SectionIcon = ({ section }: { section: Pick<Section, "icon" | "color"> }) => <Icon name={section.icon in ICONS ? (section.icon as IconName) : "folder-fill"} style={vars({ "--c": `var(--${section.color})` })} />;

/** "Kurzgesagt – In a Nutshell" is "Kurzgesagt" where there is little room. */
export function short(name: string): string {
  const [first] = name.split(/ [|–—-] /);
  return name.length > 20 && first.length >= 3 ? first : name;
}

/** The first letter that is one, for a channel with no picture. */
const letter = (name: string) => (/[\p{L}\p{N}]/u.exec(name)?.[0] ?? name.slice(0, 1)).toUpperCase();

/** A picture that doesn't load makes way for the letter behind it. */
function drop(node: HTMLImageElement | null) {
  if (node?.complete && !node.naturalWidth) node.hidden = true;
}

export function Face({ id, name, size }: { id: string; name: string; size: number }) {
  const { extra } = useApp();
  const picture = extra.faces[id];
  return (
    <span className="face" style={vars({ "--s": `${size}px` })}>
      {letter(name)}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {picture ? <img key={picture} src={picture} alt="" referrerPolicy="no-referrer" ref={drop} onError={(event) => drop(event.currentTarget)} /> : null}
    </span>
  );
}

const FILES = { small: "mqdefault", medium: "hqdefault", large: "maxresdefault" } as const;
export const thumb = (vid: string, size: keyof typeof FILES) => `https://i.ytimg.com/vi/${vid}/${FILES[size]}.jpg`;

/** Older videos have no large picture. YouTube then sends a 120 pixel blank in its place. */
function mend(node: HTMLImageElement | null, vid: string) {
  if (node?.complete && node.naturalWidth > 0 && node.naturalWidth <= 120) node.src = thumb(vid, "medium");
}

export function Pic({ vid, size = "small", className = "", eager = false }: { vid: string; size?: keyof typeof FILES; className?: string; eager?: boolean }) {
  return (
    <span className={`pic ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={vid} src={thumb(vid, size)} alt="" loading={eager ? undefined : "lazy"} decoding="async" ref={size === "large" ? (node) => mend(node, vid) : undefined} onLoad={size === "large" ? (event) => mend(event.currentTarget, vid) : undefined} />
    </span>
  );
}

/** True for a press that should stay in the app, false for one that asks for a new tab or window. */
export const isPlain = (event: MouseEvent) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/** A link inside the app. */
export function A({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const { go } = useApp();
  return (
    <a
      href={href}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || !isPlain(event)) return;
        event.preventDefault();
        go(href);
      }}
      {...rest}
    />
  );
}

/** A video's title as a link that plays it. Its hit area is the whole row around it. */
export function Hit({ video, list, series, notes, pin, children }: { video: Video; list?: string[]; series?: string; notes?: boolean; pin?: Pin; children: React.ReactNode }) {
  const { play, my } = useApp();
  return (
    <a
      className="hit"
      href={to.watch(video.v)}
      onClick={(event) => {
        if (!isPlain(event)) return;
        event.preventDefault();
        play(video.v, { list, series, notes, at: pin && startOf(pin, my), until: pin?.e, from: event.currentTarget.closest("li, .cont") });
      }}
    >
      {children}
    </a>
  );
}

export function By({ video, plain = false }: { video: Video; plain?: boolean }) {
  const { channel, route } = useApp();
  // On a channel's own page every row would say the same.
  if (!plain && route.page === "channel" && route.id === video.c) return null;
  const name = short(channel(video.c)?.name ?? "");
  if (!name) return null;
  return plain ? <span className="by cut">{name}</span> : <A className="by cut" href={to.channel(video.c)}>{name}</A>;
}

/** How long it is, or how much is left. Nothing when that is not known. */
export function Long({ video }: { video: Video }) {
  const { my, extra } = useApp();
  const left = leftOf(my, video.v);
  if (left !== undefined) return <span className="tag">{mins(left)} left</span>;
  const length = video.n ?? extra.lengths[video.v] ?? my.cards[video.v]?.n;
  return length ? <span className="tag">{mins(length)}</span> : null;
}

const dayName = (day: string, now: number) => {
  const date = new Date(`${day}T12:00:00`);
  const days = Math.round((new Date(now).setHours(12, 0, 0, 0) - date.getTime()) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return date.toLocaleDateString("en-US", days < 7 ? { weekday: "long" } : { month: "long", day: "numeric" });
};

/** Which part of the video is meant. */
const Part = ({ pin }: { pin: Pin }) => <span className="tag">{pin.e ? `${clock(pin.s!)} to ${clock(pin.e)}` : `from ${clock(pin.s!)}`}</span>;

export function Meta({ video, day = false, plain = false, by = true, pin, before, after }: { video: Video; day?: boolean; plain?: boolean; by?: boolean; pin?: Pin; before?: React.ReactNode; after?: React.ReactNode }) {
  const { my, now } = useApp();
  return (
    <div className="meta">
      {before}
      {by ? <By video={video} plain={plain} /> : null}
      {after ?? (
        <>
          {pin?.s ? <Part pin={pin} /> : <Long video={video} />}
          {isSeen(my, video.v) ? (
            <span className="tag">
              <Icon name="check-line" />
              Seen
            </span>
          ) : my.queue.includes(video.v) ? (
            <span className="tag">
              <i />
              Queued
            </span>
          ) : null}
          {day && video.d ? <span className="tag">{dayName(video.d, now)}</span> : null}
        </>
      )}
    </div>
  );
}

/** Remembers enough about a video to show it later without asking for it. */
export function keepCard(video: Video, channel: Channel | undefined) {
  const card = { t: video.t, c: video.c, cn: channel?.name ?? video.c, ...(video.n ? { n: video.n } : {}) };
  change((my) => ({ ...my, cards: { ...my.cards, [video.v]: { ...my.cards[video.v], ...card } } }), true);
}

/** What can be done with a video, for the menu behind the three dots. */
export function useVideoMenu(): (video: Video) => MenuItem[] {
  const { my, shelf, channel, go, route, toast, add } = useApp();
  return (video) => {
    const own = channel(video.c);
    const touch = (next: Parameters<typeof change>[0]) => {
      keepCard(video, own);
      change(next);
    };
    const hide = (id: string, name: string) => {
      change((now) => ({ ...now, hidden: { ...now.hidden, [id]: name } }));
      toast(`Hidden: ${name}`, { text: "Undo", run: () => change((now) => shownAgain(now, id)) });
    };
    const seen = isSeen(my, video.v);
    const queued = my.queue.includes(video.v);
    // Beside the video itself there is a Save button, and it is playing already.
    const here = route.page === "watch" && route.vid === video.v;
    // Where this video stands because someone put it there: their own list, or the top of this section.
    const list = route.page === "own" ? my.lists.find((item) => item.id === route.id && item.vids.includes(video.v)) : undefined;
    const puts = route.page === "section" ? Object.keys(my.mine).filter((key) => key.split("/")[0] === route.id && my.mine[key].includes(video.v)) : [];
    return [
      ...(!here && my.queue.length && my.queue[0] !== video.v ? [{ text: "Play next", run: () => touch((now) => ({ ...now, queue: [video.v, ...now.queue.filter((vid) => vid !== video.v)] })) }] : []),
      ...(here ? [] : [{ text: queued ? "Remove from Up next" : "Add to Up next", run: () => touch((now) => ({ ...now, queue: toggled(now.queue, video.v) })) }]),
      { text: my.later.includes(video.v) ? "Remove from Watch later" : "Watch later", run: () => touch((now) => ({ ...now, later: toggled(now.later, video.v, true) })) },
      ...(here ? [] : [{ text: my.saved.includes(video.v) ? "Remove from Saved" : "Save", run: () => touch((now) => ({ ...now, saved: toggled(now.saved, video.v, true) })) }]),
      { text: "Add to a list or section", run: () => add(video.v) },
      ...(list ? [{ text: `Remove from ${list.name}`, run: () => change((now) => editList(now, list.id, (was) => ({ ...was, vids: was.vids.filter((vid) => vid !== video.v) }))) }] : []),
      ...puts.map((key) => ({ text: `Remove from the top of ${sectionAt(shelf.sections, ...(key.split("/") as [string, string?]))?.name}`, run: () => change((now) => takeOut(now, key, video.v)) })),
      "-",
      { text: seen ? "Mark as not seen" : "Mark as seen", run: () => touch((now) => markSeen(now, video.v, !seen, Date.now())) },
      ...(route.page === "channel" || !own ? [] : [{ text: `Open ${short(own.name)}`, run: () => go(to.channel(video.c)) }]),
      "-",
      my.hidden[video.v] === undefined ? { text: "Hide this video", run: () => hide(video.v, video.t) } : { text: "Show this video again", run: () => change((now) => shownAgain(now, video.v)) },
      ...(own && my.hidden[`@${video.c}`] === undefined ? [{ text: `Hide ${short(own.name)}`, run: () => hide(`@${video.c}`, own.name) }] : []),
    ];
  };
}

export function Dots({ video }: { video: Video }) {
  const { menu } = useApp();
  const items = useVideoMenu();
  const label = `More for ${video.t}`;
  return (
    <button type="button" className="dots" aria-label={label} aria-haspopup="menu" onClick={(event) => menu(event.currentTarget, label, items(video))}>
      <Icon name="more-1-fill" />
    </button>
  );
}

export function Row({ video, list, series, day, eager, pin, before }: { video: Video; list?: string[]; series?: string; day?: boolean; eager?: boolean; pin?: Pin; before?: React.ReactNode }) {
  const why = pin?.w ?? video.w;
  return (
    <li>
      <Pic vid={video.v} eager={eager} />
      <div>
        <b className="two">
          <Hit video={video} list={list} series={series} pin={pin}>{pin?.t ?? video.t}</Hit>
        </b>
        {why ? <span className="why two">{why}</span> : null}
        <Meta video={video} day={day} pin={pin} before={before} />
      </div>
      <Dots video={video} />
    </li>
  );
}

export function Card({ video, list, series, day, eager, pin, before }: { video: Video; list?: string[]; series?: string; day?: boolean; eager?: boolean; pin?: Pin; before?: React.ReactNode }) {
  return (
    <li>
      <Pic vid={video.v} size="medium" eager={eager} />
      <b className="three">
        <Hit video={video} list={list} series={series} pin={pin}>{pin?.t ?? video.t}</Hit>
      </b>
      {/* A picture is narrow. Where it is from says more than who made it. */}
      <Meta video={video} day={day} pin={pin} before={before} by={!before} />
      <Dots video={video} />
    </li>
  );
}

export type Look = "list" | "pictures";

export function Videos({ videos, look, day, list, pins }: { videos: Video[]; look: Look; day?: boolean; list?: string[]; pins?: Pin[] }) {
  const order = list ?? videos.map((video) => video.v);
  const Item = look === "list" ? Row : Card;
  return (
    <ul className={look === "list" ? "rows" : "grid"}>
      {videos.map((video, at) => (
        <Item key={video.v} video={video} list={order} day={day} pin={pins?.find((pin) => pin.v === video.v)} eager={at < 6} />
      ))}
    </ul>
  );
}

/** The list or pictures switch. Each page remembers its own. */
export function Looks({ page }: { page: string }) {
  const { my } = useApp();
  const look = my.look[page] ?? "list";
  const set = (next: Look) => change((now) => ({ ...now, look: { ...now.look, [page]: next } }));
  return (
    <div className="seg ic looks" style={vars({ "--i": look === "list" ? 0 : 1 })} role="group" aria-label="Layout">
      <button type="button" aria-pressed={look === "list"} aria-label="List" title="List" onClick={() => set("list")}>
        <Icon name="list-check-line" />
      </button>
      <button type="button" aria-pressed={look === "pictures"} aria-label="Pictures" title="Pictures" onClick={() => set("pictures")}>
        <Icon name="grid-line" />
      </button>
    </div>
  );
}

export const Track = ({ part, whole }: { part: number; whole: number }) => (
  <span className="track">
    <i style={{ width: `${whole ? Math.min(100, (part / whole) * 100) : 0}%` }} />
  </span>
);

export function Nothing({ icon, title, children, action }: { icon: IconName; title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="none">
      <Icon name={icon} />
      <b>{title}</b>
      {children ? <p>{children}</p> : null}
      {action}
    </div>
  );
}

export const videosOf = (count: number) => `${count.toLocaleString("en-US")} ${count === 1 ? "video" : "videos"}`;
