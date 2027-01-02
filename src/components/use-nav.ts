"use client";

import { useCallback, useState, useSyncExternalStore } from "react";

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
/** How far a page was scrolled, and which row was at the top. Rows change their height with the page's width. */
type Spot = { inside: number; outside: number; row?: { at: number; off: number } };
const scrolls = new Map<number, Spot>();
/** What pages keep for when someone comes back to them, by place in the history. */
const states = new Map<number, Map<string, unknown>>();

const kept = (state: unknown) => (state as Kept | null)?.matcha;

function load(): Nav {
  const state = kept(window.history.state);
  return (current ??= { path: `${window.location.pathname}${window.location.search}`, back: state?.back ?? null, n: state?.n ?? 0, by: "load" });
}

const sheet = () => document.querySelector(".sheet");
const rows = () => sheet()?.querySelectorAll(".rows > li, .grid > li") ?? [];
/** The top edge of what can be seen. On a phone the whole window scrolls, and the sheet's own edge goes with it. */
const edge = () => Math.max(0, sheet()?.getBoundingClientRect().top ?? 0);

const rememberScroll = () => {
  if (!current) return;
  const spot: Spot = { inside: sheet()?.scrollTop ?? 0, outside: window.scrollY };
  if (spot.inside || spot.outside) {
    const top = edge();
    const all = [...rows()];
    const at = all.findIndex((row) => row.getBoundingClientRect().bottom > top + 4);
    if (at >= 0) spot.row = { at, off: all[at].getBoundingClientRect().top - top };
  }
  scrolls.set(current.n, spot);
};

/** The page slides to its width for a moment when it comes back. Its rows are held in place until then. */
const SLIDE = 600;
let holding = 0;

function hold({ at, off }: { at: number; off: number }): void {
  const turn = holding;
  const until = performance.now() + SLIDE;
  const keep = () => {
    if (turn !== holding) return;
    const row = rows()[at];
    const by = row ? row.getBoundingClientRect().top - edge() - off : 0;
    const box = sheet();
    if (Math.abs(by) >= 1) {
      if (box && box.scrollHeight > box.clientHeight) box.scrollTop += by;
      else window.scrollBy(0, by);
    }
    if (performance.now() < until) requestAnimationFrame(keep);
  };
  // Someone who scrolls or presses something goes first.
  for (const kind of ["wheel", "touchstart", "pointerdown", "keydown"]) window.addEventListener(kind, () => void (holding += 1), { once: true, passive: true });
  keep();
}

/** Call once the new page is drawn. */
export function settleScroll(nav: Nav): void {
  if (nav.by === "load") return;
  holding += 1;
  const spot = nav.by === "back" ? scrolls.get(nav.n) : undefined;
  const box = sheet();
  if (box) box.scrollTop = spot?.inside ?? 0;
  window.scrollTo(0, spot?.outside ?? 0);
  if (spot?.row) hold(spot.row);
}

export function open(path: string, here: Place, replace = false): void {
  const was = load();
  rememberScroll();
  const next: Nav = replace ? { ...was, path, by: "open" } : { path, back: here, n: was.n + 1, by: "open" };
  // A page that is opened anew starts afresh.
  for (const n of states.keys()) if (n >= next.n) states.delete(n);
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

/** Like useState, for what someone chose on a page. Going back to the page brings it back, opening it anew does not. */
export function usePlaceState<T>(name: string, first: T): [T, (next: T) => void] {
  const [value, set] = useState<T>(() => (typeof window === "undefined" ? first : ((states.get(load().n)?.get(name) as T | undefined) ?? first)));
  const keep = useCallback(
    (next: T) => {
      const { n } = load();
      if (!states.has(n)) states.set(n, new Map());
      states.get(n)!.set(name, next);
      set(next);
    },
    [name],
  );
  return [value, keep];
}

/** False while the page is still the one the server sent, true from then on. */
export const useLive = (): boolean => useSyncExternalStore(() => () => undefined, () => true, () => false);

const heardFull = (listener: () => void) => {
  document.addEventListener("fullscreenchange", listener);
  return () => document.removeEventListener("fullscreenchange", listener);
};
/** True while the player fills the whole screen. */
export const useFull = (): boolean => useSyncExternalStore(heardFull, () => document.fullscreenElement !== null, () => false);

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
