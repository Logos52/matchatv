"use client";

import { useState } from "react";

import { Empty, Sort, useArranged } from "@/components/arrange";
import { useApp } from "@/components/context";
import { A, Card, Dots, Face, Hit, Icon, Looks, Meta, Nothing, Pic, Row, SectionIcon, short, Track, useVideoMenu, vars, videosOf, Videos, type Look } from "@/components/parts";
import { UpNext } from "@/components/panel";
import { Nav } from "@/components/side";
import { change } from "@/components/use-my";
import { addressOf, freshFirst, front, frontOf, pinIn, pinned, pinsFrom, seenOf, seriesOf, startOf } from "@/lib/derive";
import type { IconName } from "@/lib/icons";
import { clock, grouped, history, isSeen, markdown, noted, shownAgain, toggled, underway } from "@/lib/my";
import { player, playerTime } from "@/lib/player-bus";
import { LIST_NAMES, to, type ListId, type Tab } from "@/lib/route";
import type { Bit, Detail, Moment, Pin, Said, Section, Study, Video } from "@/lib/shelf-types";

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
        <button type="button" className="btn go" onClick={(event) => play(video.v, { list, at, until: pin?.e, from: event.currentTarget.closest(".cont") })}>
          <Icon name="play" />
          {started ? "Continue" : at ? `Play from ${clock(at)}` : "Play"}
        </button>
      </div>
    </section>
  );
}

/** A heading that leads somewhere, with what is under it. */
function Strip({ href, name, about, className, children }: { href?: string; name: string; about?: string; className?: string; children: React.ReactNode }) {
  return (
    <section aria-label={name} className={className}>
      <div className="strip">
        {href ? (
          <A className="more" href={href}>
            <h2>{name}</h2>
            <Icon name="right-line" />
          </A>
        ) : (
          <h2>{name}</h2>
        )}
        {about ? <p className="sub">{about}</p> : null}
      </div>
      {children}
    </section>
  );
}

const From = ({ section }: { section: Section }) => (
  <A className="from" href={to.section(section.id)}>
    <SectionIcon section={section} />
    <span className="cut">{section.name}</span>
  </A>
);

/** How many pictures stand in a row on Home. */
const ROW = 3;

