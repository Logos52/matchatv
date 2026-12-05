import Link from "next/link";

import { pillClass, sectionTitleClass } from "@/components/ui";
import { EmptyState, RelatedRow, VideoCard, WatchFrom } from "@/components/video-card";
import type { Tier } from "@/lib/matcha/schema";
import type { ResolvedNetwork, ResolvedShow } from "@/lib/matcha/select";
import { fromShow, networkHref, showHref, viewHref } from "@/lib/matcha/views";
import type { FeedCard } from "@/lib/types";

import { Lineup, NetworkHead, SectionHead, networkAnchor, showFacts } from "./parts";

type Group = { tier: Tier; networks: ResolvedNetwork[] };
/** A video picked for the page, with what a link to it carries: the network and show it was picked from. */
type Pick = { card: FeedCard; from: string };

const listTitleClass = "mb-3 text-xs font-medium text-muted";

/**
 * One video from each network in turn, so no single network fills the list. `taken` holds what the page
 * already shows and gets what is picked here, so a video on two networks appears once.
 */
function sample(networks: ResolvedNetwork[], count: number, taken: Set<string>): Pick[] {
  const picked: Pick[] = [];
  const longest = Math.max(0, ...networks.map((item) => item.cards.length));
  for (let depth = 0; depth < longest && picked.length < count; depth += 1) {
    for (const item of networks) {
      const card = item.cards[depth];
      if (!card || taken.has(card.vid) || picked.length >= count) continue;
      taken.add(card.vid);
      picked.push({ card, from: fromShow(item.network.id, item.showOf.get(card.vid)?.id ?? "") });
    }
  }
  return picked;
}

/** The first show of each network in turn, then the second, until there are enough. */
function topShows(networks: ResolvedNetwork[], count: number): { network: ResolvedNetwork; show: ResolvedShow }[] {
  const out: { network: ResolvedNetwork; show: ResolvedShow }[] = [];
  const longest = Math.max(0, ...networks.map((item) => item.shows.length));
  for (let depth = 0; depth < longest && out.length < count; depth += 1) {
    for (const network of networks) {
      const show = network.shows[depth];
      if (show && !show.specials && out.length < count) out.push({ network, show });
    }
  }
  return out;
}

/** The first tier gets the most room: one featured video, what is next, and some of its shows. */
function Lead({ group, picks }: { group: Group; picks: Pick[] }) {
  const [featured, ...next] = picks;
  const shows = topShows(group.networks, 5);
  return (
    <section className="pb-10">
      <SectionHead title={group.tier.name} about={group.tier.about} href={viewHref("networks", { tier: group.tier.id })} hrefLabel={`All of ${group.tier.name}`} />
      <div className="grid gap-x-10 gap-y-8 min-[1000px]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          {featured ? (
            <WatchFrom query={featured.from}>
              <VideoCard item={featured.card} priority />
            </WatchFrom>
          ) : null}
        </div>
        <div className="grid min-w-0 content-start gap-8 min-[620px]:grid-cols-2 min-[1000px]:grid-cols-1">
          {next.length ? (
            <div className="min-w-0">
              <h3 className={listTitleClass}>Next up</h3>
              <ul className="flex flex-col gap-3">
                {next.map((pick) => (
                  <li key={pick.card.vid}>
                    <WatchFrom query={pick.from}>
                      <RelatedRow item={pick.card} />
                    </WatchFrom>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {shows.length ? (
            <div className="min-w-0">
              <h3 className={listTitleClass}>Shows</h3>
              <ul>
                {shows.map(({ network, show }) => (
                  <li key={`${network.network.id}/${show.id}`}>
                    <Link
                      href={show.playlist ? `/p/${show.id}` : showHref(network.network.id, show.id)}
                      prefetch={false}
                      className="press flex min-h-11 items-center justify-between gap-4 border-t border-line py-2 text-sm"
                    >
                      <span className="min-w-0 truncate">
                        <span className="font-medium">{show.title}</span>
                        <span className="text-muted">{` on ${network.network.name}`}</span>
                      </span>
                      <span className="shrink-0 text-muted">{showFacts(show)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function Column({ group, picks }: { group: Group; picks: Pick[] }) {
  return (
    <section className="min-w-0">
      <SectionHead title={group.tier.name} href={viewHref("networks", { tier: group.tier.id })} hrefLabel="All" />
      <ul className="flex flex-col gap-3">
        {picks.map((pick) => (
          <li key={pick.card.vid}>
            <WatchFrom query={pick.from}>
              <RelatedRow item={pick.card} />
            </WatchFrom>
          </li>
        ))}
      </ul>
      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {group.networks.map(({ network }) => (
          <Link key={network.id} href={networkHref(network.id)} prefetch={false} className="text-muted hover:text-foreground">
            {network.name}
          </Link>
        ))}
      </p>
    </section>
  );
}

/** The last tier is a strip of its networks: background listening is picked by name, not by browsing. */
function Strip({ group }: { group: Group }) {
  return (
    <section className="mt-10 flex flex-wrap items-center gap-3 border-t border-line pt-6">
      <h2 className={`${sectionTitleClass} mr-2`}>{group.tier.name}</h2>
      {group.networks.map(({ network }) => (
        <Link key={network.id} href={networkHref(network.id)} prefetch={false} className={pillClass}>
          {network.name}
        </Link>
      ))}
    </section>
  );
}

/**
 * The home sorted by tier. With every tier showing: the first leads, the middle ones sit side by side,
 * the last is a strip. Narrowed to one tier: that tier leads, then each of its networks shows its lineup.
 */
export function ModesView({ tiers, networks, narrowed }: { tiers: Tier[]; networks: ResolvedNetwork[]; narrowed: boolean }) {
  const groups: Group[] = tiers
    .map((tier) => ({ tier, networks: networks.filter((item) => item.tier.id === tier.id) }))
    .filter((group) => group.networks.length);
  if (!groups.length) return <EmptyState title="No networks yet" body="Add a network file and it will show up here" />;
  const [lead, ...others] = groups;
  // Picked here, top of the page first, so the same video is not featured twice.
  const taken = new Set<string>();
  const leadPicks = sample(lead.networks, 4, taken);

  if (narrowed) {
    return (
      <div>
        <Lead group={lead} picks={leadPicks} />
        {lead.networks.map((item) => (
          <section key={item.network.id} id={networkAnchor(item.network)} className="scroll-mt-32 border-t border-line py-6">
            <NetworkHead item={item} />
            <Lineup item={item} />
          </section>
        ))}
      </div>
    );
  }

  const strip = others.length > 1 ? others[others.length - 1] : undefined;
  const middle = (strip ? others.slice(0, -1) : others).map((group) => ({ group, picks: sample(group.networks, 3, taken) }));
  return (
    <div>
      <Lead group={lead} picks={leadPicks} />
      {middle.length ? (
        <div className="grid gap-x-10 gap-y-10 border-t border-line pt-8 min-[801px]:grid-cols-2 min-[1100px]:grid-cols-3">
          {middle.map(({ group, picks }) => (
            <Column key={group.tier.id} group={group} picks={picks} />
          ))}
        </div>
      ) : null}
      {strip ? <Strip group={strip} /> : null}
    </div>
  );
}
