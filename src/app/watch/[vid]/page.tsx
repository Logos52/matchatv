import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import { Comments } from "@/components/comments";
import { EmptyState, RelatedRow } from "@/components/video-card";
import { chipClass, chipOnClass } from "@/components/ui";
import { SubscribeButton } from "@/components/subscribe-button";
import { MixPanel } from "@/components/mix-panel";
import { QueuePanel } from "@/components/queue-panel";
import { PlaylistPanel } from "@/components/playlist-panel";
import { AutoplayToggle } from "@/components/up-next";
import { ActionBar, Description, Player } from "@/components/watch-actions";
import { categoryName } from "@/lib/engine";
import { buildMix } from "@/lib/mix";
import { ReaderWatch, ShowWatch } from "@/components/matcha/watch";
import { findMatchaVideo, getReaderVideo } from "@/lib/matcha/store";
import { cameFrom, fromShow, showHref } from "@/lib/matcha/views";
import { getEngine, getMentions } from "@/lib/server-catalog";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/watch/[vid]">): Promise<Metadata> {
  const { vid } = await params;
  const card = getEngine().byId.get(vid);
  if (!card) {
    // A video a show file lists by hand. It may be private, so it gets a title and nothing to share.
    const placed = findMatchaVideo(vid);
    return placed ? { title: placed.card.title, robots: { index: false } } : { title: "Not found" };
  }
  const description = card.whyHn || card.summary || undefined;
  // Share card is the video's own YouTube thumbnail.
  const images = [{ url: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`, width: 480, height: 360, alt: card.title }];
  return {
    title: card.title,
    description,
    alternates: { canonical: `/watch/${vid}` },
    openGraph: { type: "video.other", siteName: "Matcha TV", title: card.title, description, images, videos: [{ url: `https://www.youtube.com/watch?v=${vid}` }] },
    twitter: { card: "summary_large_image", title: card.title, description, images },
  };
}

