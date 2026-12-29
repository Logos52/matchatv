"use client";

import { useState } from "react";

import { useApp } from "@/components/context";
import { A, Card, Dots, Face, Hit, Icon, Looks, Meta, Nothing, Pic, Row, SectionIcon, short, Track, vars, videosOf, Videos, type Look } from "@/components/parts";
import { UpNext } from "@/components/panel";
import { Nav } from "@/components/side";
import { change } from "@/components/use-my";
import { addressOf, arranged, front, frontOf, pinIn, pinned, pinsFrom, seenOf, startOf, type Order, type Show, type Size } from "@/lib/derive";
import type { IconName } from "@/lib/icons";
import { clock, grouped, history, isSeen, markdown, noted, toggled } from "@/lib/my";
import { player, playerTime } from "@/lib/player-bus";
import { LIST_NAMES, to, type ListId, type Tab } from "@/lib/route";
import type { Detail, Pin, Section, Video } from "@/lib/shelf-types";

const there = <T,>(list: (T | undefined)[]): T[] => list.filter((item): item is T => item !== undefined);

/** One large video, with what is said about it: on Home, and at the top of a section. */
function Lead({ video, pin, list, label, started }: { video: Video; pin?: Pin; list?: string[]; label: string; started?: boolean }) {
  const { play, my } = useApp();
  const at = pin && startOf(pin, my);
  const why = pin?.w ?? video.w;
  return (
    <section className="cont" aria-label={label}>
      <Pic vid={video.v} size="large" eager />
      <div>
        <h2>
          <Hit video={video} list={list} pin={pin}>{pin?.t ?? video.t}</Hit>
        </h2>
        {pin?.t ? <p className="of">From “{video.t}”</p> : null}
        {why ? <p>{why}</p> : null}
        <Meta video={video} pin={pin} />
        <button type="button" className="btn go" onClick={(event) => play(video.v, { list, at, from: event.currentTarget.closest(".cont") })}>
          <Icon name="play" />
          {started ? "Continue" : at ? `Play from ${clock(at)}` : "Play"}
        </button>
      </div>
    </section>
  );
}

