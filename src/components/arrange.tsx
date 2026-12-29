"use client";

import { useEffect, useRef } from "react";

import { useApp, type MenuItem } from "@/components/context";
import { Icon, Videos, type Look } from "@/components/parts";
import { usePlaceState } from "@/components/use-nav";
import { arranged, type Order, type Show, type Size } from "@/lib/derive";
import type { Video } from "@/lib/shelf-types";

const SHOW: Record<Show, string> = { all: "Everything", new: "Not seen yet", started: "Started", seen: "Seen" };
const SIZE: Record<Size, string> = { any: "Any length", s: "Under 10 min", m: "10 to 30 min", l: "Over 30 min" };
const ORDER: Record<Order, string> = { best: "Best first", short: "Shortest first", az: "A to Z" };
const keys = <K extends string>(names: Record<K, string>) => Object.keys(names) as K[];

type Choice = { show: Show; size: Size; order: Order };
const AS_IT_IS: Choice = { show: "all", size: "any", order: "best" };

/** A page's videos the way someone chose to see them. `asIs`: they changed nothing. */
export function useArranged(videos: Video[]) {
  const { my, extra } = useApp();
  const [choice, choose] = usePlaceState<Choice>("arranged", AS_IT_IS);
  return { list: arranged(videos, my, extra.lengths, choice), choice, choose, asIs: choice.show === "all" && choice.size === "any" && choice.order === "best" };
}

/** Words that open a menu. */
export function Pick({ text, label, items }: { text: string; label: string; items: () => MenuItem[] }) {
  const { menu } = useApp();
  return (
    <button type="button" className="plain sort" aria-haspopup="menu" onClick={(event) => menu(event.currentTarget, label, items())}>
      {text}
      <Icon name="down-line" />
    </button>
  );
}

export function Sort({ choice, choose, timed: known }: { choice: Choice; choose: (next: Choice) => void; timed?: boolean }) {
  const { extra } = useApp();
  const timed = known || Object.keys(extra.lengths).length > 0;
  const { show, size, order } = choice;
  return (
    <Pick
      text={show !== "all" ? SHOW[show] : size !== "any" ? SIZE[size] : ORDER[order]}
      label="What to show"
      items={() => [
        { head: "Show" },
        ...keys(SHOW).map((key) => ({ text: SHOW[key], on: show === key, run: () => choose({ ...choice, show: key }) })),
        ...(timed ? ["-" as const, { head: "Length" }, ...keys(SIZE).map((key) => ({ text: SIZE[key], on: size === key, run: () => choose({ ...choice, size: key }) }))] : []),
        "-",
        { head: "Order" },
        ...keys(ORDER)
          .filter((key) => timed || key !== "short")
          .map((key) => ({ text: ORDER[key], on: order === key, run: () => choose({ ...choice, order: key }) })),
      ]}
    />
  );
}

export const Empty = () => <p className="note">Nothing here with those choices.</p>;

/** A long list starts with this many. More join when someone comes near its end. */
const STEP = 60;

export function Growing({ videos, look, list }: { videos: Video[]; look: Look; list: string[] }) {
  const [count, setCount] = usePlaceState("shown", STEP);
  const near = useRef<HTMLDivElement>(null);
  const more = videos.length > count;
  useEffect(() => {
    if (!near.current || !more) return;
    const watch = new IntersectionObserver((seen) => {
      if (seen.some((entry) => entry.isIntersecting)) setCount(count + STEP);
    });
    watch.observe(near.current);
    return () => watch.disconnect();
  }, [more, count, setCount]);
  return (
    <div className="long">
      <Videos videos={videos.slice(0, count)} look={look} list={list} />
      {more ? <div className="near" ref={near} /> : null}
    </div>
  );
}