export default async function WatchPage({ params, searchParams }: PageProps<"/watch/[vid]">) {
  const { vid } = await params;
  const query = await searchParams;
  const sameAccount = query.rel === "channel";
  const listSlug = typeof query.list === "string" ? query.list : "";
  const engine = getEngine();
  const card = engine.byId.get(vid);
  // Server-side origin so the iframe (enablejsapi needs it) is in the initial HTML.
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost:3000";
  const proto = requestHeaders.get("x-forwarded-proto")?.split(",")[0].trim() ?? (host.startsWith("localhost") ? "http" : "https");
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || `${proto}://${host}`;
  // Where the viewer came from: the show they opened this video on.
  const source = cameFrom(typeof query.on === "string" ? query.on : undefined);
  // A video with a transcript, on a network marked "reader", opens in the Chinese view.
  const reader = getReaderVideo(vid, source);
  if (reader) return <ReaderWatch video={reader} origin={origin} />;
  if (!card) {
    // No library knows this video. A show may still list it: content files can name any YouTube video.
    const placed = findMatchaVideo(vid, source);
    if (!placed) notFound();
    return <ShowWatch placed={placed} origin={origin} />;
  }
  const mentions = getMentions(vid);
  const related = sameAccount
    ? engine.cards.filter((item) => item.channelSlug === card.channelSlug && item.vid !== vid).slice(0, 20)
    : (engine.related.get(vid) ?? [])
        .map((edge) => engine.byId.get(edge.vid))
        .filter((item) => item != null)
        .slice(0, 20);
  // Playlist mode needs a known list that contains this vid; anything else falls back to normal mode.
  const playlist = listSlug ? engine.playlists.find((item) => item.slug === listSlug) : undefined;
  const items = (playlist?.items ?? []).flatMap((item) => {
    const entry = engine.byId.get(item.vid);
    return entry ? [{ vid: entry.vid, title: entry.title, channel: entry.channel }] : [];
  });
  const index = items.findIndex((item) => item.vid === vid);
  const inPlaylist = playlist != null && index >= 0;
  const mix = !inPlaylist && query.mix === "1";
  const chain = mix ? buildMix(engine, vid) : [];
  // Show mode: the viewer opened this video from a show on one of the networks, and it is still in it.
  const placed = source.show && !inPlaylist && !mix ? findMatchaVideo(vid, source) : undefined;
  const home = placed && placed.network.network.id === source.network && placed.show.id === source.show ? placed : undefined;
  const keep = inPlaylist ? `list=${listSlug}` : mix ? "mix=1" : home ? fromShow(home.network.network.id, home.show.id) : "";
  const suffix = keep ? `?${keep}` : "";
  // Candidates in order; the Player skips videos marked "not for me" and puts the queue first.
  const candidates = inPlaylist ? items.slice(index + 1, index + 2) : mix ? chain : related.slice(0, 5);
  // A related video leads out of the show, so its link does not carry the show.
  const onward = home ? "" : suffix;
  const nexts = candidates.map((item) => ({ vid: item.vid, href: `/watch/${item.vid}${onward}`, title: item.title }));
  const prev = inPlaylist && index > 0 ? `/watch/${items[index - 1].vid}${suffix}` : undefined;
  // The show's own order. The Player follows it or the related list, as the viewer's setting says.
  const place = home ? home.list.findIndex((item) => item.vid === vid) : -1;
  const show = home
    ? {
        nexts: home.list.slice(place + 1, place + 6).map((item) => ({ vid: item.vid, href: `/watch/${item.vid}${suffix}`, title: item.title })),
        prev: place > 0 ? `/watch/${home.list[place - 1].vid}${suffix}` : undefined,
      }
    : undefined;
  // A show can hold hundreds of videos. The panel shows the stretch around this one.
  const windowStart = Math.max(0, place - 2);
  const around = home ? home.list.slice(windowStart, windowStart + 40).map((item) => ({ vid: item.vid, title: item.title, channel: item.channel })) : [];
  const clean = (text: string) => text.replace(/\s*(\.{3}|\u2026)\s*$/, "");
  const meta = card.lastYear > card.firstYear ? `Recommended on HN ${card.firstYear} to ${card.lastYear}` : `Recommended on HN in ${card.firstYear}`;
  return (
    <div className="mx-auto flex max-w-[1754px] min-w-0 flex-col gap-6 xl:flex-row xl:items-start">
      <div className="min-w-0 flex-1">
        <Player key={vid} vid={vid} title={card.title} origin={origin} nexts={nexts} prev={prev} keep={keep} show={show} />
        <h1 className="mt-3 line-clamp-2 text-xl font-bold leading-7 text-balance wrap-anywhere">{card.title}</h1>
        <div className="mt-3 flex min-w-0 flex-col gap-3 min-[1000px]:flex-row min-[1000px]:items-center min-[1000px]:justify-between">
          <div className="flex min-w-0 items-center gap-3">
          <div className="min-w-0">
            <a href={`/creator/${card.channelSlug}`} className="block truncate text-base font-medium leading-[22px] hover:text-muted">
              {card.channel}
            </a>
            <p className="truncate text-xs text-muted tabular-nums">
              {card.mentions.toLocaleString("en-US")} HN {card.mentions === 1 ? "comment" : "comments"}
            </p>
          </div>
          <SubscribeButton slug={card.channelSlug} name={card.channel} />
          </div>
          <ActionBar vid={vid} title={card.title} />
        </div>
        <Description
          meta={meta}
          chips={
            card.categories.length ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {card.categories.map((id) => (
                  <a key={id} href={`/c/${id}`} className="press inline-flex h-8 max-w-full items-center rounded-lg bg-background px-3 font-medium hover:bg-surface-hover">
                    <span className="truncate">{categoryName(engine, id)}</span>
                  </a>
                ))}
              </div>
            ) : null
          }
        >
          {card.summary ? <p>{clean(card.summary)}</p> : null}
          {card.whyHn ? <p>{clean(card.whyHn)}</p> : null}
          {card.quote ? <p className="italic text-muted">&ldquo;{card.quote}&rdquo;</p> : null}
        </Description>
        <Comments mentions={mentions} />
      </div>
      <aside className="flex w-full min-w-0 shrink-0 flex-col gap-2 xl:w-[402px]">
        <QueuePanel />
        {mix ? <MixPanel title={card.title} items={[card, ...chain].map((item) => ({ vid: item.vid, title: item.title, channel: item.channel }))} /> : null}
        {inPlaylist && playlist ? <PlaylistPanel key={listSlug} slug={listSlug} title={playlist.title} items={items} index={index} /> : null}
        {home ? (
          <PlaylistPanel
            key={keep}
            slug={home.show.id}
            title={`${home.show.title} on ${home.network.network.name}`}
            items={around}
            index={place - windowStart}
            start={windowStart}
            total={home.list.length}
            label="Show"
            query={keep}
            titleHref={showHref(home.network.network.id, home.show.id)}
          />
        ) : null}
        <h2 className="sr-only">Related</h2>
        <div className="flex">
          <AutoplayToggle />
        </div>
        <nav aria-label="Related videos" className="no-scrollbar mb-1 flex gap-3 overflow-x-auto bg-background py-1 xl:sticky xl:top-14 xl:z-(--z-raised)">
          <a href={`/watch/${vid}${suffix}`} aria-current={sameAccount ? undefined : "page"} className={sameAccount ? chipClass : chipOnClass}>All</a>
          <a href={`/watch/${vid}?rel=channel${keep ? `&${keep}` : ""}`} aria-current={sameAccount ? "page" : undefined} className={`${sameAccount ? chipOnClass : chipClass} max-w-[280px]`}>
            <span className="truncate">From {card.channel}</span>
          </a>
        </nav>
        {!related.length ? (
          <EmptyState
            title={sameAccount ? `No other videos from ${card.channel}` : "No related videos"}
            body="Find more in this topic"
            href={card.categories[0] ? `/c/${card.categories[0]}` : "/v/feed"}
            action={card.categories[0] ? `More in ${categoryName(engine, card.categories[0])}` : "Browse talks"}
          />
        ) : null}
        {related.map((item) => (
          <RelatedRow key={item.vid} item={item} />
        ))}
      </aside>
    </div>
  );
}
