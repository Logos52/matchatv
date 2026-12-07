"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useRef, useState } from "react";

import type { FeedCard } from "@/lib/types";
import { ClockIcon, ExternalIcon, HideIcon, MoreIcon, QueueAddIcon } from "@/components/icons";
import { useLibrary } from "@/components/library";
import { useSnackbar } from "@/components/snackbar";
import { StatusPanel } from "@/components/status-panel";
import { cardTitleClass, gridClass, pillBgClass, relatedTitleClass, rowListClass, rowTitleClass } from "@/components/ui";
import { addToQueue } from "@/lib/queue-store";


const SAVE_LABEL = "Save to Watch later";
const UNSAVE_LABEL = "Remove from Watch later";

function frameFor(vid: string, frames: boolean) {
  return frames ? `https://i.ytimg.com/vi/${vid}/hq2.jpg` : `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
}

const channelHref = (slug: string) => `/creator/${slug}`;

const FromContext = createContext("");

/**
 * Cards inside open their video with `query` on the link, for example "on=science/veritasium". The watch
 * page reads it to know which show the viewer came from, so it can play on in that show.
 */
export function WatchFrom({ query, children }: { query: string; children: React.ReactNode }) {
  return <FromContext.Provider value={query}>{children}</FromContext.Provider>;
}

function useWatchHref(vid: string): string {
  const from = useContext(FromContext);
  return from ? `/watch/${vid}?${from}` : `/watch/${vid}`;
}

/**
 * Thumbnail link with the Watch later button as a sibling, never nested inside the link
 * (a button inside an anchor is invalid HTML and swallows clicks on some browsers).
 * The link is skipped by Tab because the title link right below it goes to the same place.
 */
function Thumb({ item, className = "rounded-xl", priority = false, href, hideLater = false }: { item: FeedCard; className?: string; priority?: boolean; href?: string; hideLater?: boolean }) {
  const library = useLibrary();
  const own = useWatchHref(item.vid);
  const saved = library.later.includes(item.vid);
  return (
    <div className={`group/thumb relative aspect-video overflow-hidden bg-surface ${className}`}>
      <Link href={href ?? own} prefetch={false} tabIndex={-1} aria-hidden className="block size-full">
        {/* eslint-disable-next-line @next/next/no-img-element -- remote ytimg thumbnails, optimizer would add a hop and cost */}
        <img
          src={frameFor(item.vid, library.frames)}
          alt=""
          width={480}
          height={360}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          className="size-full object-cover transition-transform duration-300 ease-out-quart group-hover/card:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover/card:scale-100"
          onError={(event) => {
            const image = event.currentTarget;
            if (!image.src.includes("hqdefault")) image.src = `https://i.ytimg.com/vi/${item.vid}/hqdefault.jpg`;
            else image.style.visibility = "hidden";
          }}
        />
      </Link>
      <LaterButton saved={saved} onToggle={() => library.toggleLater(item.vid)} className={hideLater ? "max-sm:hidden" : ""} />
    </div>
  );
}

const titleClass = cardTitleClass;
const channelClass = "mt-1 block truncate text-sm text-muted";

/** The YouTube account under a title. A video listed by hand in a content file may have no account page here. */
function AccountLine({ item, className }: { item: FeedCard; className: string }) {
  if (!item.channel) return null;
  if (!item.channelSlug) return <p className={className}>{item.channel}</p>;
  return (
    <Link href={channelHref(item.channelSlug)} prefetch={false} className={`${className} hover:text-foreground`}>
      {item.channel}
    </Link>
  );
}

/** A short line above a title, such as the network a video is on. Server parts render it and pass it in. */
const kickerClass = "mb-1 flex min-w-0 flex-wrap items-center gap-x-3.5 gap-y-1 text-[13px] leading-5";

export function VideoCard({ item, priority = false, kicker }: { item: FeedCard; priority?: boolean; kicker?: React.ReactNode }) {
  const library = useLibrary();
  const href = useWatchHref(item.vid);
  const [justHid, setJustHid] = useState(false);
  if (library.dislikes.includes(item.vid)) {
    return <HiddenCard focus={justHid} onUndo={() => { setJustHid(false); library.toggleDislike(item.vid); }} />;
  }
  return (
    <article className="group/card relative -m-2 min-w-0 rounded-2xl p-2 pb-3 hover:bg-surface/60">
      <Thumb item={item} priority={priority} />
      <div className="relative mt-3 min-w-0 pr-7">
        {kicker ? <div className={kickerClass}>{kicker}</div> : null}
        <Link href={href} prefetch={false} className="block rounded-md">
          <h2 className={titleClass}>{item.title}</h2>
        </Link>
        <AccountLine item={item} className={channelClass} />
        <CardMenu item={item} onHide={() => setJustHid(true)} className="absolute -right-2 -top-1" />
      </div>
    </article>
  );
}

