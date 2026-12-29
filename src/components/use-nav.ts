"use client";

import { useState, useSyncExternalStore } from "react";

// Where the app is. Pages change without a page load, so the player is never torn down. The address bar,
// the back button and links opened in a new tab all work as usual.

export type Place = { label: string; path: string };
export type Nav = {
  path: string;
  /** The page this one was opened from. */
  back: Place | null;
  /** Counts up with every page opened, so a place in the history has a number. */
  n: number;
  /** How the page was reached. "back" also covers forward: the page gets its scroll position again. */
  by: "load" | "open" | "back";
};

type Kept = { matcha?: { back: Place | null; n: number } };

let current: Nav | null = null;
const listeners = new Set<() => void>();
const scrolls = new Map<number, [number, number]>();

const kept = (state: unknown) => (state as Kept | null)?.matcha;

function load(): Nav {
  const state = kept(window.history.state);
  return (current ??= { path: `${window.location.pathname}${window.location.search}`, back: state?.back ?? null, n: state?.n ?? 0, by: "load" });
}

const sheet = () => document.querySelector(".sheet");
const rememberScroll = () => {
  if (current) scrolls.set(current.n, [sheet()?.scrollTop ?? 0, window.scrollY]);
};

/** Call once the new page is drawn. */
export function settleScroll(nav: Nav): void {
  if (nav.by === "load") return;
  const [inside, outside] = (nav.by === "back" && scrolls.get(nav.n)) || [0, 0];
  const box = sheet();
  if (box) box.scrollTop = inside;
  window.scrollTo(0, outside);
}

export function open(path: string, here: Place, replace = false): void {
  const was = load();
  rememberScroll();
  const next: Nav = replace ? { ...was, path, by: "open" } : { path, back: here, n: was.n + 1, by: "open" };
  window.history[replace ? "replaceState" : "pushState"]({ matcha: { back: next.back, n: next.n } }, "", path);
  current = next;
  listeners.forEach((listener) => listener());
}

const pops = new Set<(path: string) => void>();
/** Calls `run` when the browser's back or forward was used, while the old page is still there. */
export function onPop(run: (path: string) => void): () => void {
  pops.add(run);
  return () => void pops.delete(run);
}

const popped = (event: PopStateEvent) => {
  rememberScroll();
  pops.forEach((run) => run(`${window.location.pathname}${window.location.search}`));
  const state = kept(event.state);
  current = { path: `${window.location.pathname}${window.location.search}`, back: state?.back ?? null, n: state?.n ?? 0, by: "back" };
  listeners.forEach((listener) => listener());
};

function subscribe(listener: () => void): () => void {
  if (!listeners.size) {
    window.history.scrollRestoration = "manual";
    window.addEventListener("popstate", popped);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener("popstate", popped);
  };
}

export function useNav(first: string): Nav {
  const [server] = useState<Nav>({ path: first, back: null, n: 0, by: "load" });
  return useSyncExternalStore(subscribe, load, () => server);
}

/** False while the page is still the one the server sent, true from then on. */
export const useLive = (): boolean => useSyncExternalStore(() => () => undefined, () => true, () => false);

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (listener) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", listener);
      return () => list.removeEventListener("change", listener);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
