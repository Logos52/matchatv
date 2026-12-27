"use client";

import { useSyncExternalStore } from "react";

import { EMPTY, KEY, pruned, read, type My } from "@/lib/my";

// One copy for the whole page. The browser's storage is the source, and other tabs are heard.
let current: My | null = null;
let timer = 0;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());

function load(): My {
  if (current) return current;
  try {
    current = read(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    // Storage can be blocked. Everything still works until the page is closed.
    current = EMPTY;
  }
  return current;
}

export function flush(): void {
  window.clearTimeout(timer);
  timer = 0;
  if (!current) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(pruned(current)));
  } catch {
    // Full or blocked: keep going without saving.
  }
}

/** Changes what is stored. `slowly` is for the video's position, which moves all the time. */
export function change(next: (my: My) => My, slowly = false): void {
  const was = load();
  const value = next(was);
  if (value === was) return;
  current = value;
  tell();
  if (!slowly) flush();
  else timer ||= window.setTimeout(flush, 4000);
}

export const myNow = (): My => load();

function subscribe(listener: () => void): () => void {
  if (!listeners.size) {
    window.addEventListener("storage", heard);
    window.addEventListener("pagehide", flush);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    window.removeEventListener("storage", heard);
    window.removeEventListener("pagehide", flush);
  };
}

function heard(event: StorageEvent): void {
  if (event.key !== KEY && event.key !== null) return;
  current = null;
  load();
  tell();
}

export const useMy = (): My => useSyncExternalStore(subscribe, load, () => EMPTY);