function HiddenCard({ focus, onUndo }: { focus: boolean; onUndo: () => void }) {
  const undo = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Only after the viewer hid this card from its menu, so focus is not left on <body>.
    if (focus) undo.current?.focus();
  }, [focus]);
  return (
    <div className="-m-2 p-2 pb-3">
      <div role="status" className="grid aspect-video place-items-center rounded-xl bg-surface p-4 text-center">
        <div>
          <p className="text-sm font-medium">Video hidden</p>
          <p className="mt-1 text-xs text-muted">We will show fewer like this</p>
          <button ref={undo} type="button" className={`${pillBgClass} mt-3`} onClick={onUndo}>
            Undo
          </button>
        </div>
      </div>
      {/* Same height as a card's title (2 lines) + channel row so the grid row does not jump. */}
      <div aria-hidden className="mt-3 h-[66px]" />
    </div>
  );
}

/** Row style for items inside an ActionMenu. */
export const menuItemClass =
  "flex h-10 w-full items-center gap-3 px-4 text-left text-sm hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none";

/**
 * Three-dot menu: opens from its trigger, focuses the first item, arrows/Home/End move, Escape and
 * outside press close and return focus to the trigger. Activating any [role=menuitem] child runs its
 * own onClick, then the menu closes and focus returns to the trigger.
 */