export function HomePage() {
  const { my, shelf, extra, day, video, sheet } = useApp();
  const { lead: first, started, picks, more } = front(shelf, my, day, (vid) => video(vid) !== undefined);
  const lead = first ? video(first) : undefined;
  const top = pinned(shelf, my).find((section) => section.count > 0);
  const find = (list: { section: Section; vid: string }[]) =>
    list.flatMap(({ section, vid }) => {
      const found = video(vid);
      return found ? [{ section, video: found }] : [];
    });
  // The one on top is the last one watched. These are the ones before it.
  const half = there(underway(my).filter((vid) => vid !== first).map(video));
  const fresh = freshFirst(shelf, my, extra.fresh.filter((item) => !isSeen(my, item.v)));
  const series = seriesOf(shelf, my, day);
  const next = (sheet?.videos ?? []).filter((item) => series?.videos.includes(item.v) && !isSeen(my, item.v));
  const seen = series?.videos.filter((vid) => isSeen(my, vid)).length;
  return (
    <div className="pad home">
      <h1>Home</h1>
      {lead ? (
        <div className="mine">
          <Lead video={lead} pin={!started && top ? pinIn(top, lead.v) : undefined} list={top?.videos} label={started ? "Continue watching" : "Start here"} started={started} />
        </div>
      ) : null}
      {half.length ? (
        <Strip name="Also half watched" href={half.length > ROW ? to.list("watched") : undefined}>
          <ul className="grid">
            {half.slice(0, ROW).map((item) => (
              <Card key={item.v} video={item} />
            ))}
          </ul>
        </Strip>
      ) : null}
      {fresh.length ? (
        <Strip name="New" href={to.list("new")}>
          <ul className="grid mine">
            {fresh.slice(0, ROW).map((item) => (
              <Card key={item.v} video={item} list={fresh.map((one) => one.v)} />
            ))}
          </ul>
        </Strip>
      ) : null}
      {picks.length ? (
        <Strip name="From your pinned sections">
          <ul className="rows mine">
            {find(picks).map(({ section, video: item }) => (
              <Row key={item.v} video={item} pin={pinIn(section, item.v)} list={section.videos} before={<From section={section} />} />
            ))}
          </ul>
        </Strip>
      ) : null}
      {series && next.length ? (
        <Strip name={seen ? `${series.name}, ${seen} of ${series.videos.length} seen` : `Series: ${series.name}`} about={series.about} href={to.series(series.id)} className="mine">
          <ul className="grid">
            {next.slice(0, ROW).map((item) => (
              <Card key={item.v} video={item} list={series.videos} series={series.id} />
            ))}
          </ul>
        </Strip>
      ) : null}
      {more.length ? (
        <Strip name="From other sections">
          <ul className="grid mine">
            {find(more).map(({ section, video: item }) => (
              <Card key={item.v} video={item} pin={pinIn(section, item.v)} list={section.videos} before={<From section={section} />} />
            ))}
          </ul>
        </Strip>
      ) : null}
    </div>
  );
}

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
  const { list, choice, choose, asIs } = useArranged(pool);
  const page = of ? `${of}/${section.id}` : section.id;
  const look = my.look[page] ?? "list";
  const count = section.count + fresh.length;
  const first = list.find((item) => !isSeen(my, item.v)) ?? list[0];
  // Someone who filters or sorts wants the whole list, not a front page.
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
  const { my, play, video, channel, extra, menu, shelf, sheet } = useApp();
  const own = channel(id);
  // What the channel put out last. Known only with a YouTube key.
  const latest = sheet?.videos.length ? sheet.videos : extra.fresh.filter((item) => item.c === id);
  const picked = own ? own.count > 0 : false;
  const pool = picked ? there((own?.videos ?? []).map(video)) : latest;
  const { list, choice, choose, asIs } = useArranged(pool);
  if (!own) return <Nothing icon="folder-fill" title="Channel not found">It isn’t one of the channels on Matcha TV.</Nothing>;
  const look = my.look[`@${id}`] ?? "list";
  const subscribed = my.subs.includes(id);
  const seen = Math.min(seenOf(my, id), own.count);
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
      {picked || latest.length ? (
        <>
          <div className="ctl" style={{ marginTop: 32 }}>
            <h2>
              {picked ? "Videos" : "Latest uploads"} <span className="n">{picked ? own.count : latest.length}</span>
            </h2>
            <span className="gap" />
            <Sort choice={choice} choose={choose} />
            <Looks page={`@${id}`} />
          </div>
          {places.length ? <Front places={places} list={order} /> : null}
          {picked && latest.length && asIs ? (
            <>
              <Strip name="Latest uploads" className="wide">
                <ul className="grid one">
                  {latest.slice(0, 6).map((item) => (
                    <Card key={item.v} video={item} list={latest.map((one) => one.v)} day />
                  ))}
                </ul>
              </Strip>
              {below.length ? (
                <div className="strip">
                  <h2>More videos</h2>
                </div>
              ) : null}
            </>
          ) : null}
          {below.length ? <Videos videos={below} look={look} list={order} day /> : list.length ? null : own.videos ? <Empty /> : null}
        </>
      ) : shelf.channels[id] || own.videos ? (
        <Nothing icon="playlist-fill" title="No videos picked yet" action={<a className="btn" href={page} target="_blank" rel="noreferrer">Open on YouTube</a>}>
          Nobody has picked a video from this channel yet.
        </Nothing>
      ) : null}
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

/** Goes to a moment in the video and plays from there. */
const jump = (at: number) => {
  player.seek(at);
  player.play();
};

const Jumps = ({ moments }: { moments: Moment[] }) => (
  <ul className="jumps">
    {moments.map(({ at, label }) => (
      <li key={at}>
        <button type="button" onClick={() => jump(at)}>
          <time>{clock(at)}</time>
          <span>{label}</span>
        </button>
      </li>
    ))}
  </ul>
);

