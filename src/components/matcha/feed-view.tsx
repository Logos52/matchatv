import { FilterBar, Pager } from "@/components/filters";
import { HomeFeed } from "@/components/home/home-feed";
import { PlaylistTile, Shelf } from "@/components/shelf";
import { VideoGrid } from "@/components/video-card";
import { PAGE, buildFeed } from "@/lib/engine";
import { viewHref } from "@/lib/matcha/views";
import { browsePage, exploreTopics, freshSeed, paramsRecord } from "@/lib/pages";
import { getEngine } from "@/lib/server-catalog";

const PATH = viewHref("feed");

/** A filter is on when the URL carries any of these. With none, the feed is the ranked one. */
const FILTERS = ["type", "sort", "evergreen", "gems", "shelf", "news", "cited", "level", "area", "category", "channel"] as const;

type Search = Record<string, string | string[] | undefined>;

/**
 * The public library as one feed. With no filter it is the ranked, endless feed that was HTube's home.
 * Picking a filter chip turns it into the plain listing that was HTube's Browse page.
 */
export function FeedView({ search }: { search: Search }) {
  const record = paramsRecord(search);
  if (FILTERS.some((key) => record[key])) {
    const { page } = browsePage(search);
    return (
      <div>
        <FilterBar path={PATH} query={record} sticky={false} />
        <VideoGrid items={page.items} />
        <Pager path={PATH} query={record} offset={page.offset} total={page.total} />
      </div>
    );
  }
  const engine = getEngine();
  const feed = buildFeed(engine, { likes: [], dislikes: [], seen: [], seed: freshSeed(), offset: 0, limit: PAGE });
  const playlists = engine.playlists.filter((playlist) => (playlist.tier || "deep") === "start").concat(
    engine.playlists.filter((playlist) => (playlist.tier || "deep") !== "start"),
  );
  return (
    <div>
      <FilterBar path={PATH} query={{}} sticky={false} />
      <HomeFeed
        items={feed.items}
        explore={exploreTopics(freshSeed())}
        total={feed.total}
        playlists={
          <Shelf title="Playlists" href={viewHref("playlists")}>
            {playlists.slice(0, 12).map((playlist) => (
              <PlaylistTile key={playlist.slug} playlist={playlist} />
            ))}
          </Shelf>
        }
      />
    </div>
  );
}