export function ActionMenu({
  label,
  className,
  triggerClass,
  trigger: triggerContent = <MoreIcon />,
  align = "right",
  children,
}: {
  label: string;
  className: string;
  triggerClass: (open: boolean) => string;
  /** Trigger content; defaults to the three-dot icon. */
  trigger?: React.ReactNode;
  align?: "left" | "right";
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const onMenuKey = (event: React.KeyboardEvent) => {
    const items = Array.from(menu.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? []);
    const index = items.indexOf(document.activeElement as HTMLElement);
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) {
      event.preventDefault();
      items[(index + step + items.length) % items.length]?.focus();
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      items[event.key === "Home" ? 0 : items.length - 1]?.focus();
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div ref={root} className={className}>
      <button
        ref={trigger}
        type="button"
        className={triggerClass(open)}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {triggerContent}
      </button>
      {open ? (
        <div
          ref={menu}
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKey}
          onClick={(event) => {
            if (!(event.target as Element).closest("[role=menuitem]")) return;
            setOpen(false);
            trigger.current?.focus();
          }}
          className={`absolute ${align === "left" ? "left-0 origin-top-left" : "right-0 origin-top-right"} top-10 z-(--z-sticky) w-60 overflow-hidden rounded-xl bg-surface py-2 shadow-[0_4px_32px_rgba(0,0,0,0.25)] transition-[opacity,scale] duration-150 ease-out-quart starting:scale-95 starting:opacity-0`}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

function CardMenu({ item, className, onHide }: { item: FeedCard; className: string; onHide?: () => void }) {
  const library = useLibrary();
  const saved = library.later.includes(item.vid);
  const hidden = library.dislikes.includes(item.vid);
  const snackbar = useSnackbar();
  return (
    <>
    <ActionMenu
      label={`More actions for ${item.title}`}
      className={className}
      triggerClass={(open) =>
        `press grid size-9 place-items-center rounded-full hover:bg-surface ${open ? "bg-surface" : "min-[801px]:opacity-0 min-[801px]:group-hover/card:opacity-100 min-[801px]:focus-visible:opacity-100"}`
      }
    >
      <button role="menuitem" type="button" className={menuItemClass} onClick={() => library.toggleLater(item.vid)}>
            <ClockIcon filled={saved} />
            {saved ? UNSAVE_LABEL : SAVE_LABEL}
          </button>
          <button
            role="menuitem"
            type="button"
            className={menuItemClass}
            onClick={() => {
              addToQueue({ vid: item.vid, title: item.title, channel: item.channel });
              snackbar.show("Added to queue");
            }}
          >
            <QueueAddIcon />
            Add to queue
          </button>
          <button
            role="menuitem"
            type="button"
            className={menuItemClass}
            onClick={() => {
              if (!hidden) onHide?.();
              library.toggleDislike(item.vid);
            }}
          >
            <HideIcon />
            {hidden ? "Undo not interested" : "Not interested"}
          </button>
          <a role="menuitem" className={menuItemClass} href={`https://www.youtube.com/watch?v=${item.vid}`} target="_blank" rel="noreferrer">
            <ExternalIcon />
            Open on YouTube
          </a>
    </ActionMenu>
    {snackbar.node}
    </>
  );
}

/**
 * Horizontal row: thumbnail on the left, text on the right. Used by search, playlists, and the
 * library pages. `action` replaces the three-dot menu, `children` renders under the channel.
 */
export function VideoRow({ item, action, href: given, stack = false, thumbMax = "sm:max-w-[360px]", children }: { item: FeedCard; action?: React.ReactNode; href?: string; /** Full-width card layout below 640px (search). Otherwise a row with a 160px thumbnail. */ stack?: boolean; /** Tailwind max-width class for the thumbnail from 640px up (default 360px; trending uses a narrower one). */ thumbMax?: string; children?: React.ReactNode }) {
  const own = useWatchHref(item.vid);
  const href = given ?? own;
  return (
    <article className={`group/card relative flex min-w-0 gap-3 min-[801px]:gap-4 ${stack ? "max-sm:flex-col" : ""}`}>
      <div className={`shrink-0 sm:w-[40%] ${thumbMax} ${stack ? "max-sm:w-full" : "w-40"}`}>
        <Thumb item={item} href={href} hideLater={!stack} />
      </div>
      <div className="relative min-w-0 flex-1 pr-9">
        <Link href={href} prefetch={false} className="block rounded-md">
          <h2 className={rowTitleClass}>{item.title}</h2>
        </Link>
        <AccountLine item={item} className="mt-1 block truncate text-xs text-muted min-[801px]:mt-2" />
        {children}
        <div className="absolute right-0 top-0">{action ?? <CardMenu item={item} className="relative" />}</div>
      </div>
    </article>
  );
}

export function SearchList({ items }: { items: FeedCard[] }) {
  if (!items.length) return <EmptyState title="No results found" body="Try different keywords or remove filters" href="/" action="Go to Home" />;
  return (
    <ul className={rowListClass}>
      {items.map((item) => (
        <li key={item.vid}>
          <VideoRow item={item} stack>
            {item.summary ? <p className="mt-2 line-clamp-2 hidden text-xs text-muted min-[720px]:block">{item.summary}</p> : null}
          </VideoRow>
        </li>
      ))}
    </ul>
  );
}

export function LaterButton({ saved, onToggle, className = "" }: { saved: boolean; onToggle: () => void; className?: string }) {
  return (
    <button
      type="button"
      className={`absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-black/75 text-white press ${saved ? "" : "min-[801px]:opacity-0 min-[801px]:group-hover/thumb:opacity-100 min-[801px]:focus-visible:opacity-100"} ${className}`}
      aria-label={saved ? UNSAVE_LABEL : SAVE_LABEL}
      title={saved ? UNSAVE_LABEL : SAVE_LABEL}
      aria-pressed={saved}
      onClick={onToggle}
    >
      <ClockIcon filled={saved} />
    </button>
  );
}

export function RelatedRow({ item, kicker }: { item: FeedCard; kicker?: React.ReactNode }) {
  const href = useWatchHref(item.vid);
  return (
    <article className="group/card relative flex min-w-0 gap-2">
      <div className="w-[168px] shrink-0">
        <Thumb item={item} className="rounded-lg" />
      </div>
      <div className="min-w-0 flex-1 pr-7">
        {kicker ? <div className={kickerClass}>{kicker}</div> : null}
        <Link href={href} prefetch={false} className="block rounded-md">
          <h2 className={relatedTitleClass}>{item.title}</h2>
        </Link>
        <AccountLine item={item} className="mt-1 block truncate text-xs text-muted" />
      </div>
      <CardMenu item={item} className="absolute -right-2 top-0" />
    </article>
  );
}

/** One empty state for every list: what happened, what to try, and a way out. */
export function EmptyState({ title, body, href, action }: { title: string; body: string; href?: string; action?: string }) {
  return <StatusPanel title={title} body={body} action={href && action ? { label: action, href } : undefined} />;
}

export function VideoGrid({ items, className = gridClass }: { items: FeedCard[]; className?: string }) {
  if (!items.length) return <EmptyState title="No videos found" body="Try removing some filters" href="/" action="Go to Home" />;
  return (
    <ul className={className}>
      {items.map((item, index) => (
        <li key={item.vid} className="min-w-0">
          <VideoCard item={item} priority={index < 4} />
        </li>
      ))}
    </ul>
  );
}
