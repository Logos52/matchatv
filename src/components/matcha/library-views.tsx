import Link from "next/link";

import { ChipBar } from "@/components/filters";
import { PlaylistTile } from "@/components/shelf";
import { SubscriptionsFeed } from "@/components/subscriptions-feed";
import { TrendingList, type TrendingItem } from "@/components/trending/trending-list";
import { countChipClass, gridClass, listRowClass, sectionTitleClass } from "@/components/ui";
import { videos } from "@/lib/format";
import { viewHref } from "@/lib/matcha/views";
import { getEngine, getTrending } from "@/lib/server-catalog";
import type { Card } from "@/lib/types";

// These four were pages of their own in HTube. They show the public library as it is, so a tier
// does not narrow them. Each keeps its choice in the URL, like every other filter in the app.

const TRENDING_TABS: { id: string; label: string; keep?: (card: Card, software: Set<string>) => boolean }[] = [
  { id: "now", label: "Now" },
  { id: "talks", label: "Talks", keep: (card) => card.contentType === "talk" },
  { id: "lectures", label: "Lectures", keep: (card) => card.contentType === "lecture" || card.contentType === "course" },
  { id: "documentaries", label: "Documentaries", keep: (card) => card.contentType === "documentary" },
  { id: "programming", label: "Programming", keep: (card, software) => card.categories.some((id) => software.has(id)) },
];

/** What Hacker News is recommending lately, fifty at most, with a few tabs to narrow it. */
export function TrendingView({ tab: wanted }: { tab?: string }) {
  const tab = TRENDING_TABS.find((item) => item.id === wanted) ?? TRENDING_TABS[0];
  const { byId, areas } = getEngine();
  const software = new Set(areas.find((area) => area.id === "software")?.categories.map((category) => category.id));
  const items: TrendingItem[] = [];
  for (const entry of getTrending()) {
    const card = byId.get(entry.vid);
    if (!card || (tab.keep && !tab.keep(card, software))) continue;
    items.push({ card, lastYear: entry.lastYear });
    if (items.length === 50) break;
  }
  return (
    <div>
      <ChipBar
        label="Trending"
        sticky={false}
        chips={TRENDING_TABS.map((item) => ({ href: viewHref("trending", { tab: item.id === "now" ? undefined : item.id }), label: item.label, on: item === tab }))}
      />
      <TrendingList items={items} />
    </div>
  );
}

/** The library by subject: every area with its topics. */
export function TopicsView() {
  const areas = getEngine().areas;
  return (
    <div className="grid grid-cols-1 gap-8 min-[1180px]:grid-cols-2">
      {areas.map((area) => (
        <section key={area.id} aria-labelledby={`area-${area.id}`} className="min-w-0">
          <div className="mb-3 flex items-start gap-3">
            <h2 id={`area-${area.id}`} className={`min-w-0 ${sectionTitleClass}`}>
              <Link href={`/a/${area.id}`} prefetch={false} className="block rounded-md wrap-anywhere hover:underline">
                {area.name}
              </Link>
            </h2>
            <span className={`${countChipClass} ml-auto`}>{videos(area.video_count)}</span>
          </div>
          <ul className="divide-y divide-line overflow-hidden rounded-xl bg-surface">
            {area.categories.map((category) => (
              <li key={category.id}>
                <Link href={`/c/${category.id}`} prefetch={false} className={`${listRowClass} justify-between rounded-none px-4`}>
                  <span className="min-w-0 wrap-anywhere">{category.name}</span>
                  <span className="shrink-0 text-sm tabular-nums text-muted">{category.video_count.toLocaleString("en-US")}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

const PLAYLIST_SETS = [
  ["start", "Start here"],
  ["deep", "Deep dives"],
] as const;

const setOf = (tier: string | undefined) => tier || "deep";

/** Every playlist in the library. `set` is "start" or "deep"; anything else shows them all, "Start here" first. */
export function PlaylistsView({ set: wanted }: { set?: string }) {
  const playlists = getEngine().playlists;
  const set = PLAYLIST_SETS.some(([id]) => id === wanted) ? wanted : "";
  const items = (set ? playlists.filter((playlist) => setOf(playlist.tier) === set) : playlists).toSorted(
    (a, b) => Number(setOf(b.tier) === "start") - Number(setOf(a.tier) === "start"),
  );
  const chips = [
    { href: viewHref("playlists"), label: "All", on: !set },
    ...PLAYLIST_SETS.filter(([id]) => playlists.some((playlist) => setOf(playlist.tier) === id)).map(([id, label]) => ({
      href: viewHref("playlists", { set: id }),
      label,
      on: set === id,
    })),
  ];
  return (
    <div>
      <ChipBar label="Playlist groups" chips={chips} sticky={false} />
      <ul className={gridClass}>
        {items.map((playlist) => (
          <PlaylistTile key={playlist.slug} playlist={playlist} wide />
        ))}
      </ul>
    </div>
  );
}

/** New videos from the YouTube accounts this browser follows. The list is kept in the browser and sent to this site to fetch their videos. */
export function SubscriptionsView() {
  return <SubscriptionsFeed />;
}
