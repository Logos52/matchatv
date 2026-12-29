"use client";

import { useRef } from "react";

import { useApp } from "@/components/context";
import { looksOf, seriesGroups } from "@/components/library";
import { A, Face, Icon, SectionIcon, short, vars } from "@/components/parts";
import { change, myNow } from "@/components/use-my";
import { addressOf, homeOf, pinned } from "@/lib/derive";
import type { IconName } from "@/lib/icons";
import { EMPTY, merged, read, THEMES, type Theme } from "@/lib/my";
import { LIST_NAMES, LISTS, to, type ListId } from "@/lib/route";
import type { Section } from "@/lib/shelf-types";

const LIST_ICONS: Record<ListId, IconName> = { new: "inbox-fill", later: "time-fill", saved: "bookmark-fill", notes: "edit-4-fill", watched: "history-anticlockwise-fill" };
const SHOWN = 5;

function Item({ href, on, icon, name, count, className = "" }: { href: string; on: boolean; icon: React.ReactNode; name: string; count?: number; className?: string }) {
  return (
    <A className={`item ${className}`} href={href} aria-current={on ? "page" : undefined}>
      {icon}
      <span className="cut">{name}</span>
      {count ? <span className="n">{count.toLocaleString("en-US")}</span> : null}
    </A>
  );
}

/** The topics of the library, with the narrower ones inside the open one. */
export function TopicNav() {
  const { route, shelf } = useApp();
  const at = route.page === "explore" ? route : undefined;
  return (
    <div className="nav">
      <ul>
        <li>
          <Item href={to.explore()} on={Boolean(at && !at.id)} icon={<Icon name="compass-3-fill" />} name="All topics" />
        </li>
      </ul>
      <h3>Topics</h3>
      <ul>
        {shelf.library?.topics.map((topic) => (
          <li key={topic.id}>
            <Item className={at?.id === topic.id ? "open" : "calm"} href={to.explore(topic.id)} on={at?.id === topic.id && !at.topic} icon={<SectionIcon section={looksOf(topic)} />} name={topic.name} count={topic.count} />
            {at?.id === topic.id ? (
              <ul className="in">
                {topic.topics!.map((item) => (
                  <li key={item.id}>
                    <Item href={to.explore(topic.id, item.id)} on={at.topic === item.id} icon={null} name={item.name} />
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SeriesNav() {
  const { route, shelf } = useApp();
  const at = route.page === "series" ? route : undefined;
  return (
    <div className="nav">
      <ul>
        <li>
          <Item href={to.series()} on={Boolean(at && !at.id)} icon={<Icon name="album-2-fill" />} name="All series" />
        </li>
      </ul>
      {seriesGroups(shelf.library?.series ?? []).map(([name, some]) =>
        some.length ? (
          <div key={name}>
            <h3>{name}</h3>
            <ul>
              {some.map((series) => (
                <li key={series.id}>
                  <Item href={to.series(series.id)} on={at?.id === series.id} icon={null} name={series.name} />
                </li>
              ))}
            </ul>
          </div>
        ) : null,
      )}
    </div>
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
      {my.lists.length ? (
        <div>
          <h3>Your lists</h3>
          <ul>
            {my.lists.map((list) => (
              <li key={list.id}>
                <Item href={to.own(list.id)} on={route.page === "own" && route.id === list.id} icon={<Icon name="bookmarks-fill" />} name={list.name} count={list.vids.length} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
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

const ACCENTS = ["Blue", "Teal", "Rose", "Violet", "Sky"];
const THEME_NAMES: Record<Theme, string> = { auto: "Auto", light: "Light", dark: "Dark" };

/** The accent, light or dark, a backup of what is stored here, and the page about the site. */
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
        <b>Accent color</b>
        <div>
          {ACCENTS.map((name, at) => (
            <button key={name} type="button" data-matcha={at + 1} aria-label={name} title={name} aria-pressed={my.shade === at + 1} onClick={() => change((now) => ({ ...now, shade: at + 1 }))} />
          ))}
        </div>
      </div>
      <div className="seg three-way" style={vars({ "--k": 3, "--i": THEMES.indexOf(my.theme) })} role="group" aria-label="Light or dark">
        {THEMES.map((theme) => (
          <button key={theme} type="button" aria-pressed={my.theme === theme} onClick={() => change((now) => ({ ...now, theme }))}>{THEME_NAMES[theme]}</button>
        ))}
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
        {Object.keys(my.hidden).length ? (
          <span onClick={done}>
            <A className="item" href={to.hidden}>
              <Icon name="eye-close-fill" />
              <span>Hidden</span>
              <span className="n">{Object.keys(my.hidden).length}</span>
            </A>
          </span>
        ) : null}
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
