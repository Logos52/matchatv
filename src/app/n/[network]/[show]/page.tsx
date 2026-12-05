import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { Avatar } from "@/components/channel/avatar";
import { IdentityHeader } from "@/components/identity-header";
import { CardRow, showFacts } from "@/components/matcha/parts";
import { SubscribeButton } from "@/components/subscribe-button";
import { mutedTextClass, pillClass, sectionTitleClass } from "@/components/ui";
import { VideoGrid, WatchFrom } from "@/components/video-card";
import { videos } from "@/lib/format";
import { getShow } from "@/lib/matcha/store";
import { fromShow, networkHref, showHref, youtubeHref } from "@/lib/matcha/views";

export const dynamic = "force-dynamic";

/** Videos added by each "Show more". */
const STEP = 48;

export async function generateMetadata({ params }: PageProps<"/n/[network]/[show]">): Promise<Metadata> {
  const { network, show } = await params;
  const found = getShow(network, show);
  return found ? { title: `${found.show.title} on ${found.network.network.name}`, description: found.show.about || undefined } : { title: "Not found" };
}

/**
 * One show on its network. A creator's videos are a grid, a page at a time. A series is laid out
 * season by season. A library playlist has a page of its own, so it is sent there.
 */
export default async function ShowPage({ params, searchParams }: PageProps<"/n/[network]/[show]">) {
  const { network: networkId, show: showId } = await params;
  const found = getShow(networkId, showId);
  if (!found) notFound();
  const { network: item, show } = found;
  if (show.playlist) redirect(`/p/${show.id}`);
  const network = item.network;
  const seasons = show.seasons.filter((season) => season.cards.length);
  const bySeason = show.kind === "series" && (seasons.length > 1 || !!seasons[0]?.title);
  const asked = Number((await searchParams).n);
  const shown = Math.min(show.cards.length, Number.isFinite(asked) && asked > STEP ? Math.floor(asked) : STEP);
  const youtube = youtubeHref(show.youtube);
  return (
    <div>
      <div className="mb-8">
        <IdentityHeader
          avatar={<Avatar name={show.creator || show.title} size="xl" />}
          title={show.title}
          stats={
            <>
              <span>{showFacts(show)}</span>
              <span>
                On{" "}
                <Link href={networkHref(network.id)} prefetch={false} className="hover:text-foreground hover:underline">
                  {network.name}
                </Link>
              </span>
              {show.kind === "series" && show.creator ? <span>By {show.creator}</span> : null}
            </>
          }
          description={show.about || null}
          actions={
            show.creatorSlug || youtube ? (
              <>
                {show.creatorSlug ? <SubscribeButton slug={show.creatorSlug} name={show.creator} /> : null}
                {show.creatorSlug ? (
                  <Link href={`/creator/${show.creatorSlug}`} prefetch={false} className={pillClass}>
                    Everything by {show.creator}
                  </Link>
                ) : null}
                {youtube ? (
                  <a href={youtube} target="_blank" rel="noreferrer" className={pillClass}>
                    On YouTube
                  </a>
                ) : null}
              </>
            ) : undefined
          }
        />
      </div>

      {!show.cards.length ? <p className={mutedTextClass}>No videos yet</p> : null}

      {bySeason
        ? seasons.map((season, index) => (
            <section key={`${season.title}-${index}`} className="border-t border-line py-6 first:border-t-0 first:pt-0">
              <h2 className={`${sectionTitleClass} mb-4`}>{season.title || "Episodes"}</h2>
              <CardRow items={season.cards} network={network.id} show={show.id} />
            </section>
          ))
        : null}

      {!bySeason && show.cards.length ? (
        <WatchFrom query={fromShow(network.id, show.id)}>
          <VideoGrid items={show.cards.slice(0, shown)} />
          {shown < show.cards.length ? (
            <div className="mt-10 flex flex-col items-center gap-3">
              <p className="text-xs text-muted">{`Showing ${shown.toLocaleString("en-US")} of ${videos(show.cards.length)}`}</p>
              <Link href={`${showHref(network.id, show.id)}?n=${shown + STEP}`} prefetch={false} scroll={false} className={pillClass}>
                Show more
              </Link>
            </div>
          ) : null}
        </WatchFrom>
      ) : null}
    </div>
  );
}
