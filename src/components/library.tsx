"use client";

import { useMemo } from "react";

import { Empty, Growing, Pick, Sort, useArranged } from "@/components/arrange";
import { useApp } from "@/components/context";
import { A, Card, Face, Icon, Looks, Nothing, Pic, Row, SectionIcon, Track, videosOf } from "@/components/parts";
import { usePlaceState } from "@/components/use-nav";
import { fit } from "@/lib/match";
import { isHidden, isSeen } from "@/lib/my";
import { to } from "@/lib/route";
import type { Series, Sheet, Topic, Video } from "@/lib/shelf-types";

// The pages of the library: all topics, one topic, the series, one series, and what a search found.
// Their videos are not on the shelf. They come as a sheet of their own.

const number = (count: number) => count.toLocaleString("en-US");

/** A topic's icon and color, in the shape a section has them. */
export const looksOf = (topic: Topic) => ({ icon: topic.icon ?? "", color: topic.color ?? "blue" });

/** As many as fit side by side on the widest sheet. The styles hide the ones that don't. */
const ROW = 6;

export function ExplorePage({ sheet }: { sheet: Sheet | undefined }) {
  const { shelf, my } = useApp();
  const { count = 0, topics = [] } = shelf.library ?? {};
  const byVid = useMemo(() => new Map((sheet?.videos ?? []).map((video) => [video.v, video])), [sheet]);
  return (
    <div className="pad">
      <h1>Explore</h1>
      <p className="sub">{count ? `${number(count)} videos that readers of Hacker News pass on to each other, by topic.` : ""}</p>
      <ul className="topics">
        <li>
          <A className="item" href={to.series()}>
            <Icon name="album-2-fill" />
            <span className="cut">Series</span>
          </A>
        </li>
        {topics.map((topic) => (
          <li key={topic.id}>
            <A className="item" href={to.explore(topic.id)}>
              <SectionIcon section={looksOf(topic)} />
              <span className="cut">{topic.name}</span>
            </A>
          </li>
        ))}
      </ul>
      <div className="wide">
        {topics.map((topic) => {
          const some = (sheet?.best?.[topic.id] ?? []).flatMap((vid) => byVid.get(vid) ?? []).filter((video) => !isSeen(my, video.v) && !isHidden(my, video));
          return some.length ? (
            <section key={topic.id} aria-label={topic.name}>
              <div className="strip">
                <A className="more" href={to.explore(topic.id)}>
                  <SectionIcon section={looksOf(topic)} />
                  <h2>{topic.name}</h2>
                  <Icon name="right-line" />
                </A>
              </div>
              <ul className="grid one">
                {some.slice(0, ROW).map((video) => (
                  <Card key={video.v} video={video} list={some.map((item) => item.v)} />
                ))}
              </ul>
            </section>
          ) : null;
        })}
      </div>
    </div>
  );
}

const KINDS: Record<string, string> = { talk: "Talks", explainer: "Explainers", lecture: "Lectures", course: "Courses", tutorial: "Tutorials", interview: "Interviews", documentary: "Documentaries", demo: "Demos", podcast: "Podcasts", commentary: "Commentary", comedy: "Comedy", music: "Music", news: "News reports", other: "Other" };
const LEVELS: Record<string, string> = { intro: "For beginners", general: "For everyone", intermediate: "Some background helps", advanced: "For experts" };

/** How many videos there are of each, in the order of the names. */
function counted(names: Record<string, string>, values: (string | undefined)[]): [string, number][] {
  const count = new Map<string, number>();
  for (const value of values) if (value) count.set(value, (count.get(value) ?? 0) + 1);
  return Object.keys(names).flatMap((key) => (count.has(key) ? [[key, count.get(key)!] as [string, number]] : []));
}

