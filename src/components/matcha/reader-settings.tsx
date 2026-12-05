"use client";

import { useHydrated, useLibrary } from "@/components/library";
import { BANDS } from "@/lib/matcha/schema";

const rowClass = "flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-surface px-4 py-3 hover:bg-surface-hover";

function Switch({ label, about, on, set, ready }: { label: string; about: string; on: boolean; set: (on: boolean) => void; ready: boolean }) {
  return (
    <label className={rowClass}>
      <span className="min-w-0">
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-sm text-muted">{about}</span>
      </span>
      <input type="checkbox" role="switch" className="size-5 shrink-0 accent-primary" checked={on} disabled={!ready} onChange={(event) => set(event.target.checked)} />
    </label>
  );
}

/** Settings for the Chinese view. A client island, like the other settings rows. */
export function ReaderSettings() {
  const library = useLibrary();
  const ready = useHydrated();
  const { zh } = library;
  return (
    <div className="flex flex-col gap-2">
      <label className={rowClass}>
        <span className="min-w-0">
          <span className="block text-sm font-medium">Your level</span>
          <span className="block text-sm text-muted">Words above it are marked, and it decides whether a video is in your range</span>
        </span>
        <select className="h-9 shrink-0 rounded-lg bg-background px-2 text-sm font-medium" value={zh.level} disabled={!ready} onChange={(event) => library.setZh({ level: event.target.value as (typeof BANDS)[number] })}>
          {BANDS.map((band) => (
            <option key={band}>{band}</option>
          ))}
        </select>
      </label>
      <Switch label="English under every line" about="Off leaves a Translate button under the line being spoken" on={zh.english} set={(english) => library.setZh({ english })} ready={ready} />
      <Switch label="Pause after every line" about="The video stops at the end of each line so you can say it back" on={zh.pauseEach} set={(pauseEach) => library.setZh({ pauseEach })} ready={ready} />
      <Switch label="Pause for word cards" about="The video waits while a word card is open" on={zh.pauseOnCard} set={(pauseOnCard) => library.setZh({ pauseOnCard })} ready={ready} />
      <fieldset disabled={!ready} className="rounded-xl bg-surface px-4 py-3">
        <legend className="float-left w-full">
          <span className="block text-sm font-medium">Reading</span>
          <span className="block text-sm text-muted">What a word card shows first</span>
        </legend>
        <div className="clear-both flex gap-6 pt-3">
          {(["pinyin", "zhuyin"] as const).map((id) => (
            <label key={id} className="flex cursor-pointer items-center gap-2 text-sm font-medium">
              <input type="radio" name="zh-reading" value={id} className="size-5 accent-primary" checked={zh.reading === id} onChange={() => library.setZh({ reading: id })} />
              {id === "pinyin" ? "Pinyin" : "Zhuyin"}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
