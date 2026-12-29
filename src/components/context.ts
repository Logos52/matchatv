"use client";

import { createContext, useContext } from "react";

import type { My } from "@/lib/my";
import type { Route } from "@/lib/route";
import type { Channel, Detail, Extra, Sheet, Shelf, Video } from "@/lib/shelf-types";

/** `n` stands at the right, in grey: how many there are. */
export type MenuItem = "-" | { head: string } | { text: string; n?: number; on?: boolean; run: () => void };
export type Action = { text: string; run: () => void };
export type PlayOptions = {
  /** The list it was pressed in. What follows it there plays next. */
  list?: string[];
  /** The series it was pressed in. */
  series?: string;
  /** Open with the notes. */
  notes?: boolean;
  /** Start here, in seconds, and not where they stopped. */
  at?: number;
  /** Stop here, in seconds. For a part of a video. */
  until?: number;
  /** The element that was pressed: its picture grows into the player. */
  from?: Element | null;
};

export type AppApi = {
  route: Route;
  shelf: Shelf;
  extra: Extra;
  my: My;
  /** False until the page is running in the browser and knows what is stored there. */
  live: boolean;
  /** The time, once a minute. */
  now: number;
  /** A number for the day the page was made. Picks change with it. */
  day: number;
  video: (vid: string) => Video | undefined;
  channel: (id: string) => Channel | undefined;
  /** The videos of today's series on Home, and a few words before them. */
  sheet: Sheet | undefined;
  detail: (vid: string) => Detail | undefined;
  /** What plays after this when nothing is queued. */
  follows: string[];
  go: (path: string) => void;
  play: (vid: string, options?: PlayOptions) => void;
  menu: (anchor: HTMLElement, label: string, items: MenuItem[]) => void;
  toast: (text: string, action?: Action) => void;
  /** Asks where a video should go: a list, or the top of a section. */
  add: (vid: string) => void;
  copy: (text: string, done: string) => void;
};

export const AppContext = createContext<AppApi | null>(null);

export function useApp(): AppApi {
  const api = useContext(AppContext);
  if (!api) throw new Error("Outside the app");
  return api;
}
