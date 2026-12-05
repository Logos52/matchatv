import { Suspense } from "react";
import Link from "next/link";

import { chipClass, chipOnClass, mutedTextClass } from "@/components/ui";
import { getMatcha } from "@/lib/matcha/store";
import { VIEWS, asGroup, asLayout, isTiered, viewHref, type ViewId } from "@/lib/matcha/views";

import { CustomView } from "./custom-view";
import { FeedView } from "./feed-view";
import { PlaylistsView, SubscriptionsView, TopicsView, TrendingView } from "./library-views";
import { ModesView } from "./modes-view";
import { NetworksView } from "./networks-view";
import { TierNav } from "./tier-nav";

type Search = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/**
 * The home: the view switcher on top, then the chosen view. A view built from the networks is narrowed
 * to one tier when a tier is picked. A view of the public library has no tiers and ignores the pick.
 */
export function MatchaHome({ view, search }: { view: ViewId; search: Search }) {
  const data = getMatcha();
  const tier = isTiered(view) ? data.tiers.find((item) => item.id === one(search.tier)) : undefined;
  const tiers = tier ? [tier] : data.tiers;
  const networks = tier ? data.networks.filter((item) => item.tier.id === tier.id) : data.networks;
  return (
    <div>
      <div className="sticky top-14 z-(--z-sticky) -mx-4 mb-6 border-b border-line bg-background px-4 min-[801px]:-mx-6 min-[801px]:px-6">
        <Suspense fallback={null}>
          <TierNav tiers={data.tiers.map(({ id, name }) => ({ id, name }))} className="flex min-[801px]:hidden" />
        </Suspense>
        <nav aria-label="Views" className="no-scrollbar flex items-center gap-2 overflow-x-auto py-2.5">
          <span className="mr-1 shrink-0 text-xs font-medium text-muted">View</span>
          {VIEWS.map((item) => (
            <Link
              key={item.id}
              href={viewHref(item.id, { tier: item.tiered ? tier?.id : undefined })}
              prefetch={false}
              aria-current={item.id === view ? "page" : undefined}
              className={item.id === view ? chipOnClass : chipClass}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
      {data.problems.length ? (
        <p role="status" className={`mb-6 rounded-xl bg-surface px-4 py-3 ${mutedTextClass}`}>
          {data.problems.length === 1 ? "1 content file has a mistake" : `${data.problems.length} mistakes in the content files`}. Run <code>bun run check:content</code> to see them.
        </p>
      ) : null}
      {/* The switcher names the view for the eye. This names it for a screen reader. Build a view has a heading of its own. */}
      {view === "custom" ? null : <h1 className="sr-only">{VIEWS.find((item) => item.id === view)?.label}</h1>}
      {view === "modes" ? <ModesView tiers={tiers} networks={networks} narrowed={!!tier} /> : null}
      {view === "networks" ? <NetworksView tiers={tiers} networks={networks} /> : null}
      {view === "feed" ? <FeedView search={search} /> : null}
      {view === "trending" ? <TrendingView tab={one(search.tab)} /> : null}
      {view === "topics" ? <TopicsView /> : null}
      {view === "playlists" ? <PlaylistsView set={one(search.set)} /> : null}
      {view === "subscriptions" ? <SubscriptionsView /> : null}
      {view === "custom" ? <CustomView networks={networks} tier={tier?.id} group={asGroup(one(search.group))} layout={asLayout(one(search.layout))} /> : null}
    </div>
  );
}