/** What someone wrote about the video, with a way to where they wrote it. */
const Quote = ({ said }: { said: Said }) => (
  <figure className="quote">
    <blockquote>“{said.x.replace(/^["“]+|["”]+$/g, "")}”</blockquote>
    <figcaption>
      {said.id ? (
        <a href={`https://news.ycombinator.com/item?id=${said.id}`} target="_blank" rel="noreferrer">
          On Hacker News{said.year ? `, ${said.year}` : ""}
        </a>
      ) : (
        `On Hacker News${said.year ? `, ${said.year}` : ""}`
      )}
    </figcaption>
  </figure>
);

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
        <Jumps moments={moments} />
      </div>
    ) : null}
  </>
);

function Bits({ bits }: { bits: Bit[] }) {
  return bits.map((bit, at) =>
    typeof bit === "string" ? (
      bit
    ) : "b" in bit ? (
      <b key={at}>{bit.b}</b>
    ) : "at" in bit ? (
      <button key={at} type="button" onClick={() => jump(bit.at)}>{bit.x}</button>
    ) : (
      <a key={at} href={bit.href} target="_blank" rel="noreferrer">{bit.x}</a>
    ),
  );
}

/** Notes to study a video by, folded until someone wants them. Where the player stays in place, what was opened moves up to it. */
const StudyNotes = ({ study }: { study: Study }) => (
  <details
    className="study"
    onToggle={(event) => {
      if (event.currentTarget.open && window.matchMedia("(min-width: 981px)").matches) event.currentTarget.scrollIntoView({ block: "start" });
    }}
  >
    <summary>
      Study notes <span className="n">{study.mins} min read</span>
      <Icon name="down-line" />
    </summary>
    <div className="text">
      {study.blocks.map((block, at) => {
        if ("h" in block) return <h2 key={at}>{block.h}</h2>;
        if ("p" in block)
          return (
            <p key={at}>
              <Bits bits={block.p} />
            </p>
          );
        if ("ul" in block) {
          // A list of moments looks like the one above it.
          const moments = block.ul.flatMap(([first, ...rest]) => (typeof first === "object" && "at" in first ? [{ at: first.at, label: rest.map((bit) => (typeof bit === "string" ? bit : "b" in bit ? bit.b : bit.x)).join("").trim() }] : []));
          if (moments.length === block.ul.length) return <Jumps key={at} moments={moments} />;
          return (
            <ul key={at}>
              {block.ul.map((bits, line) => (
                <li key={line}>
                  <Bits bits={bits} />
                </li>
              ))}
            </ul>
          );
        }
        return (
          <figure key={at}>
            {(["light", "dark"] as const).map((mode) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={mode} className={`on-${mode}`} src={`/notes/${block.fig}.${mode}.svg`} alt={block.alt} loading="lazy" />
            ))}
            {block.cap ? <figcaption>{block.cap}</figcaption> : null}
          </figure>
        );
      })}
    </div>
  </details>
);

