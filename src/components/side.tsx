"use client";

import { useRef } from "react";

import { useApp } from "@/components/context";
import { A, Face, Icon, SectionIcon, short } from "@/components/parts";
import { change, myNow } from "@/components/use-my";
import { addressOf, homeOf, pinned } from "@/lib/derive";
import type { IconName } from "@/lib/icons";
import { EMPTY, merged, read } from "@/lib/my";
import { LIST_NAMES, LISTS, to, type ListId } from "@/lib/route";
import type { Section } from "@/lib/shelf-types";

const LIST_ICONS: Record<ListId, IconName> = { new: "inbox-fill", later: "time-fill", saved: "bookmark-fill", notes: "edit-4-fill", watched: "history-anticlockwise-fill" };
const SHOWN = 5;

function Item({ href, on, icon, name, count, className = "" }: { href: string; on: boolean; icon: React.ReactNode; name: string; count?: number; className?: string }) {
  return (
    <A className={`item ${className}`} href={href} aria-current={on ? "page" : undefined}>
      {icon}
      <span className="cut">{name}</span>
      {count ? <span className="n">{count}</span> : null}
    </A>
  );
}

function SectionItem({ section, open, isPinned }: { section: Section; open: boolean; isPinned: boolean }) {
  const { route, shelf, channel } = useApp();
  const here = route.page === "section" && route.id === section.id ? route : undefined;
  const pin = () =>
    change((now) => {
      const pins = now.pins ?? pinned(shelf, now).map((item) => item.id);
      return { ...now, pins: isPinned ? pins.filter((id) => id !== section.id) : [...pins, section.id] };
    });
  const row = (id: string) => {
    const own = channel(id);
    return own ? (
      <li key={id}>
        <Item href={to.channel(id)} on={route.page === "channel" && route.id === id} icon={<Face id={id} name={own.name} size={19} />} name={short(own.name)} count={own.count} />
      </li>
    ) : null;
  };
  // The ones with the most to watch stand for the section. The rest are one press away. A divided section shows its parts instead.
  const few = open && !section.parts ? section.channels.toSorted((a, b) => (channel(b)?.count ?? 0) - (channel(a)?.count ?? 0)).slice(0, SHOWN) : [];
  const at = open && route.page === "channel" && section.channels.includes(route.id) ? route.id : undefined;
  if (at && !section.parts && !few.includes(at)) few[SHOWN - 1] = at;
  return (
    <li>
      <Item className={open ? "open" : "calm"} href={to.section(section.id, section.count ? "videos" : "channels")} on={Boolean(here && !here.part)} icon={<SectionIcon section={section} />} name={section.name} count={section.count} />
      <button type="button" className="pin" aria-label={`${isPinned ? "Unpin" : "Pin"} ${section.name}`} title={isPinned ? "Unpin" : "Pin"} onClick={pin}>
        <Icon name={isPinned ? "pin-fill" : "pin-line"} />
      </button>
      {open ? (
        <ul className="in">
          {section.parts?.map((part) => (
            <li key={part.id}>
              <Item href={addressOf(part)} on={here?.part === part.id} icon={<SectionIcon section={part} />} name={part.name} count={part.count} />
            </li>
          ))}
          {section.parts ? at && row(at) : few.map(row)}
          {!section.parts && section.channels.length > few.length ? (
            <li>
              <A className="item all" href={to.section(section.id, "channels")}>
                <span>{section.channels.length - few.length} more</span>
              </A>
            </li>
          ) : null}
        </ul>
      ) : null}
    </li>
  );
}

/** Lists and sections. At the side on a wide screen, a page of its own on a phone. */
export function Nav({ last, phone = false }: { last?: string; phone?: boolean }) {
  const { route, shelf, extra, my } = useApp();
  const counts: Record<ListId, number> = { new: extra.fresh.length, later: my.later.length, saved: my.saved.length, notes: Object.keys(my.notes).length, watched: 0 };
  const pins = pinned(shelf, my);
  const pinIds = new Set(pins.map((section) => section.id));
  const open = phone ? undefined : route.page === "section" ? route.id : route.page === "channel" ? homeOf(shelf, route.id, last)?.id : (last ?? pins[0]?.id);
  const groups: [string, Section[]][] = [["Pinned", pins], ...shelf.groups.map((group): [string, Section[]] => [group, shelf.sections.filter((section) => section.group === group && !pinIds.has(section.id))])];
  return (
    <div className="nav">
      <ul className="mine">
        {phone ? null : (
          <li>
            <Item href={to.home} on={route.page === "home"} icon={<Icon name="home-4-fill" />} name="Home" />
          </li>
        )}
        {LISTS.filter((id) => id !== "new" || counts.new || (route.page === "list" && route.id === "new")).map((id) => (
          <li key={id}>
            <Item href={to.list(id)} on={route.page === "list" && route.id === id} icon={<Icon name={LIST_ICONS[id]} />} name={LIST_NAMES[id]} count={counts[id]} />
          </li>
        ))}
      </ul>
      {groups.map(([name, sections]) =>
        sections.length ? (
          <div key={name}>
            <h3>{name}</h3>
            <ul>
              {sections.map((section) => (
                <SectionItem key={section.id} section={section} open={section.id === open} isPinned={pinIds.has(section.id)} />
              ))}
            </ul>
          </div>
        ) : null,
      )}
      {phone ? (
        <div className="phone-sets">
          <h3>Settings</h3>
          <Settings />
        </div>
      ) : null}
    </div>
  );
}

/** The accent, a backup of what is stored here, and the page about the site. */
export function Settings({ done }: { done?: () => void }) {
  const { my, toast } = useApp();
  const file = useRef<HTMLInputElement>(null);
  const save = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(myNow(), null, 1)], { type: "application/json" }));
    link.download = "matcha-tv-backup.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    done?.();
  };
  const load = async (chosen: File | undefined) => {
    if (!chosen) return;
    try {
      const backup = read(JSON.parse(await chosen.text()));
      if (backup === EMPTY) throw new Error("Not a backup");
      change((now) => merged(now, backup));
      toast("Backup added to what you have here");
    } catch {
      toast("That file isn’t a Matcha TV backup");
    }
    done?.();
  };
  return (
    <>
      <div className="shades">
        <b>Matcha color</b>
        <div>
          {[1, 2, 3, 4, 5].map((shade) => (
            <button
              key={shade}
              type="button"
              data-matcha={shade}
              aria-label={`Shade ${shade}`}
              aria-pressed={my.shade === shade}
              onClick={() => {
                change((now) => ({ ...now, shade }));
                document.documentElement.dataset.matcha = String(shade);
              }}
            />
          ))}
        </div>
      </div>
      <div className="sets">
        <button type="button" className="item" onClick={save}>
          <Icon name="download-2-fill" />
          <span>Save a backup</span>
        </button>
        <button type="button" className="item" onClick={() => file.current?.click()}>
          <Icon name="upload-2-fill" />
          <span>Open a backup</span>
        </button>
        <input ref={file} type="file" accept="application/json,.json" hidden aria-label="Backup file" onChange={(event) => void load(event.target.files?.[0])} />
        <span onClick={done}>
          <A className="item" href={to.about}>
            <Icon name="information-fill" />
            <span>About Matcha TV</span>
          </A>
        </span>
      </div>
    </>
  );
}
