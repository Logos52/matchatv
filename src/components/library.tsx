"use client";

import { createContext, useContext, useEffect, useSyncExternalStore } from "react";

import { MoonIcon, SunIcon } from "@/components/icons";
import { iconButtonClass } from "@/components/ui";
import { isBand, type Band } from "@/lib/matcha/reader";

type Library = {
  likes: string[];
  dislikes: string[];
  later: string[];
  seen: string[];
  /** Slugs of the creators subscribed to, oldest first. */
  subs: string[];
  frames: boolean;
  /** Watch time (epoch ms) per seen id. Ids from before this existed have none. */
  seenAt: Record<string, number>;
  /** When true, watching does not record history. */
  paused: boolean;
  /** What plays after a video opened from a show. */
  upNext: UpNext;
  /** How the Chinese view behaves. */
  zh: ZhPrefs;
};

export type ZhPrefs = {
  /** The viewer's level. Words above it are marked, and it decides whether a video is in range. */
  level: Band;
  /** True shows the English under every line. False leaves it to the Translate button. */
  english: boolean;
  /** The reading a word card leads with. */
  reading: "pinyin" | "zhuyin";
  /** Pause the video while a word card is open. */
  pauseOnCard: boolean;
  /** Stop after every line, to say it back. */
  pauseEach: boolean;
};

const ZH: ZhPrefs = { level: "Novice 1", english: false, reading: "pinyin", pauseOnCard: true, pauseEach: false };

function zhFrom(stored: unknown): ZhPrefs {
  if (!stored || typeof stored !== "object") return ZH;
  const value = stored as Partial<Record<keyof ZhPrefs, unknown>>;
  return {
    level: isBand(value.level) ? value.level : ZH.level,
    english: value.english === true,
    reading: value.reading === "zhuyin" ? "zhuyin" : "pinyin",
    pauseOnCard: value.pauseOnCard !== false,
    pauseEach: value.pauseEach === true,
  };
}

/** "show": the next video of that show. "related": a related video, as on any other watch page. */
export type UpNext = "show" | "related";

const EMPTY: Library = { likes: [], dislikes: [], seen: [], later: [], subs: [], frames: true, seenAt: {}, paused: false, upNext: "show", zh: ZH };
const KEY = "oht.library.v1";

export type ListKind = "likes" | "dislikes" | "later" | "seen";

let state = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

// Read storage lazily on the client. Every mutation goes through current(), so a write can never
// start from the empty server snapshot and wipe what is already stored.
function current(): Library {
  if (loaded || typeof window === "undefined") return state;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return state;
    const parsed = JSON.parse(raw) as Partial<Library>;
    state = {
      likes: parsed.likes ?? [],
      dislikes: parsed.dislikes ?? [],
      later: parsed.later ?? [],
      seen: parsed.seen ?? [],
      subs: parsed.subs ?? [],
      frames: parsed.frames !== false,
      seenAt: parsed.seenAt && typeof parsed.seenAt === "object" ? parsed.seenAt : {},
      paused: parsed.paused === true,
      upNext: parsed.upNext === "related" ? "related" : "show",
      zh: zhFrom(parsed.zh),
    };
  } catch {
    state = EMPTY;
  }
  return state;
}

function commit(next: Library) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private mode or full quota: keep the in-memory state for this tab.
  }
  emit();
}

function onStorage(event: StorageEvent) {
  if (event.key !== KEY) return;
  loaded = false;
  current();
  emit();
}

function subscribe(listener: () => void) {
  if (!listeners.size) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener("storage", onStorage);
  };
}

const without = (list: string[], vid: string) => list.filter((id) => id !== vid);

const actions = {
  toggleLike(vid: string) {
    const value = current();
    const likes = value.likes.includes(vid) ? without(value.likes, vid) : value.likes.concat(vid);
    commit({ ...value, likes, dislikes: without(value.dislikes, vid) });
  },
  toggleDislike(vid: string) {
    const value = current();
    const dislikes = value.dislikes.includes(vid) ? without(value.dislikes, vid) : value.dislikes.concat(vid);
    commit({ ...value, dislikes, likes: without(value.likes, vid) });
  },
  toggleLater(vid: string) {
    const value = current();
    commit({ ...value, later: value.later.includes(vid) ? without(value.later, vid) : value.later.concat(vid) });
  },
  toggleSub(slug: string) {
    const value = current();
    commit({ ...value, subs: value.subs.includes(slug) ? without(value.subs, slug) : value.subs.concat(slug) });
  },
  markSeen(vid: string) {
    const value = current();
    if (value.paused) return;
    const now = Date.now();
    // Skip a repeat of the newest id within a minute (effect re-runs).
    if (value.seen.at(-1) === vid && now - (value.seenAt[vid] ?? 0) < 60_000) return;
    // Re-watching moves the id to the end, so History lists it first again.
    const seen = without(value.seen, vid).concat(vid).slice(-500);
    const seenAt = Object.fromEntries(seen.flatMap((id) => (id === vid ? [[id, now]] : id in value.seenAt ? [[id, value.seenAt[id]]] : [])));
    commit({ ...value, seen, seenAt });
  },
  setPaused(paused: boolean) {
    commit({ ...current(), paused });
  },
  /** Replace one list wholesale. Used by remove, clear all, and their Undo. */
  setList(kind: ListKind, ids: string[]) {
    // seenAt is left alone so Undo restores times; markSeen prunes it to the seen list.
    commit({ ...current(), [kind]: ids });
  },
  setFrames(frames: boolean) {
    commit({ ...current(), frames });
  },
  setUpNext(upNext: UpNext) {
    commit({ ...current(), upNext });
  },
  setZh(change: Partial<ZhPrefs>) {
    const value = current();
    commit({ ...value, zh: { ...value.zh, ...change } });
  },
};

