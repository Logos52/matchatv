"use client";

import { useRef, useState } from "react";

import { useApp } from "@/components/context";
import { Palette, type Choice } from "@/components/palette";
import { Icon, keepCard, Looks, Nothing, SectionIcon, videosOf, Videos } from "@/components/parts";
import { change } from "@/components/use-my";
import { keyOf } from "@/lib/derive";
import { editList, isSeen, putIn, takeOut, withList } from "@/lib/my";
import { to } from "@/lib/route";

/** Where a video goes: a list someone made, a new one, or on top of a section. */
export function AddTo({ vid, close }: { vid: string; close: () => void }) {
  const { my, shelf, video, channel, toast, go } = useApp();
  const [text, setText] = useState("");
  const item = video(vid);
  const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const has = (name: string) => words.every((word) => name.toLowerCase().includes(word));
  const keep = () => item && keepCard(item, channel(item.c));

  const lists: Choice[] = my.lists
    .filter((list) => has(list.name))
    .map((list) => {
      const inside = list.vids.includes(vid);
      return {
        key: list.id,
        icon: <Icon name={inside ? "check-line" : "bookmarks-fill"} />,
        text: list.name,
        side: inside ? "Added" : videosOf(list.vids.length),
        run: () => {
          keep();
          change((now) => editList(now, list.id, (was) => ({ ...was, vids: inside ? was.vids.filter((id) => id !== vid) : [...was.vids, vid] })));
          toast(inside ? `Removed from ${list.name}` : `Added to ${list.name}`, { text: "Open", run: () => go(to.own(list.id)) });
        },
      };
    });
  const name = text.trim();
  const fresh: Choice[] =
    name && !my.lists.some((list) => list.name.toLowerCase() === name.toLowerCase())
      ? [
          {
            key: "new",
            icon: <Icon name="add-line" />,
            text: `New list “${name}”`,
            run: () => {
              keep();
              let id = "";
              change((now) => {
                const made = withList(now, name, [vid], Date.now());
                id = made.list.id;
                return made.my;
              });
              toast(`Added to ${name}`, { text: "Open", run: () => go(to.own(id)) });
            },
          },
        ]
      : [];
  const sections: Choice[] = shelf.sections
    .flatMap((section) => [section, ...(section.parts ?? [])])
    .filter((section) => has(section.name))
    .map((section) => {
      const key = keyOf(section);
      const inside = my.mine[key]?.includes(vid);
      return {
        key,
        icon: <SectionIcon section={section} />,
        text: section.name,
        side: inside ? "On top" : "",
        run: () => {
          keep();
          change((now) => (inside ? takeOut(now, key, vid) : putIn(now, key, vid)));
          toast(inside ? `Removed from the top of ${section.name}` : `On top of ${section.name}, for you alone`, { text: "Undo", run: () => change((now) => (inside ? putIn(now, key, vid) : takeOut(now, key, vid))) });
        },
      };
    });
  return (
    <Palette
      icon="add-line"
      label="Add to a list or a section"
      hint={my.lists.length ? "Add to a list, or name a new one" : "Name a new list, or choose a section"}
      text={text}
      write={setText}
      groups={[
        ["Your lists", [...lists, ...fresh]],
        ["On top of a section", sections],
      ]}
      none=""
      close={close}
    />
  );
}

/** The page of a list someone made. */
export function OwnListPage({ id }: { id: string }) {
  const { my, video, play, menu, toast, go, live } = useApp();
  const [naming, setNaming] = useState(false);
  const field = useRef<HTMLHeadingElement>(null);
  const list = my.lists.find((item) => item.id === id);
  if (!list) return live ? <Nothing icon="bookmarks-fill" title="This list isn’t in this browser">Lists stay where they were made. A backup from Settings brings them along.</Nothing> : null;
  const videos = list.vids.flatMap((vid) => video(vid) ?? []);
  const first = videos.find((item) => !isSeen(my, item.v)) ?? videos[0];
  const rename = () => {
    const name = field.current?.innerText.replace(/\s+/g, " ").trim();
    if (field.current) field.current.textContent = name || list.name;
    if (name && name !== list.name) change((now) => editList(now, id, (was) => ({ ...was, name: name.slice(0, 80) })));
    setNaming(false);
  };
  const remove = () => {
    const at = my.lists.indexOf(list);
    change((now) => editList(now, id, () => null));
    go(to.home);
    toast(`Deleted ${list.name}`, { text: "Undo", run: () => change((now) => ({ ...now, lists: now.lists.toSpliced(at, 0, list) })) });
  };
  return (
    <div className="pad">
      <div className="head">
        <Icon name="bookmarks-fill" className="m" />
        <h1
          key={list.name}
          ref={field}
          contentEditable={naming ? "plaintext-only" : undefined}
          suppressContentEditableWarning
          aria-label={naming ? "Name of the list" : undefined}
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== "Escape") return;
            event.preventDefault();
            if (event.key === "Escape" && field.current) field.current.textContent = list.name;
            event.currentTarget.blur();
          }}
          onBlur={naming ? rename : undefined}
        >
          {list.name}
        </h1>
        <span className="gap" />
        {first ? (
          <button type="button" className="btn" onClick={() => play(first.v, { list: list.vids })}>
            <Icon name="play" />
            Play
          </button>
        ) : null}
        <button
          type="button"
          className="btn round"
          aria-label="More for this list"
          aria-haspopup="menu"
          onClick={(event) =>
            menu(event.currentTarget, "This list", [
              {
                text: "Rename",
                run: () => {
                  setNaming(true);
                  window.setTimeout(() => {
                    if (!field.current) return;
                    field.current.focus();
                    window.getSelection()?.selectAllChildren(field.current);
                  }, 30);
                },
              },
              { text: "Delete this list", run: remove },
            ])
          }
        >
          <Icon name="more-1-fill" />
        </button>
      </div>
      {videos.length ? (
        <>
          <div className="ctl">
            <h2>
              Videos <span className="n">{videos.length}</span>
            </h2>
            <span className="gap" />
            <Looks page={`list/${id}`} />
          </div>
          <Videos videos={videos} look={my.look[`list/${id}`] ?? "list"} />
        </>
      ) : (
        <Nothing icon="bookmarks-fill" title="Nothing in this list yet">Point at a video, press the three dots, and choose Add to.</Nothing>
      )}
    </div>
  );
}