export function WatchPage({ vid, next }: { vid: string; next: string | undefined }) {
  const { my, video, channel, detail, play, menu, copy, live } = useApp();
  const items = useVideoMenu();
  const item = video(vid);
  // It can be one of their own. That is known a moment after the page is here.
  if (!item && !live) return null;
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
            <button type="button" className="btn round" aria-label="More for this video" title="More" aria-haspopup="menu" onClick={(event) => menu(event.currentTarget, "More for this video", items(item))}>
              <Icon name="more-1-fill" />
            </button>
          </div>
          {item.w || more?.said || more?.about || more?.moments ? (
            <div className="words">
              {item.w || more?.said ? (
                <div>
                  {item.w ? (
                    <>
                      <h2>Why it’s worth watching</h2>
                      <p>{item.w}</p>
                    </>
                  ) : null}
                  {more?.said ? <Quote said={more.said} /> : null}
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
          {more?.study ? <StudyNotes study={more.study} /> : null}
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

/** What someone hid, each with a way to bring it back. */
export function HiddenPage() {
  const { my, live } = useApp();
  const all = Object.entries(my.hidden).reverse();
  return (
    <div className="pad">
      <h1>Hidden</h1>
      {all.length ? (
        <>
          <p className="sub">These don’t show up in sections, on Home or in Explore.</p>
          <ul className="chans kept">
            {all.map(([id, name]) => (
              <li key={id}>
                {id.startsWith("@") ? <Face id={id.slice(1)} name={name} size={44} /> : <Pic vid={id} />}
                <div>
                  <b className="two">{name}</b>
                  <p>{id.startsWith("@") ? "Channel" : "Video"}</p>
                </div>
                <button type="button" className="btn" onClick={() => change((now) => shownAgain(now, id))}>Show again</button>
              </li>
            ))}
          </ul>
        </>
      ) : live ? (
        <Nothing icon="eye-close-fill" title="Nothing hidden">Point at a video, press the three dots, and choose Hide this video.</Nothing>
      ) : null}
    </div>
  );
}

/** The same keys as on YouTube, and N for a note. */
const KEYS: [string, string][] = [
  ["Space or K", "Play or pause"],
  ["Space, held", "Twice the speed"],
  ["J and L", "10 seconds back or on"],
  ["← and →", "5 seconds back or on"],
  ["0 to 9", "To 0 or up to 90 percent"],
  ["Home, End", "To the start or the end"],
  ["⌥ ← and →", "Chapter before or after"],
  [", and .", "One picture, while paused"],
  ["< and >", "Slower or faster"],
  ["↑ and ↓", "Louder or quieter"],
  ["M", "Sound off or on"],
  ["C", "Captions on or off"],
  ["+ and −", "Caption size"],
  ["T", "Theater mode"],
  ["F", "Full screen"],
  ["I", "Miniplayer, and back"],
  ["Shift N", "Next video"],
  ["Shift P", "Previous video"],
  ["N", "Write a note"],
  ["⌘K or /", "Search"],
  ["Esc", "Back to the list"],
  ["?", "These keys"],
];

export const Keys = () => (
  <dl className="keys">
    {KEYS.map(([key, what]) => (
      <div key={key}>
        <dt>{key}</dt>
        <dd>{what}</dd>
      </div>
    ))}
  </dl>
);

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
          The sections and channels are picked by hand. Most videos in them, most of the lines about them, and everything in Explore and Series come from <Out href="https://hackertube.org">HackerTube</Out> by Andrej Karpathy, a library of the videos Hacker News readers recommend. It is shared under the <Out href="https://opendatacommons.org/licenses/by/1-0/">Open Data Commons Attribution License</Out>.
        </p>
        <h2>Your notes and lists</h2>
        <p>They stay in this browser, and so do videos you add yourself. There are no accounts, and Matcha TV doesn’t collect them. When you paste a YouTube link, the site asks YouTube for the video’s title. Clearing your browser’s data removes everything, so save a backup from Settings now and then.</p>
        <h2>YouTube</h2>
        <p>
          Every video plays in YouTube’s own player, with its ads. Matcha TV uses YouTube’s services. By watching here you agree to <Out href="https://www.youtube.com/t/terms">YouTube’s Terms of Service</Out>, and <Out href="https://policies.google.com/privacy">Google’s Privacy Policy</Out> covers what YouTube collects.
        </p>
        <h2>Keys</h2>
        <Keys />
        <h2>Made with</h2>
        <p>
          The code is <Out href="https://github.com/Logos52/matchatv">open source</Out>. It began as <Out href="https://github.com/Justmalhar/HTube">HTube</Out> by Malhar Ujawane. The icons are <Out href="https://www.mingcute.com">MingCute</Out>. Matcha TV isn’t made or endorsed by YouTube, Google, Hacker News, or any channel shown here.
        </p>
      </div>
    </div>
  );
}