export function HomePage() {
  const { my, shelf, extra, day, video } = useApp();
  const { lead: first, started, picks: chosen } = front(shelf, my, day, (vid) => video(vid) !== undefined);
  const lead = first ? video(first) : undefined;
  const top = pinned(shelf, my).find((section) => section.count > 0);
  const picks = chosen.flatMap(({ section, vid }) => {
    const found = video(vid);
    return found ? [{ section, video: found }] : [];
  });
  return (
    <div className="pad home">
      <h1>Home</h1>
      {lead ? (
        <div className="mine">
          <Lead video={lead} pin={!started && top ? pinIn(top, lead.v) : undefined} list={top?.videos} label={started ? "Continue watching" : "Start here"} started={started} />
        </div>
      ) : null}
      {extra.fresh.length ? (
        <>
          <div className="strip">
            <A className="more" href={to.list("new")}>
              <h2>New</h2>
              <Icon name="right-line" />
            </A>
          </div>
          <ul className="grid">
            {extra.fresh.slice(0, 3).map((item) => (
              <Card key={item.v} video={item} list={extra.fresh.map((one) => one.v)} />
            ))}
          </ul>
        </>
      ) : null}
      {picks.length ? (
        <>
          <div className="strip">
            <h2>From your pinned sections</h2>
          </div>
          <ul className="rows mine">
            {picks.map(({ section, video: item }) => (
              <Row
                key={item.v}
                video={item}
                pin={pinIn(section, item.v)}
                list={section.videos}
                before={
                  <A className="from" href={to.section(section.id)}>
                    <SectionIcon section={section} />
                    {section.name}
                  </A>
                }
              />
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

const SHOW: Record<Show, string> = { all: "Everything", new: "Not seen yet", started: "Started", seen: "Seen" };
const SIZE: Record<Size, string> = { any: "Any length", s: "Under 10 min", m: "10 to 30 min", l: "Over 30 min" };
const ORDER: Record<Order, string> = { best: "Best first", short: "Shortest first", az: "A to Z" };
const keys = <K extends string>(names: Record<K, string>) => Object.keys(names) as K[];

type Choice = { show: Show; size: Size; order: Order };

function useArranged(videos: Video[]) {
  const { my, extra } = useApp();
  const [choice, choose] = useState<Choice>({ show: "all", size: "any", order: "best" });
  return { list: arranged(videos, my, extra.lengths, choice), choice, choose };
}

function Sort({ choice, choose }: { choice: Choice; choose: (next: Choice) => void }) {
  const { menu, extra } = useApp();
  const timed = Object.keys(extra.lengths).length > 0;
  const { show, size, order } = choice;
  return (
    <button
      type="button"
      className="plain sort"
      aria-haspopup="menu"
      onClick={(event) =>
        menu(event.currentTarget, "What to show", [
          { head: "Show" },
          ...keys(SHOW).map((key) => ({ text: SHOW[key], on: show === key, run: () => choose({ ...choice, show: key }) })),
          ...(timed ? ["-" as const, { head: "Length" }, ...keys(SIZE).map((key) => ({ text: SIZE[key], on: size === key, run: () => choose({ ...choice, size: key }) }))] : []),
          "-",
          { head: "Order" },
          ...keys(ORDER)
            .filter((key) => timed || key !== "short")
            .map((key) => ({ text: ORDER[key], on: order === key, run: () => choose({ ...choice, order: key }) })),
        ])
      }
    >
      {show !== "all" ? SHOW[show] : size !== "any" ? SIZE[size] : ORDER[order]}
      <Icon name="down-line" />
    </button>
  );
}

const Empty = () => <p className="note">Nothing here with those choices.</p>;

/** The top of a section: one large video, the others beside it. */
function Front({ places, list }: { places: { pin: Pin; video: Video }[]; list: string[] }) {
  const [{ pin, video }, ...others] = places;
  return (
    <div className={others.length > 2 ? "front mine" : "front few mine"}>
      <Lead video={video} pin={pin} list={list} label="First to watch" />
      {others.length ? (
        <ul className="rows">
          {others.map((item) => (
            <Row key={item.video.v} video={item.video} pin={item.pin} list={list} eager />
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** The parts of a divided section, one below the other. The heading leads to a part's own page. */
function Parts({ parts, look, list }: { parts: Section[]; look: Look; list: string[] }) {
  const { video } = useApp();
  return parts.map((part) => (
    <section key={part.id} aria-label={part.name}>
      <div className="strip">
        <A className="more" href={addressOf(part)}>
          <SectionIcon section={part} />
          <h2>{part.name}</h2>
          <Icon name="right-line" />
        </A>
        <p className="sub">{part.about}</p>
      </div>
      <Videos videos={there((part.videos ?? []).slice(0, SOME).map(video))} look={look} list={list} pins={part.front} />
    </section>
  ));
}

function Channels({ ids }: { ids: string[] }) {
  const { channel } = useApp();
  return (
    <ul className="chans">
      {ids.map((id) => {
        const own = channel(id);
        return own ? (
          <li key={id}>
            <Face id={id} name={own.name} size={44} />
            <div>
              <b className="cut">
                <A className="hit" href={to.channel(id)}>{own.name}</A>
              </b>
              <p className="cut">{own.about}</p>
            </div>
            <span className="n">{own.count ? videosOf(own.count) : ""}</span>
          </li>
        ) : null;
      })}
    </ul>
  );
}

/** A part shows this many of its videos on the section's page. All of them are on its own. */
const SOME = 6;
/** A section with fewer videos than this also shows what its channels put out lately. */
const FEW = 12;

/** A section, or one part of a section that is divided. */
export function SectionPage({ section, tab }: { section: Section; tab: Tab }) {
  const { my, play, video, channel, shelf, extra } = useApp();
  const { parts, of } = section;
  const fresh = section.count < FEW && !parts && !of ? extra.fresh.filter((item) => section.channels.includes(item.c)) : [];
  const pool = [...there((section.videos ?? []).map(video)), ...fresh];
  const { list, choice, choose } = useArranged(pool);
  const page = of ? `${of}/${section.id}` : section.id;
  const look = my.look[page] ?? "list";
  const count = section.count + fresh.length;
  const first = list.find((item) => !isSeen(my, item.v)) ?? list[0];
  // Someone who filters or sorts wants the whole list, not a front page.
  const asIs = choice.show === "all" && choice.size === "any" && choice.order === "best";
  const places = asIs ? frontOf(section, my, pool, (id) => Boolean(channel(id)?.broad)).flatMap((pin) => {
    const found = pool.find((item) => item.v === pin.v);
    return found ? [{ pin, video: found }] : [];
  }) : [];
  const divided = asIs ? parts : undefined;
  // What plays next is what stands next on the page.
  const order = divided ? [...new Set([...places.map((place) => place.video.v), ...divided.flatMap((part) => part.videos ?? [])])] : list.map((item) => item.v);
  const below = divided ? [] : list.filter((item) => !places.some((place) => place.pin.v === item.v));
  return (
    <div className="pad">
      <div className="head">
        <SectionIcon section={section} />
        <h1>{section.name}</h1>
        <span className="gap" />
        {tab === "videos" && first && !places.length ? (
          <button type="button" className="btn" onClick={() => play(first.v, { list: order })}>
            <Icon name="play" />
            Play
          </button>
        ) : null}
      </div>
      <p className="sub">{section.about}</p>
      <div className="ctl">
        <div className="seg" style={vars({ "--i": tab === "videos" ? 0 : 1 })}>
          <A href={addressOf(section)} aria-current={tab === "videos" ? "page" : undefined}>
            Videos<span className="n">{count}</span>
          </A>
          <A href={addressOf(section, "channels")} aria-current={tab === "channels" ? "page" : undefined}>
            Channels<span className="n">{section.channels.length}</span>
          </A>
        </div>
        <span className="gap" />
        {tab === "videos" && count ? (
          <>
            <Sort choice={choice} choose={choose} />
            <Looks page={page} />
          </>
        ) : null}
      </div>
      {tab === "channels" ? (
        parts ? (
          [{ id: "", name: "All parts", channels: section.channels.filter((id) => !parts.some((part) => part.channels.includes(id))) }, ...parts].map((group) =>
            group.channels.length ? (
              <section key={group.id} aria-label={group.name}>
                <div className="strip">
                  <h2>{group.name}</h2>
                </div>
                <Channels ids={group.channels} />
              </section>
            ) : null,
          )
        ) : (
          <Channels ids={section.channels} />
        )
      ) : list.length ? (
        <>
          {places.length ? <Front places={places} list={order} /> : null}
          {divided ? <Parts parts={divided} look={look} list={order} /> : null}
          {places.length && below.length ? (
            <div className="strip">
              <h2>More videos</h2>
            </div>
          ) : null}
          {below.length ? <Videos videos={below} look={look} list={order} day={fresh.length > 0} /> : null}
        </>
      ) : section.count ? (
        section.videos && shelf.whole ? <Empty /> : null
      ) : (
        <Nothing icon="folder-fill" title="No videos picked yet" action={<A className="btn" href={addressOf(section, "channels")}>See its channels</A>}>
          This section has its channels, and videos join as they are picked.
        </Nothing>
      )}
    </div>
  );
}

export function ChannelPage({ id }: { id: string }) {
  const { my, play, video, channel, extra, menu, shelf } = useApp();
  const own = channel(id);
  const fresh = extra.fresh.filter((item) => item.c === id);
  const pool = [...fresh, ...there((own?.videos ?? []).map(video))];
  const { list, choice, choose } = useArranged(pool);
  if (!own) return <Nothing icon="folder-fill" title="Channel not found">It isn’t one of the channels on Matcha TV.</Nothing>;
  const look = my.look[`@${id}`] ?? "list";
  const subscribed = my.subs.includes(id);
  const seen = Math.min(seenOf(my, id), own.count);
  const asIs = choice.show === "all" && choice.size === "any" && choice.order === "best";
  // On top: what was pinned from this channel, or its best one that was not seen.
  const pins = pinsFrom(shelf, id);
  const places: { pin: Pin; video: Video }[] = asIs
    ? (pins.length ? pins : pool.filter((item) => !isSeen(my, item.v)).slice(0, 1).map(({ v }) => ({ v }))).flatMap((pin) => {
        const found = pool.find((item) => item.v === pin.v);
        return found ? [{ pin, video: found }] : [];
      })
    : [];
  const first = list.find((item) => !isSeen(my, item.v)) ?? list[0];
  const order = list.map((item) => item.v);
  const below = list.filter((item) => !places.some((place) => place.pin.v === item.v));
  const page = own.handle ? `https://www.youtube.com/@${own.handle}` : `https://www.youtube.com/results?${new URLSearchParams({ search_query: own.name })}`;
  return (
    <div className="pad">
      <div className="chan">
        <Face id={id} name={own.name} size={104} />
        <div>
          <h1>{own.name}</h1>
          {own.about ? <p>{own.about}</p> : null}
          <div className="acts">
            {/* The video on top has a Play button of its own. */}
            {first && !places.length ? (
              <button type="button" className="btn go" onClick={() => play(first.v, { list: order })}>
                <Icon name="play" />
                Play
              </button>
            ) : null}
            <button type="button" className="btn mine" aria-pressed={subscribed} onClick={() => change((now) => ({ ...now, subs: toggled(now.subs, id) }))}>
              {subscribed ? <Icon name="check-line" /> : null}
              {subscribed ? "Subscribed" : "Subscribe"}
            </button>
            <button type="button" className="btn round" aria-label="More" aria-haspopup="menu" onClick={(event) => menu(event.currentTarget, "More", [{ text: "Open on YouTube", run: () => window.open(page, "_blank", "noopener") }])}>
              <Icon name="more-1-fill" />
            </button>
            {own.count && seen ? (
              <div className="meter">
                <span className="n">{seen} of {own.count} seen</span>
                <Track part={seen} whole={own.count} />
              </div>
            ) : null}
          </div>
        </div>
      </div>
      {own.count || fresh.length ? (
        <>
          <div className="ctl" style={{ marginTop: 32 }}>
            <h2>
              Videos <span className="n">{own.count + fresh.length}</span>
            </h2>
            <span className="gap" />
            <Sort choice={choice} choose={choose} />
            <Looks page={`@${id}`} />
          </div>
          {places.length ? <Front places={places} list={order} /> : null}
          {below.length ? <Videos videos={below} look={look} day /> : list.length ? null : own.videos ? <Empty /> : null}
        </>
      ) : (
        <Nothing icon="playlist-fill" title="No videos picked yet" action={<a className="btn" href={page} target="_blank" rel="noreferrer">Open on YouTube</a>}>
          Nobody has picked a video from this channel yet.
        </Nothing>
      )}
    </div>
  );
}

const WHEN_EMPTY: Record<ListId, { icon: IconName; title: string; text: string }> = {
  new: { icon: "inbox-fill", title: "Nothing new", text: "New videos from the channels show up here on their own." },
  later: { icon: "time-fill", title: "Nothing to watch later", text: "Point at a video, press the three dots, and choose Watch later." },
  saved: { icon: "bookmark-fill", title: "Nothing saved yet", text: "Press Save under a video you want to keep." },
  notes: { icon: "edit-4-fill", title: "No notes yet", text: "Open a video, choose Notes and write. Each line keeps its moment in the video." },
  watched: { icon: "history-anticlockwise-fill", title: "Nothing watched yet", text: "Videos you watch show up here." },
};

function NoteRow({ item }: { item: Video }) {
  const { my } = useApp();
  const lines = my.notes[item.v]?.lines ?? [];
  return (
    <li>
      <Pic vid={item.v} />
      <div>
        <b className="two">
          <Hit video={item} notes>{item.t}</Hit>
        </b>
        <span className="said two">{lines.map((line) => line.x).join(" ")}</span>
        <Meta video={item} after={<span className="tag">{lines.length === 1 ? "1 note" : `${lines.length} notes`}</span>} />
      </div>
      <Dots video={item} />
    </li>
  );
}

export function ListPage({ id }: { id: ListId }) {
  const { my, extra, video, now, menu, copy, live } = useApp();
  const [mine, setMine] = useState(false);
  const { icon, title, text } = WHEN_EMPTY[id];
  const look = my.look[id] ?? "list";
  const followed = my.subs.length > 0 && extra.fresh.some((item) => my.subs.includes(item.c));
  const groups: [string, Video[]][] = (() => {
    if (id === "new") {
      const list = mine && followed ? extra.fresh.filter((item) => my.subs.includes(item.c)) : extra.fresh;
      return grouped(list.map((item) => [item.v, new Date(`${item.d}T12:00:00`).getTime()]), now).map(([name, vids]) => [name, there(vids.map(video))]);
    }
    if (id === "later") return [["", there(my.later.map(video))]];
    if (id === "saved") return [["", there(my.saved.map(video))]];
    return grouped(id === "notes" ? noted(my) : history(my), now).map(([name, vids]) => [name, there(vids.map(video))]);
  })();
  const full = groups.filter(([, list]) => list.length);
  const all = () => noted(my).flatMap(([vid]) => (my.cards[vid] ? [markdown(vid, my.cards[vid], my.notes[vid])] : [])).join("\n");
  return (
    <div className="pad">
      <div className="head">
        <Icon name={icon} className="m" />
        <h1>{LIST_NAMES[id]}</h1>
        <span className="gap" />
        {!full.length ? null : id === "notes" ? (
          <button type="button" className="btn round" aria-label="More" aria-haspopup="menu" onClick={(event) => menu(event.currentTarget, "All notes", [{ text: "Copy all as Markdown", run: () => copy(all(), "Copied. Paste it into your notes app") }])}>
            <Icon name="more-1-fill" />
          </button>
        ) : (
          <>
            {id === "new" && followed ? (
              <div className="seg" style={vars({ "--i": mine ? 1 : 0 })} role="group" aria-label="Which channels">
                <button type="button" aria-pressed={!mine} onClick={() => setMine(false)}>All</button>
                <button type="button" aria-pressed={mine} onClick={() => setMine(true)}>Subscribed</button>
              </div>
            ) : null}
            <Looks page={id} />
          </>
        )}
      </div>
      {full.length ? (
        full.map(([name, list]) => (
          <section key={name} aria-label={name || undefined}>
            {name ? <h2 className="day">{name}</h2> : <div style={{ height: 12 }} />}
            {id === "notes" ? (
              <ul className="rows">
                {list.map((item) => (
                  <NoteRow key={item.v} item={item} />
                ))}
              </ul>
            ) : (
              <Videos videos={list} look={look} day={id === "new"} list={full.flatMap(([, some]) => some.map((item) => item.v))} />
            )}
          </section>
        ))
      ) : live ? (
        <Nothing icon={icon} title={title}>{text}</Nothing>
      ) : null}
    </div>
  );
}

/** What a video is about, and the moments worth jumping to. */
const About = ({ detail: { about, moments } }: { detail: Detail }) => (
  <>
    {about ? (
      <div>
        <h2>What it’s about</h2>
        <p>{about}</p>
      </div>
    ) : null}
    {moments?.length ? (
      <div>
        <h2>Worth jumping to</h2>
        <ul className="jumps">
          {moments.map(({ at, label }) => (
            <li key={at}>
              <button
                type="button"
                onClick={() => {
                  player.seek(at);
                  player.play();
                }}
              >
                <time>{clock(at)}</time>
                <span>{label}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    ) : null}
  </>
);

export function WatchPage({ vid, next }: { vid: string; next: string | undefined }) {
  const { my, video, channel, detail, play, menu, copy } = useApp();
  const item = video(vid);
  if (!item) return <Nothing icon="playlist-fill" title="This video isn’t on Matcha TV" action={<a className="btn" href={`https://www.youtube.com/watch?v=${vid}`} target="_blank" rel="noreferrer">Open on YouTube</a>} />;
  const own = channel(item.c);
  const seen = Math.min(seenOf(my, item.c), own?.count ?? 0);
  const saved = my.saved.includes(vid);
  const more = detail(vid);
  const share = (anchor: HTMLElement) => {
    const link = `https://youtu.be/${vid}`;
    const seconds = Math.floor(playerTime());
    menu(anchor, "Share", [
      { text: "Copy link", run: () => copy(link, "Link copied") },
      ...(seconds > 0 ? [{ text: `Copy link at ${clock(seconds)}`, run: () => copy(`${link}?t=${seconds}`, `Link copied. It starts at ${clock(seconds)}`) }] : []),
      "-",
      { text: "Open on YouTube", run: () => window.open(`${link}${seconds ? `?t=${seconds}` : ""}`, "_blank", "noopener") },
    ]);
  };
  return (
    <div className="stage">
      <Pic vid={vid} size="large" className="player" eager />
      <div className="below">
        <div>
          <h1>{item.t}</h1>
          <div className="who">
            <A href={to.channel(item.c)}>
              <Face id={item.c} name={own?.name ?? "?"} size={38} />
              <span>
                <b>{short(own?.name ?? "")}</b>
                {own?.count ? <span className="n">{seen ? `${seen} of ${own.count} seen` : videosOf(own.count)}</span> : null}
              </span>
            </A>
            <span className="gap" />
            <button type="button" className="btn" aria-pressed={saved} onClick={() => change((now) => ({ ...now, saved: toggled(now.saved, vid, true) }))}>
              <Icon name={saved ? "bookmark-fill" : "bookmark-line"} />
              {saved ? "Saved" : "Save"}
            </button>
            <button type="button" className="btn" aria-haspopup="menu" onClick={(event) => share(event.currentTarget)}>
              <Icon name="share-forward-line" />
              Share
            </button>
            {next ? (
              <button type="button" className="btn" onClick={() => play(next)}>
                <Icon name="next" />
                Next
              </button>
            ) : null}
          </div>
          {item.w || more?.about || more?.moments ? (
            <div className="words">
              {item.w ? (
                <div>
                  <h2>Why it’s worth watching</h2>
                  <p>{item.w}</p>
                </div>
              ) : null}
              {more?.fold ? (
                <details>
                  <summary>Show what it’s about</summary>
                  <About detail={more} />
                </details>
              ) : more ? (
                <About detail={more} />
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export const SectionsPage = () => (
  <div className="pad">
    <h1>Sections</h1>
    <Nav phone />
  </div>
);

export const NextPage = () => (
  <div className="pad">
    <h1>Up next</h1>
    <UpNext />
  </div>
);

const KEYS: [string, string][] = [
  ["⌘K or /", "Search"],
  ["Space or K", "Play or pause"],
  ["J and L", "Back and forward 10 seconds"],
  ["← and →", "Back and forward 5 seconds"],
  ["0 to 9", "Jump to a part of the video"],
  ["N", "Write a note at this moment"],
  ["Shift N", "Next video"],
  ["M", "Sound off or on"],
  ["F", "Full screen"],
  ["Esc", "Back to the list. The video keeps playing"],
];

const Out = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer">{children}</a>
);

export function AboutPage() {
  const { shelf } = useApp();
  return (
    <div className="pad">
      <h1>About Matcha TV</h1>
      <div className="text" style={{ marginTop: 12 }}>
        <p>
          A quiet way to watch YouTube. {new Set(shelf.sections.flatMap((section) => section.channels)).size} channels are sorted into {shelf.sections.length} sections, and a line under each video says why it’s worth your time. You can take notes while you watch, and each line keeps its moment.
        </p>
        <h2>Where the videos come from</h2>
        <p>
          The sections and channels are picked by hand. Most videos in them, and most of the lines about them, come from <Out href="https://hackertube.org">HackerTube</Out> by Andrej Karpathy, a library of the videos Hacker News readers recommend. It is shared under the <Out href="https://opendatacommons.org/licenses/by/1-0/">Open Data Commons Attribution License</Out>.
        </p>
        <h2>Your notes and lists</h2>
        <p>They stay in this browser. There are no accounts, and Matcha TV doesn’t collect them. Clearing your browser’s data removes them too, so save a backup from Settings now and then.</p>
        <h2>YouTube</h2>
        <p>
          Every video plays in YouTube’s own player, with its ads. Matcha TV uses YouTube’s services. By watching here you agree to <Out href="https://www.youtube.com/t/terms">YouTube’s Terms of Service</Out>, and <Out href="https://policies.google.com/privacy">Google’s Privacy Policy</Out> covers what YouTube collects.
        </p>
        <h2>Keys</h2>
        <dl className="keys">
          {KEYS.map(([key, text]) => (
            <div key={key} style={{ display: "contents" }}>
              <dt>{key}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
        <h2>Made with</h2>
        <p>
          The code is <Out href="https://github.com/Logos52/matchatv">open source</Out>. It began as <Out href="https://github.com/Justmalhar/HTube">HTube</Out> by Malhar Ujawane. The icons are <Out href="https://www.mingcute.com">MingCute</Out>. Matcha TV isn’t made or endorsed by YouTube, Google, Hacker News, or any channel shown here.
        </p>
      </div>
    </div>
  );
}