/** A long list, with the kind of video, who it is for and the order to choose from. `whole`: all of it is here. */
function Browse({ videos, count, whole, page, before }: { videos: Video[]; count: number; whole: boolean; page: string; before?: React.ReactNode }) {
  const { my } = useApp();
  const [only, choose] = usePlaceState<{ kind?: string; level?: string }>("only", {});
  const { kind, level } = only;
  const { list, choice, choose: arrange } = useArranged(videos.filter((video) => (!kind || video.k === kind) && (!level || video.l === level) && !isHidden(my, video)));
  const order = list.map((video) => video.v);
  const kinds = counted(KINDS, videos.filter((video) => !level || video.l === level).map((video) => video.k));
  const levels = counted(LEVELS, videos.filter((video) => !kind || video.k === kind).map((video) => video.l));
  const names = (all: string, every: Record<string, string>, some: [string, number][], now: string | undefined, set: (next: string | undefined) => void) => [
    { text: all, on: !now, run: () => set(undefined) },
    "-" as const,
    ...some.map(([key, n]) => ({ text: every[key], n, on: now === key, run: () => set(key) })),
  ];
  return (
    <>
      <div className="ctl many">
        {before}
        <h2>
          Videos <span className="n">{number(whole ? list.length : count)}</span>
        </h2>
        <span className="gap" />
        {whole ? (
          <>
            <Pick text={kind ? KINDS[kind] : "Any kind"} label="Kind of video" items={() => names("Any kind", KINDS, kinds, kind, (next) => choose({ ...only, kind: next }))} />
            <Pick text={level ? LEVELS[level] : "Any level"} label="Who it is for" items={() => names("Any level", LEVELS, levels, level, (next) => choose({ ...only, level: next }))} />
            <Sort choice={choice} choose={arrange} timed={videos.some((video) => video.n)} />
          </>
        ) : null}
        <Looks page={page} />
      </div>
      {list.length ? <Growing videos={list} look={my.look[page] ?? "list"} list={order} /> : whole ? <Empty /> : null}
    </>
  );
}

export function TopicPage({ id, topic, sheet }: { id: string; topic: string | undefined; sheet: Sheet | undefined }) {
  const { shelf, go } = useApp();
  const area = shelf.library?.topics.find((item) => item.id === id);
  const narrow = topic ? area?.topics?.find((item) => item.id === topic) : undefined;
  const videos = useMemo(() => (sheet?.videos ?? []).filter((video) => !topic || video.g?.includes(topic)), [sheet, topic]);
  if (!area || (topic && !narrow)) return shelf.library ? <Nothing icon="compass-3-fill" title="Topic not found" action={<A className="btn" href={to.explore()}>See all topics</A>} /> : null;
  const name = narrow && narrow.name !== "Other" ? narrow.name : area.name;
  return (
    <div className="pad">
      <div className="head">
        <SectionIcon section={looksOf(area)} />
        <h1>{name}</h1>
      </div>
      <Browse
        key={topic}
        videos={videos}
        count={(narrow ?? area).count}
        whole={sheet?.whole ?? false}
        page="explore"
        before={
          <span className="slim">
            <Pick
              text={narrow?.name ?? "Any topic"}
              label={`Topics in ${area.name}`}
              items={() => [{ text: "Any topic", n: area.count, on: !narrow, run: () => go(to.explore(id)) }, "-", ...area.topics!.map((item) => ({ text: item.name, n: item.count, on: item.id === topic, run: () => go(to.explore(id, item.id)) }))]}
            />
          </span>
        }
      />
    </div>
  );
}

function SeriesCard({ series }: { series: Series }) {
  const { my } = useApp();
  const seen = series.videos.filter((vid) => isSeen(my, vid)).length;
  return (
    <li>
      <Pic vid={series.cover} size="medium" />
      <b className="two">
        <A className="hit" href={to.series(series.id)}>{series.name}</A>
      </b>
      <p className="why three">{series.about}</p>
      <div className="meta">
        <span className="tag">{seen ? `${seen} of ${series.videos.length} seen` : videosOf(series.videos.length)}</span>
      </div>
    </li>
  );
}

/** The series in two groups: good ones to start with, and the rest. */
export const seriesGroups = (all: Series[]): [string, Series[]][] => [
  ["Good to start with", all.filter((item) => item.first)],
  ["Go deeper", all.filter((item) => !item.first)],
];

