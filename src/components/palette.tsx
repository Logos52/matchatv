"use client";

import { useEffect, useRef, useState } from "react";

import { Icon } from "@/components/parts";
import type { IconName } from "@/lib/icons";

/** One line to choose. Without `run` it only tells something. */
export type Choice = { key: string; icon: React.ReactNode; text: string; side?: string; run?: () => void };

/** A field with what it finds under it, in groups. For searching, and for choosing where a video goes. */
export function Palette({ icon, label, hint, text, write, groups, none, close }: { icon: IconName; label: string; hint: string; text: string; write: (text: string) => void; groups: [string, Choice[]][]; none: string; close: () => void }) {
  const [at, setAt] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);

  const shown = groups.filter(([, items]) => items.length);
  const all = shown.flatMap(([, items]) => items);
  const chosen = Math.min(at, Math.max(all.length - 1, 0));
  const act = (choice: Choice) => {
    if (!choice.run) return;
    close();
    choice.run();
  };
  const move = (by: number) => {
    const next = all.length ? (chosen + by + all.length) % all.length : 0;
    setAt(next);
    list.current?.querySelectorAll("[role=option]")[next]?.scrollIntoView({ block: "nearest" });
  };
  return (
    <>
      <div className="veil" onClick={close} />
      <div className="spot" role="dialog" aria-modal="true" aria-label={label}>
        <label>
          <Icon name={icon} />
          <input
            ref={input}
            value={text}
            placeholder={hint}
            aria-label={label}
            role="combobox"
            aria-expanded={all.length > 0}
            aria-controls="found"
            aria-activedescendant={all.length ? `found-${chosen}` : undefined}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            onChange={(event) => {
              write(event.target.value);
              setAt(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                move(event.key === "ArrowDown" ? 1 : -1);
              }
              if (event.key === "Enter" && !event.nativeEvent.isComposing && all[chosen]) {
                event.preventDefault();
                act(all[chosen]);
              }
              if (event.key === "Tab") event.preventDefault();
            }}
          />
        </label>
        <div ref={list} id="found" role="listbox" aria-label="Results">
          {shown.map(([name, items]) => (
            <div key={name} role="group" aria-label={name || "More"}>
              {name ? <h4>{name}</h4> : null}
              {items.map((item) => {
                const index = all.indexOf(item);
                return (
                  <div key={item.key} id={`found-${index}`} role="option" aria-selected={index === chosen} aria-disabled={item.run ? undefined : true} onClick={() => act(item)} onMouseMove={() => index !== at && setAt(index)}>
                    {item.icon}
                    <span className="cut">{item.text}</span>
                    <span className="n">{item.side}</span>
                  </div>
                );
              })}
            </div>
          ))}
          {text.trim() && !all.length ? <p className="note" style={{ padding: "16px 12px" }}>{none}</p> : null}
        </div>
      </div>
    </>
  );
}
