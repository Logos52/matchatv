import Link from "next/link";

import { QueuePanel } from "@/components/queue-panel";
import { AutoplayToggle } from "@/components/up-next";
import { RelatedRow, WatchFrom } from "@/components/video-card";
import { ActionBar, Description, Player } from "@/components/watch-actions";
import type { Placement } from "@/lib/matcha/select";
import type { ReaderVideo } from "@/lib/matcha/store";
import { fromShow, networkHref, showHref } from "@/lib/matcha/views";

import { NetworkIcon } from "./network-icon";
import { ReaderControls, ReaderNow, ReaderProvider, ReaderTranscript } from "./reader";

/** What a show gives the watch page: the query that keeps the viewer in it, what plays next and before, and what sits beside the player. */
function around({ card, network, show, list }: Placement) {
  const keep = fromShow(network.network.id, show.id);
  const index = list.findIndex((entry) => entry.vid === card.vid);
  return {
    keep,
    nexts: list.slice(index + 1, index + 6).map((entry) => ({ vid: entry.vid, href: `/watch/${entry.vid}?${keep}`, title: entry.title })),
    prev: index > 0 ? `/watch/${list[index - 1].vid}?${keep}` : undefined,
    // What follows comes first, then the show wraps round to its start.
    beside: [...list.slice(index + 1), ...list.slice(0, index)].slice(0, 20),
  };
}

/** Title, creator, the show and network it is playing on, the actions, and why it is here. */
function Info({ placed }: { placed: Placement }) {
  const { card, network, show } = placed;
  return (
    <>
      <h1 className="line-clamp-2 text-xl font-bold leading-7 text-balance wrap-anywhere">{card.title}</h1>
      <div className="mt-3 flex min-w-0 flex-col gap-3 min-[1000px]:flex-row min-[1000px]:items-center min-[1000px]:justify-between">
        <div className="min-w-0">
          {card.channel ? <p className="truncate text-base font-medium leading-[22px]">{card.channel}</p> : null}
          <p className="truncate text-xs text-muted">
            <Link href={showHref(network.network.id, show.id)} prefetch={false} className="hover:text-foreground hover:underline">
              {show.title}
            </Link>
            {" on "}
            <Link href={networkHref(network.network.id)} prefetch={false} className="inline-flex items-center gap-1 align-bottom hover:text-foreground hover:underline">
              <NetworkIcon network={network.network} size={14} />
              {network.network.name}
            </Link>
          </p>
        </div>
        <ActionBar vid={card.vid} title={card.title} />
      </div>
      {card.reason || card.summary ? (
        <Description meta={card.reason ? "Why it is here" : "Note"} chips={null}>
          {card.reason ? <p>{card.reason}</p> : null}
          {card.summary ? <p>{card.summary}</p> : null}
        </Description>
      ) : null}
    </>
  );
}

/** The queue, autoplay, and the rest of the show. */
function Beside({ placed, keep, beside }: { placed: Placement; keep: string; beside: Placement["list"] }) {
  return (
    <>
      <QueuePanel />
      <div className="flex">
        <AutoplayToggle />
      </div>
      {beside.length ? <h2 className="mb-1 mt-2 text-sm font-medium">More from {placed.show.title}</h2> : null}
      <WatchFrom query={keep}>
        {beside.map((item) => (
          <RelatedRow key={item.vid} item={item} />
        ))}
      </WatchFrom>
    </>
  );
}

/**
 * The watch page for a video that a show file lists and no library knows. The show is all there is to
 * go on: what plays next and what sits beside the player both come from the show, so the "What plays
 * next" setting has nothing to choose between here.
 */
export function ShowWatch({ placed, origin }: { placed: Placement; origin: string }) {
  const { card } = placed;
  const { keep, nexts, prev, beside } = around(placed);
  return (
    <div className="mx-auto flex max-w-[1754px] min-w-0 flex-col gap-6 xl:flex-row xl:items-start">
      <div className="min-w-0 flex-1">
        <Player key={card.vid} vid={card.vid} title={card.title} origin={origin} nexts={nexts} prev={prev} keep={keep} />
        <div className="mt-3">
          <Info placed={placed} />
        </div>
      </div>
      <aside className="flex w-full min-w-0 shrink-0 flex-col gap-2 xl:w-[402px]">
        <Beside placed={placed} keep={keep} beside={beside} />
      </aside>
    </div>
  );
}

const SOURCE_NOTES = { captions: "From the video's captions", auto: "From automatic captions", audio: "Made from the audio", file: "From a subtitle file" } as const;

/**
 * The Chinese view: the watch page for a video that has a transcript and sits on a network marked
 * "reader". The line being spoken goes under the player and the transcript beside it. On a phone the
 * transcript comes straight after the line controls, ahead of the title, because it is what the page is for.
 */
export function ReaderWatch({ video, origin }: { video: ReaderVideo; origin: string }) {
  const { placed, reading, source, converted } = video;
  const { card } = placed;
  const { keep, nexts, prev, beside } = around(placed);
  const from = source ? SOURCE_NOTES[source] : "";
  const note = converted ? (from ? `${from}, converted to Traditional` : "Converted to Traditional") : from;
  return (
    <ReaderProvider reading={reading}>
      <div className="mx-auto grid max-w-[1754px] min-w-0 grid-cols-1 gap-x-6 gap-y-4 xl:grid-cols-[minmax(0,1fr)_440px]">
        <div className="min-w-0 xl:col-start-1 xl:row-start-1">
          <Player key={card.vid} vid={card.vid} title={card.title} origin={origin} nexts={nexts} prev={prev} keep={keep} />
          <ReaderNow />
          <ReaderControls />
        </div>
        {/* On a wide screen the transcript is exactly as tall as the player block beside it: it takes its
            height from the row and gives none back, so a long transcript never stretches the page. */}
        <div className="relative h-[60svh] min-h-80 min-w-0 xl:col-start-2 xl:row-start-1 xl:h-auto xl:min-h-0">
          <div className="absolute inset-0">
            <ReaderTranscript note={note} />
          </div>
        </div>
        <div className="min-w-0 xl:col-start-1 xl:row-start-2">
          <Info placed={placed} />
        </div>
        <aside className="flex min-w-0 flex-col gap-2 xl:col-start-2 xl:row-start-2">
          <Beside placed={placed} keep={keep} beside={beside} />
        </aside>
      </div>
    </ReaderProvider>
  );
}