const noop = () => () => undefined;

/** False during SSR and hydration, true after. Use it to avoid flashing an empty state. */
export function useHydrated() {
  return useSyncExternalStore(noop, () => true, () => false);
}

export function useLibrary() {
  const value = useSyncExternalStore(subscribe, current, () => EMPTY);
  return { ...value, ...actions };
}

/** Settings row for the middle-frame thumbnails. A client island so the Settings page can stay a server component. */
export function FramesSetting() {
  const library = useLibrary();
  const ready = useHydrated();
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-surface px-4 py-3 hover:bg-surface-hover">
      <span className="min-w-0">
        <span className="block text-sm font-medium">Middle frames</span>
        <span className="block text-sm text-muted">Show a frame from the middle of each video</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        className="size-5 shrink-0 accent-primary"
        checked={library.frames}
        disabled={!ready}
        onChange={(event) => library.setFrames(event.target.checked)}
      />
    </label>
  );
}

const UP_NEXT: readonly { id: UpNext; label: string; about: string }[] = [
  { id: "show", label: "Next in the show", about: "Plays on through the show, the way a TV network keeps a show running. Recommended." },
  { id: "related", label: "A related video", about: "Follows the related list beside the player, which can lead away from the show." },
];

/** Settings row for what plays after a video opened from a show. A client island, like FramesSetting. */
export function UpNextSetting() {
  const library = useLibrary();
  const ready = useHydrated();
  return (
    <fieldset disabled={!ready} className="rounded-xl bg-surface px-4 py-3">
      <legend className="float-left w-full">
        <span className="block text-sm font-medium">What plays next</span>
        <span className="block text-sm text-muted">After a video you opened from a show</span>
      </legend>
      <div className="clear-both flex flex-col gap-1 pt-3">
        {UP_NEXT.map((option) => (
          <label key={option.id} className="-mx-2 flex cursor-pointer items-start gap-3 rounded-lg px-2 py-2 hover:bg-surface-hover">
            <input
              type="radio"
              name="up-next"
              value={option.id}
              className="mt-0.5 size-5 shrink-0 accent-primary"
              checked={library.upNext === option.id}
              onChange={() => library.setUpNext(option.id)}
            />
            <span className="min-w-0">
              <span className="block text-sm font-medium">{option.label}</span>
              <span className="block text-sm text-muted">{option.about}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const ThemeContext = createContext<{ theme: "dark" | "light"; toggle: () => void }>({
  theme: "light",
  toggle: () => undefined,
});

export function ThemeButton() {
  const { theme, toggle } = useContext(ThemeContext);
  return (
    <button
      type="button"
      className={iconButtonClass}
      aria-label={theme === "dark" ? "Switch to light" : "Switch to dark"}
      onClick={toggle}
    >
      {theme === "dark" ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

export function ThemeState({ children }: { children: React.ReactNode }) {
  // Fallback for pages Next renders without running the head boot script (not-found responses).
  useEffect(() => {
    const root = document.documentElement;
    if (root.dataset.theme) return;
    try {
      root.dataset.theme = localStorage.getItem("oht.theme") === "dark" ? "dark" : "light";
      window.dispatchEvent(new Event("oht-theme"));
    } catch {
      // Storage blocked: stay on the default light theme.
    }
  }, []);
  const theme = useSyncExternalStore(
    (listener) => {
      window.addEventListener("oht-theme", listener);
      return () => window.removeEventListener("oht-theme", listener);
    },
    () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light"),
    () => "light" as const,
  );
  return (
    <ThemeContext.Provider
      value={{
        theme,
        toggle() {
          const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
          const apply = () => {
            document.documentElement.dataset.theme = next;
            window.dispatchEvent(new Event("oht-theme"));
          };
          try {
            localStorage.setItem("oht.theme", next);
          } catch {
            // Storage blocked: the theme still applies for this page view.
          }
          // Crossfade where supported (CSS in globals.css); plain swap elsewhere.
          if (document.startViewTransition) document.startViewTransition(apply);
          else apply();
        },
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