export function SeriesPage() {
  const { shelf } = useApp();
  return (
    <div className="pad">
      <h1>Series</h1>
      <p className="sub">Ready-made lists to watch in order. HackerTube put them together from what readers of Hacker News recommend most.</p>
      {seriesGroups(shelf.library?.series ?? []).map(([name, some]) =>
        some.length ? (
          <section key={name} aria-label={name}>
            <div className="strip">
              <h2>{name}</h2>
            </div>
            <ul className="grid stacks">
              {some.map((series) => (
                <SeriesCard key={series.id} series={series} />
              ))}
            </ul>
          </section>
        ) : null,
      )}
    </div>
  );
}

export function OneSeriesPage({ id, sheet }: { id: string; sheet: Sheet | undefined }) {
  const { shelf, my, play } = useApp();
  const series = shelf.library?.series.find((item) => item.id === id);
  if (!series) return shelf.library ? <Nothing icon="album-2-fill" title="Series not found" action={<A className="btn" href={to.series()}>See all series</A>} /> : null;
  const seen = series.videos.filter((vid) => isSeen(my, vid)).length;
  const next = series.videos.find((vid) => !isSeen(my, vid)) ?? series.videos[0];
  const started = seen > 0 && seen < series.videos.length;
  return (
    <div className="pad">
      <div className="head">
        <Icon name="album-2-fill" className="m" />
        <h1>{series.name}</h1>
      </div>
      <div className="text lede">
        <p>{series.about}</p>
        {sheet?.intro ? <p>{sheet.intro}</p> : null}
      </div>
      <div className="acts">
        <button type="button" className="btn go" onClick={() => play(next, { list: series.videos, series: id })}>
          <Icon name="play" />
          {started ? "Continue" : "Play"}
        </button>
        <span className="n">{videosOf(series.videos.length)}</span>
        {seen ? (
          <div className="meter mine">
            <span className="n">{seen} of {series.videos.length} seen</span>
            <Track part={seen} whole={series.videos.length} />
          </div>
        ) : null}
      </div>
      <ul className="rows">
        {sheet?.videos.map((video, at) => <Row key={video.v} video={video} list={series.videos} series={id} pin={sheet.notes?.[at] ? { v: video.v, w: sheet.notes[at] } : undefined} eager={at < 6} />)}
      </ul>
    </div>
  );
}

/** Everything a search finds: channels, then videos, the ones in the sections first. */
export function SearchPage({ q, sheet }: { q: string; sheet: Sheet | undefined }) {
  const { shelf, extra, channel } = useApp();
  const { videos, channels } = useMemo(() => {
    const rank = (video: Video) => fit(q, video.t, channel(video.c)?.name ?? "", video.w);
    // The library knows more about a video than the shelf does, and has its results in order already.
    const far = new Map((sheet?.videos ?? []).map((video) => [video.v, video]));
    const near = [...extra.fresh, ...Object.values(shelf.videos)].filter((video) => !far.has(video.v) && rank(video));
    return {
      videos: [...far.values(), ...near].map((video) => ({ video, rank: rank(video) })).sort((a, b) => b.rank - a.rank).map(({ video }) => video),
      channels: Object.entries(shelf.channels).map(([id, own]) => ({ id, own, rank: fit(q, own.name, "") })).filter(({ rank }) => rank).sort((a, b) => b.rank - a.rank || b.own.count - a.own.count).slice(0, 6),
    };
  }, [q, sheet, shelf, extra, channel]);
  if (!q) return <Nothing icon="compass-3-fill" title="Nothing to look for">Press ⌘K or / and write what you are looking for.</Nothing>;
  if (sheet?.whole && !videos.length && !channels.length) return <Nothing icon="compass-3-fill" title={`Nothing matches “${q}”`}>Try fewer words, or a channel’s name.</Nothing>;
  return (
    <div className="pad">
      <h1>Results for “{q}”</h1>
      {channels.length ? (
        <section aria-label="Channels">
          <div className="strip">
            <h2>Channels</h2>
          </div>
          <ul className="chans">
            {channels.map(({ id, own }) => (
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
            ))}
          </ul>
        </section>
      ) : null}
      {videos.length || !sheet?.whole ? <Browse videos={videos} count={videos.length} whole={sheet?.whole ?? false} page="search" /> : null}
    </div>
  );
}
