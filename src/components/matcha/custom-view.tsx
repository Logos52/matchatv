import Link from "next/link";

import { ShelfScroller } from "@/components/shelf-scroller";
import { chipClass, chipOnClass, compactGridClass, mutedTextClass, sectionTitleClass, tileWidth } from "@/components/ui";
import { EmptyState, VideoCard, WatchFrom } from "@/components/video-card";
import { videos } from "@/lib/format";
import type { ResolvedNetwork } from "@/lib/matcha/select";
import { GROUPS, LAYOUTS, entriesOf, fromShow, groupEntries, recipe, sameAs, viewHref, type Entry, type GroupId, type LayoutId } from "@/lib/matcha/views";

import { linkClass } from "./parts";

/** How many videos each network brings to the builder. Enough to compare layouts, small enough to scan. */
const PER_NETWORK = 8;

function Options<T extends string>({ label, options, current, href }: { label: string; options: readonly { id: T; label: string }[]; current: T; href: (id: T) => string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-xs font-medium text-muted">{label}</span>
      {options.map((option) => (
        <Link key={option.id} href={href(option.id)} prefetch={false} scroll={false} aria-current={option.id === current ? "true" : undefined} className={option.id === current ? chipOnClass : chipClass}>
          {option.label}
        </Link>
      ))}
    </div>
  );
}

function GroupHead({ name, count }: { name: string; count: number }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-4">
      <h2 className={sectionTitleClass}>{name}</h2>
      <span className="shrink-0 text-xs text-muted">{videos(count)}</span>
    </div>
  );
}

/** A video in a list names the thing it is not already grouped by: its show, or the network when shows are the groups. */
const sub = (entry: Entry, group: GroupId) => (group === "show" ? entry.network : entry.show);

const from = (entry: Entry) => fromShow(entry.networkId, entry.showId);

/** Any view is a way to group the videos and a way to lay the groups out. This one lets the viewer choose both. */
export function CustomView({ networks, tier, group, layout }: { networks: ResolvedNetwork[]; tier?: string; group: GroupId; layout: LayoutId }) {
  const groups = groupEntries(entriesOf(networks, PER_NETWORK, group), group);
  const total = groups.reduce((sum, item) => sum + item.items.length, 0);
  const match = sameAs(layout, group);
  const href = (next: { group?: GroupId; layout?: LayoutId }) => viewHref("custom", { tier, group: next.group ?? group, layout: next.layout ?? layout });
  return (
    <div>
      <h1 className="text-xl font-bold">Build a view</h1>
      <p className={mutedTextClass}>Pick what to group by and how to lay it out</p>
      <div className="mt-4 flex flex-wrap items-center gap-x-10 gap-y-3">
        <Options label="Group by" options={GROUPS} current={group} href={(id) => href({ group: id })} />
        <Options label="Layout" options={LAYOUTS} current={layout} href={(id) => href({ layout: id })} />
      </div>
      <div className="my-5 flex flex-wrap items-center gap-x-6 gap-y-1 border-y border-line py-3">
        <strong className="text-base">{recipe(layout, group)}</strong>
        <span className={mutedTextClass}>
          {videos(total)}
          {group === "none" ? "" : ` in ${groups.length} ${groups.length === 1 ? "group" : "groups"}`}
        </span>
        {match ? (
          <Link href={viewHref(match.view, { tier })} prefetch={false} className={linkClass}>
            {match.label}
          </Link>
        ) : (
          <span className={mutedTextClass}>A new view</span>
        )}
      </div>

      {!total ? <EmptyState title="No videos yet" body="Networks with videos will show up here" /> : null}

      {layout === "rows"
        ? groups.map((item) => (
            <section key={item.name} className="border-t border-line py-6 first:border-t-0 first:pt-0">
              <GroupHead name={item.name} count={item.items.length} />
              <ShelfScroller>
                {item.items.map((entry) => (
                  <li key={entry.card.vid} className={tileWidth}>
                    <WatchFrom query={from(entry)}>
                      <VideoCard item={entry.card} />
                    </WatchFrom>
                  </li>
                ))}
              </ShelfScroller>
            </section>
          ))
        : null}

      {layout === "list" ? (
        <div className="grid gap-x-10 gap-y-8 min-[700px]:grid-cols-2 min-[1150px]:grid-cols-3">
          {groups.map((item) => (
            <section key={item.name} className="min-w-0">
              <GroupHead name={item.name} count={item.items.length} />
              <ul>
                {item.items.map((entry) => (
                  <li key={entry.card.vid}>
                    <Link href={`/watch/${entry.card.vid}?${from(entry)}`} prefetch={false} className="press flex min-h-11 items-center justify-between gap-4 border-t border-line py-2 text-sm">
                      <span className="min-w-0 truncate font-medium">{entry.card.title}</span>
                      <span className="max-w-[45%] shrink-0 truncate text-muted">{sub(entry, group)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : null}

      {layout === "grid" ? (
        <ul className={compactGridClass}>
          {groups.flatMap((item) =>
            item.items.map((entry) => (
              <li key={`${item.name}-${entry.card.vid}`} className="min-w-0">
                {group === "none" ? null : <p className="mb-2 truncate text-xs font-medium text-muted">{item.name}</p>}
                <WatchFrom query={from(entry)}>
                  <VideoCard item={entry.card} />
                </WatchFrom>
              </li>
            )),
          )}
        </ul>
      ) : null}
    </div>
  );
}
