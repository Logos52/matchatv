"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { AppContext, useApp, type Action, type AppApi, type MenuItem, type PlayOptions } from "@/components/context";
import { Controls, HOLD, type Hop, type Sign } from "@/components/controls";
import { ExplorePage, OneSeriesPage, SearchPage, SeriesPage, TopicPage } from "@/components/library";
import { AddTo, OwnListPage } from "@/components/lists";
import { AboutPage, ChannelPage, HiddenPage, HomePage, Keys, ListPage, NextPage, SectionPage, SectionsPage, WatchPage } from "@/components/pages";
import { Paper, Sides, UpNext, useNext, WatchNext, type Side } from "@/components/panel";
import { A, Icon, keepCard, Long, Nothing, Pic, short, thumb } from "@/components/parts";
import type { Sleep } from "@/components/player-menu";
import { Nav, SeriesNav, Settings, TopicNav } from "@/components/side";
import { Spotlight } from "@/components/spotlight";
import { Tube, type Reel, type TubeHandle } from "@/components/tube";
import { change, myNow, useMy } from "@/components/use-my";
import { onPop, open, settleScroll, useFull, useLive, useMedia, useNav, type Place } from "@/components/use-nav";
import { choose } from "@/components/use-player";
import { addressOf, after, freshWithout, front, homeOf, mixed, personal, pinned, sectionAt, seriesOf } from "@/lib/derive";
import { EMPTY, isSeen, SIZES, type My } from "@/lib/my";
import { player, playerNow, playerTime } from "@/lib/player-bus";
import { chapterFrom, nextRate, seekTarget, watchAction, type WatchAction } from "@/lib/player-message";
import { LIST_NAMES, parse, sheetOf, to, viewOf, type Route, type View } from "@/lib/route";
import type { Channel, Detail, Extra, Sheet, Shelf, Video } from "@/lib/shelf-types";

export type First = { path: string; shelf: Shelf; extra: Extra; detail: Detail | null; sheet: Sheet | null; day: number };

type OpenMenu = { anchor: HTMLElement; label: string; items: MenuItem[] };
const PHONE = "(max-width: 640px)";
const NARROW = "(max-width: 1240px)";
const ROOMY = "(min-width: 981px)";

/** Typing, or a press that belongs to something else on the page. */
const busy = (event: KeyboardEvent) => {
  const target = event.target as HTMLElement | null;
  if (target?.closest?.("input:not([type=range]), textarea, select, [contenteditable]")) return true;
  // The arrows move the volume while its slider has the keyboard.
  if (target?.closest?.(".loud input")) return event.key.startsWith("Arrow");
  return event.key === " " && Boolean(target?.closest?.("button, a"));
};

/** These work for the small player too, from any page. The others would get in the way there: a page scrolls with them. */
const ANYWHERE = new Set(["k", "j", "l", "m", "c", "i", "N", "P", "<", ">"]);

const mac = () => /Mac|iPad|iPhone/.test(navigator.platform);

/** The arrows up and down belong to the page where there is something to scroll, until someone uses the player. */
const scrolls = (pressed: Element | null) => {
  if (document.fullscreenElement || document.activeElement?.closest(".tube")) return false;
  return document.documentElement.scrollHeight > window.innerHeight || Boolean(pressed?.closest(".below, .panel"));
};

/** Someone is in the middle of a line. */
const writing = () => {
  const node = document.activeElement as HTMLElement | null;
  return Boolean(node?.isContentEditable && node.innerText.trim());
};

export function App({ first }: { first: First }) {
  const my = useMy();
  const live = useLive();
  const phone = useMedia(PHONE);
  const narrow = useMedia(NARROW);
  const nav = useNav(first.path);
  const route: Route = useMemo(() => parse(nav.path) ?? { page: "home" }, [nav.path]);

  const [allOfIt, setShelf] = useState(first.shelf);
  const [everything, setExtra] = useState(first.extra);
  const shelf = useMemo(() => personal(allOfIt, my), [allOfIt, my]);
  const extra = useMemo(() => freshWithout(everything, my), [everything, my]);
  /** The pages that are not on the shelf, by address. */
  const [sheets, setSheets] = useState<Record<string, Sheet>>(() => (first.sheet ? { [sheetFor(route, first.shelf, EMPTY, first.day) ?? ""]: first.sheet } : {}));
  /** The view someone is in. A channel or a video opened from it leaves it as it is. */
  const [view, setView] = useState<View>(viewOf(route) ?? "shelves");
  /** What was asked for one by one: long texts, and videos and channels that are not on the shelf. */
  const [details, setDetails] = useState<Record<string, Detail>>(() => (first.detail && route.page === "watch" ? { [route.vid]: first.detail } : {}));
  const [others, setOthers] = useState<Others>(() => withSheet({ videos: {}, channels: {} }, first.sheet));
  const [lost, setLost] = useState<string | null>(null);

  const [reel, setReel] = useState<Reel | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [list, setList] = useState<string[] | null>(null);
  const [side, setSide] = useState<Side>("next");
  const [focus, setFocus] = useState(0);
  const [last, setLast] = useState<string | undefined>(route.page === "section" ? route.id : undefined);

  const [menu, setMenu] = useState<OpenMenu | null>(null);
  const [finding, setFinding] = useState(false);
  /** The video someone is choosing a place for. */
  const [adding, setAdding] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [pop, setPop] = useState(false);
  const [said, setSaid] = useState<{ text: string; id: number; action?: Action } | null>(null);
  const [soon, setSoon] = useState<{ vid: string; left: number } | null>(null);
  /** The list of keys is open. */
  const [help, setHelp] = useState(false);
  /** What was in the player before, the last one at the end. */
  const [past, setPast] = useState<string[]>([]);
  const [loop, setLoop] = useState(false);
  const [sleep, setSleep] = useState<Sleep>(null);
  /** What a key did to the video, for a moment. */
  const [sign, setSign] = useState<Sign | null>(null);
  const [hop, setHop] = useState<Hop | null>(null);
  /** It plays at twice the speed for as long as a press lasts. */
  const [fast, setFast] = useState(false);
  /** YouTube's player doesn't listen to the page, so its own controls stay. */
  const [deaf, setDeaf] = useState(false);
  const full = useFull();
  const [now, setNow] = useState(first.day * 86_400_000);

  const tube = useRef<TubeHandle>(null);
  const flip = useRef<DOMRect | null>(null);
  const sheet = useRef<HTMLElement>(null);

  const video = useCallback(
    (vid: string): Video | undefined => {
      const card = my.cards[vid];
      return shelf.videos[vid] ?? extra.fresh.find((item) => item.v === vid) ?? others.videos[vid] ?? details[vid]?.video ?? (card ? { v: vid, t: card.t, c: card.c, ...(card.n ? { n: card.n } : {}) } : undefined);
    },
    [shelf, extra, others, details, my.cards],
  );
  const channel = useCallback(
    (id: string): Channel | undefined => {
      const listed = shelf.channels[id];
      const known = (listed?.more ? others.channels[id] : undefined) ?? listed ?? others.channels[id] ?? Object.values(details).find((detail) => detail.video?.c === id)?.channel;
      if (known) return known;
      const card = Object.values(my.cards).find((item) => item.c === id);
      return card ? { name: card.cn, count: 0 } : undefined;
    },
    [shelf, others, details, my.cards],
  );

  const label = useCallback(
    (at: Route): string => {
      if (at.page === "home") return "Home";
      if (at.page === "section") return sectionAt(shelf.sections, at.id, at.part)?.name ?? "Section";
      if (at.page === "channel") return short(channel(at.id)?.name ?? "Channel");
      if (at.page === "list") return LIST_NAMES[at.id];
      if (at.page === "own") return my.lists.find((list) => list.id === at.id)?.name ?? "Your list";
      if (at.page === "about") return "About";
      if (at.page === "sections") return "Sections";
      if (at.page === "hidden") return "Hidden";
      if (at.page === "search") return "Results";
      if (at.page === "explore") {
        const topic = shelf.library?.topics.find((item) => item.id === at.id);
        return (at.topic && topic?.topics?.find((item) => item.id === at.topic)?.name) || topic?.name || "Explore";
      }
      if (at.page === "series") return shelf.library?.series.find((item) => item.id === at.id)?.name ?? "Series";
      return at.page === "next" ? "Up next" : "Back";
    },
    [shelf.sections, shelf.library, my.lists, channel],
  );

  // ---------- what follows

  const follows = useMemo(() => {
    const vid = route.page === "watch" ? route.vid : (playing ?? "");
    if (!vid) {
      const { lead, picks, more } = route.page === "home" ? front(shelf, my, first.day, (id) => video(id) !== undefined) : { lead: undefined, picks: [], more: [] };
      const here = route.page === "section" ? shelf.sections.find((section) => section.id === route.id) : undefined;
      return mixed(shelf, my, new Set([lead ?? "", ...[...picks, ...more].map((pick) => pick.vid), ...(here?.videos ?? [])]), here?.id, 4);
    }
    if (list) {
      const rest = after(list, vid, my, 12);
      if (rest.length) return rest;
    }
    const item = video(vid);
    const own = item ? shelf.channels[item.c]?.videos : undefined;
    const section = (item ? homeOf(shelf, item.c, last) : undefined) ?? pinned(shelf, my).find((one) => one.count > 0);
    const more = section?.videos ?? [];
    return after([...new Set([...(item && own ? own : []), ...more])], vid, my, 12);
  }, [route, playing, list, my, video, shelf, last, first.day]);

  const nextVid = my.queue.find((vid) => vid !== (route.page === "watch" ? route.vid : playing)) ?? follows[0];
  const beforeVid = past.at(-1) ?? (list && playing ? list[list.indexOf(playing) - 1] : undefined);

  // ---------- moving around

  /** Closes whatever is open on top of the page, and leaves the keyboard to the page. */
  const quiet = useCallback(() => {
    setMenu(null);
    setFinding(false);
    setAdding(null);
    setOver(false);
    setPop(false);
    setSoon(null);
    setHelp(false);
    setFocus(0);
  }, []);

  /** Where the next video was asked to start, and to stop. */
  const asked = useRef<number | undefined>(undefined);
  const until = useRef<number | undefined>(undefined);
  /** The part that is playing, to play it again. */
  const span = useRef<{ at?: number; until?: number }>({});
  /** On the way back to the video before. */
  const backward = useRef(false);

  /** Puts a video in the player, in the one that is there when it can take it. */
  const start = useCallback(
    (vid: string, auto = true) => {
      const stored = myNow();
      const [at = 0, length = 0] = stored.at[vid] ?? [];
      const wish = asked.current;
      const last = until.current;
      const back = backward.current;
      asked.current = until.current = undefined;
      backward.current = false;
      span.current = { at: wish, until: last };
      const from = wish ?? (!isSeen(stored, vid) && at >= 10 && (!length || at < length - 5) ? at : 0);
      if (playing === vid && reel) {
        if (wish === undefined) return;
        tube.current?.stopAt(last);
        return player.seek(wish);
      }
      if (!(reel && tube.current?.load(vid, from, last))) setReel((was) => ({ key: (was?.key ?? 0) + 1, vid, from, auto, until: last, theirs: was?.theirs }));
      if (playing && !back) setPast((was) => [...was.filter((id) => id !== vid), playing].slice(-30));
      setLoop(false);
      setPlaying(vid);
    },
    [playing, reel],
  );

  const stop = useCallback(() => {
    setReel(null);
    setPlaying(null);
    setSoon(null);
    setPast([]);
    setSleep(null);
  }, []);

  /** The page is about to be `next`: the player goes along, or stays behind and stops. */
  const follow = useCallback(
    (next: Route) => {
      setView((was) => viewOf(next) ?? was);
      if (next.page === "watch") return start(next.vid);
      if (route.page !== "watch") return;
      const { live: spoken, time, on } = playerNow();
      // One that was never started has nothing to go on with. A phone has no room for a small player.
      if (window.matchMedia(PHONE).matches || !spoken || (!on && time < 1)) stop();
    },
    [route.page, start, stop],
  );

  const screen = () => document.querySelector(".tube .screen")?.getBoundingClientRect() ?? null;

  const go = useCallback(
    (path: string, replace = false) => {
      const next = parse(path);
      quiet();
      if (!next || path === nav.path) return;
      flip.current ??= screen();
      follow(next);
      if (next.page === "section") setLast(next.id);
      const here: Place = { label: label(route), path: nav.path };
      open(path, here, replace);
    },
    [quiet, nav.path, follow, label, route],
  );

  const play = useCallback(
    (vid: string, { list: inside, series, notes, at, until: end, from }: PlayOptions = {}) => {
      const item = video(vid);
      if (item) keepCard(item, channel(item.c));
      if (inside) setList(inside);
      if (notes) setSide("notes");
      change((was) => (was.queue.includes(vid) ? { ...was, queue: was.queue.filter((id) => id !== vid) } : was));
      if (series) change((was) => ({ ...was, series: { ...was.series, [series]: Date.now() } }));
      const picture = from?.querySelector(".pic")?.getBoundingClientRect() ?? null;
      flip.current = picture;
      asked.current = at;
      until.current = end;
      // From one video to the next, the back button still leads to the list.
      go(to.watch(vid, at), route.page === "watch");
      if (route.page === "watch" && route.vid === vid) flip.current = null;
    },
    [video, channel, go, route],
  );

  /** Another video in the same player. Beside the small player the page stays where it is. */
  const skip = useCallback(
    (vid: string) => {
      if (route.page === "watch") return play(vid);
      const item = video(vid);
      if (item) keepCard(item, channel(item.c));
      change((was) => ({ ...was, queue: was.queue.filter((id) => id !== vid) }));
      start(vid);
    },
    [route.page, play, video, channel, start],
  );

  // Back and forward in the browser: the player goes along too.
  const seenPath = useRef(nav.path);
  const followNow = useRef(follow);
  useEffect(() => {
    followNow.current = follow;
  });
  useEffect(
    () =>
      onPop((path) => {
        flip.current = screen();
        const next = parse(path);
        if (next) followNow.current(next);
        quiet();
      }),
    [quiet],
  );

  useLayoutEffect(() => {
    settleScroll(nav);
    if (seenPath.current === nav.path) return;
    seenPath.current = nav.path;
    // What was pressed is often gone with the old page, and the keyboard with it. The sheet takes over.
    const held = document.activeElement as HTMLElement | null;
    if (!held?.isContentEditable && (nav.by === "open" || !held || held === document.body)) sheet.current?.focus({ preventScroll: true });
  }, [nav]);

  // ---------- on arrival

  useEffect(() => {
    document.documentElement.dataset.live = "";
    // A video's own page, opened from outside: the player is there, and waits for a press.
    const at = parse(`${window.location.pathname}${window.location.search}`);
    if (at?.page === "watch" && (first.shelf.videos[at.vid] || first.detail?.video || myNow().cards[at.vid])) {
      if (at.at) asked.current = at.at;
      queueMicrotask(() => start(at.vid, false));
    }
    const tick = () => setNow(Date.now());
    queueMicrotask(tick);
    const timer = window.setInterval(tick, 60_000);
    const get = async <T,>(path: string, put: (value: T) => void) => {
      try {
        const answer = await fetch(path);
        if (answer.ok) put((await answer.json()) as T);
      } catch {
        // No connection. What the page came with stays.
      }
    };
    void get<Shelf>("/shelf.json", setShelf);
    void get<Extra>("/extra.json", setExtra);
    return () => window.clearInterval(timer);
    // Once, when the page starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The long text of a video, and anything that is not on the shelf.
  const partly = route.page === "channel" && shelf.whole && (!shelf.channels[route.id] || shelf.channels[route.id].more) && !others.channels[route.id]?.videos && lost !== route.id;
  const wanted = route.page === "watch" && !details[route.vid]?.chapters ? `/api/video/${route.vid}` : route.page === "channel" && partly ? `/api/channel/${encodeURIComponent(route.id)}` : null;
  useEffect(() => {
    if (!wanted) return;
    const stopped = new AbortController();
    const id = route.page === "watch" ? route.vid : route.page === "channel" ? route.id : "";
    void (async () => {
      try {
        const answer = await fetch(wanted, { signal: stopped.signal });
        if (route.page === "watch") {
          const detail = answer.ok ? ((await answer.json()) as Detail) : {};
          setDetails((was) => ({ ...was, [id]: { ...was[id], chapters: [], ...detail } }));
        } else if (answer.ok) {
          const found = (await answer.json()) as { channel: Channel; videos: Video[] };
          setOthers((was) => ({ channels: { ...was.channels, [id]: { ...found.channel, videos: found.videos.map((item) => item.v) } }, videos: { ...was.videos, ...Object.fromEntries(found.videos.map((item) => [item.v, item])) } }));
        } else setLost(id);
      } catch {
        // Left before it came, or no connection.
      }
    })();
    return () => stopped.abort();
  }, [wanted, route]);

  // A phone has no room to put the player aside, and nothing may lie on top of it while it runs.
  const covered = phone && route.page === "watch" && (finding || adding !== null);
  useEffect(() => {
    if (covered) player.pause();
  }, [covered]);

  // The videos of a topic, a series or a search.
  // Without a YouTube key there are no channel pictures, and no latest uploads to ask for.
  const known = route.page !== "channel" || (shelf.channels[route.id] && Object.keys(extra.faces).length > 0);
  const address = known ? sheetFor(route, shelf, my, first.day) : null;
  const sheetNow = address ? sheets[address] : undefined;
  const missing = address && !sheetNow?.whole ? address : null;
  useEffect(() => {
    if (!missing) return;
    const stopped = new AbortController();
    void (async () => {
      try {
        const answer = await fetch(`/api/sheet${missing}`, { signal: stopped.signal });
        if (!answer.ok) return;
        const found = (await answer.json()) as Sheet;
        setSheets((was) => ({ ...was, [missing]: found }));
        setOthers((was) => withSheet(was, found));
      } catch {
        // Left before it came, or no connection.
      }
    })();
    return () => stopped.abort();
  }, [missing]);

  const shown = route.page === "watch" ? video(route.vid) : undefined;
  const title = route.page === "watch" ? (shown?.t ?? "Watch") : route.page === "home" ? null : route.page === "search" && route.q ? `${route.q}, results` : label(route);
  useEffect(() => {
    document.title = title ? `${title} | Matcha TV` : "Matcha TV";
  }, [title]);
  useEffect(() => {
    document.documentElement.dataset.matcha = String(my.shade);
  }, [my.shade]);
  useEffect(() => {
    if (my.theme === "auto") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = my.theme;
  }, [my.theme]);
  useEffect(() => {
    if (my.wide) document.documentElement.dataset.wide = "";
    else delete document.documentElement.dataset.wide;
  }, [my.wide]);

  // ---------- small things

  const toast = useCallback((text: string, action?: Action) => setSaid({ text, id: Date.now(), action }), []);
  useEffect(() => {
    if (!said) return;
    const timer = window.setTimeout(() => setSaid(null), said.action ? 6000 : 2400);
    return () => window.clearTimeout(timer);
  }, [said]);
  const copy = useCallback(
    (text: string, done: string) => {
      const failed = () => toast("Your browser didn’t allow copying");
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast(done), failed);
      else failed();
    },
    [toast],
  );
  const openMenu = useCallback((anchor: HTMLElement, text: string, items: MenuItem[]) => setMenu((was) => (was?.anchor === anchor ? null : { anchor, label: text, items })), []);

  const onEnd = useCallback(() => {
    if (loop) {
      tube.current?.stopAt(span.current.until);
      player.seek(span.current.at ?? 0);
      return player.play();
    }
    if (sleep === "end") {
      setSleep(null);
      return toast("Stopped here, as you asked");
    }
    if (!myNow().auto || !nextVid || writing()) return;
    setSoon({ vid: nextVid, left: 5 });
  }, [nextVid, loop, sleep, toast]);
  useEffect(() => {
    if (!soon) return;
    const timer = window.setTimeout(() => {
      if (soon.left > 1) return setSoon({ ...soon, left: soon.left - 1 });
      setSoon(null);
      skip(soon.vid);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [soon, skip]);

  useEffect(() => {
    if (typeof sleep !== "number") return;
    const timer = window.setTimeout(() => {
      player.pause();
      setSoon(null);
      setSleep(null);
      toast("Time’s up. The video is paused");
    }, sleep - Date.now());
    return () => window.clearTimeout(timer);
  }, [sleep, toast]);

  useEffect(() => {
    if (!sign) return;
    const timer = window.setTimeout(() => setSign(null), 1000);
    return () => window.clearTimeout(timer);
  }, [sign]);
  useEffect(() => {
    if (!hop) return;
    const timer = window.setTimeout(() => setHop(null), 1000);
    return () => window.clearTimeout(timer);
  }, [hop]);

  const inside = route.page === "watch" || route.page === "channel" || route.page === "search" || route.page === "hidden" || (route.page === "section" && route.part) || (route.page === "explore" && route.topic) || (route.page === "series" && route.id);
  const back: Place | null = inside ? (nav.back ?? fallback(route, shelf, video)) : null;
  const goBack = useCallback(() => {
    if (!back) return;
    if (nav.back) window.history.back();
    else go(back.path);
  }, [back, nav.back, go]);

  const detailNow = playing ? details[playing] : undefined;
  const marks = useMemo(() => (detailNow?.chapters?.length ? detailNow.chapters : detailNow?.fold ? [] : (detailNow?.moments ?? [])), [detailNow]);

  /** The player anew, at the same second, with YouTube's own controls or with the page's. */
  const remake = useCallback((theirs: boolean) => setReel((was) => was && { key: was.key + 1, vid: playing ?? was.vid, from: playerTime(), auto: playerNow().on, until: span.current.until, theirs }), [playing]);

  /** Twice the speed while someone holds the mouse or the space bar down, and the old speed after. */
  const pace = useRef<number | null>(null);
  const hold = useCallback((on: boolean) => {
    if (on) {
      const { playing: runs, rate } = playerNow();
      if (!runs) return;
      pace.current = rate;
      player.rate(2);
    } else if (pace.current !== null) {
      player.rate(pace.current);
      pace.current = null;
    }
    setFast(pace.current !== null);
  }, []);

  /** What a button of the player does, and the key for it. `from`: a key or a press on the picture shows what it did. */
  const act = useCallback(
    (action: WatchAction, from?: "key" | "picture") => {
      const show = (next: Omit<Sign, "id">) => void (from && setSign({ ...next, id: Date.now() }));
      const { duration, rate, volume, muted, on, captions, shown } = playerNow();
      const here = playerTime();
      const { captions: wish } = myNow();
      const watching = route.page === "watch";
      /** What needs the page to be seen ends full screen first. */
      const leave = () => void (document.fullscreenElement && document.exitFullscreen());
      switch (action.type) {
        case "toggle":
          show({ glyph: on ? "pause" : "play" });
          return player.toggle();
        case "seek":
          setHop((was) => ({ id: Date.now(), by: action.by + (was && was.by > 0 === action.by > 0 ? was.by : 0) }));
          // As on YouTube, a jump is longer while it plays faster.
          return player.seek(seekTarget(here, duration, { by: action.by * rate }));
        case "seekPercent":
          return player.seek(seekTarget(here, duration, action));
        case "frame":
          return on ? undefined : player.seek(here + action.by / 30);
        case "chapter": {
          const at = chapterFrom(marks, here, action.by);
          if (at === undefined) return;
          show({ text: marks.find((mark) => mark.at === at)?.label });
          return player.seek(at);
        }
        case "mute":
          show({ glyph: muted ? "loud" : "mute", text: `${muted ? volume || 50 : 0}%` });
          return choose.mute();
        case "volume": {
          const level = Math.min(100, Math.max(0, volume + action.by));
          show({ glyph: !level ? "mute" : action.by < 0 ? "soft" : "loud", text: `${level}%` });
          return choose.volume(level);
        }
        case "captions":
          if (captions === null) return;
          show({ glyph: "captions-off" });
          return choose.captions(!(captions ? shown : wish.on));
        case "size":
          return choose.size(Math.min(SIZES.at(-1)!, Math.max(SIZES[0], wish.size + action.by)));
        case "rate": {
          const next = nextRate(rate, action.by);
          show({ glyph: action.by > 0 ? "faster" : "slower", text: `${next}x` });
          return player.rate(next);
        }
        case "full":
          return tube.current?.full();
        case "wide": {
          // A narrow window has the player over its whole width as it is.
          if (!window.matchMedia(ROOMY).matches) return;
          leave();
          // Notes stand beside the player. Theater mode has no room there.
          const wide = myNow().wide && side === "next";
          if (!wide) setSide("next");
          return change((was) => ({ ...was, wide: !wide }));
        }
        case "mini":
          leave();
          return watching ? goBack() : playing ? go(to.watch(playing)) : undefined;
        case "next":
          if (!nextVid) return;
          show({ glyph: "next" });
          return skip(nextVid);
        case "previous":
          if (!beforeVid) return;
          show({ glyph: "before" });
          backward.current = true;
          setPast((was) => was.slice(0, -1));
          return skip(beforeVid);
        case "help":
          leave();
          return setHelp(true);
      }
    },
    [route.page, marks, side, goBack, go, playing, nextVid, beforeVid, skip],
  );

  /** The space bar is down. */
  const space = useRef(0);
  /** When full screen ended last. */
  const leftFull = useRef(-Infinity);
  /** What was pressed last. */
  const pressed = useRef<Element | null>(null);
  useEffect(() => {
    const note = (event: Event) => void (pressed.current = event.target as Element | null);
    document.addEventListener("pointerdown", note, true);
    return () => document.removeEventListener("pointerdown", note, true);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const find = () => {
        event.preventDefault();
        if (document.fullscreenElement) void document.exitFullscreen();
        setMenu(null);
        setHelp(false);
        setFinding((was) => !was);
      };
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") return find();
      if (event.key === "Escape") {
        // The same press can end full screen first.
        if (document.fullscreenElement || performance.now() - leftFull.current < 400) return;
        if (menu || finding || adding || over || pop || help) return quiet();
        if (soon) return setSoon(null);
        if (!busy(event) && route.page === "watch") return goBack();
        return;
      }
      // One more key turns the arrows to chapters: option on a Mac, control elsewhere.
      const jump = mac() ? event.altKey : event.ctrlKey;
      if (busy(event) || event.metaKey || (event.ctrlKey && !jump) || (event.altKey && !jump) || menu || finding || adding) return;
      if (help) return event.key === "?" ? setHelp(false) : undefined;
      if (event.key === "/") return find();
      if (event.key === "?") return act({ type: "help" });
      const watching = route.page === "watch";
      if (watching && event.key === "n") {
        event.preventDefault();
        if (document.fullscreenElement) void document.exitFullscreen();
        setSide("notes");
        return setFocus((was) => was + 1);
      }
      const action = watchAction(event.key, event.shiftKey, jump);
      if (!action || !reel || !(watching || (ANYWHERE.has(event.key) && !jump))) return;
      if (action.type === "volume" && scrolls(pressed.current)) return;
      event.preventDefault();
      if (event.key !== " ") return act(action, "key");
      // The space bar starts and stops when it comes up again. Held down, it plays at twice the speed.
      if (!event.repeat && !space.current) space.current = window.setTimeout(() => hold(true), HOLD);
    };
    const onUp = (event: KeyboardEvent) => {
      if (event.key !== " " || !space.current) return;
      window.clearTimeout(space.current);
      space.current = 0;
      if (pace.current !== null) hold(false);
      else act({ type: "toggle" }, "key");
    };
    const left = () => {
      window.clearTimeout(space.current);
      space.current = 0;
      hold(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", left);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", left);
    };
  }, [menu, finding, adding, over, pop, soon, help, route.page, quiet, goBack, reel, act, hold]);

  useEffect(() => {
    if (full) return () => void (leftFull.current = performance.now());
  }, [full]);

  // A press anywhere else closes what is open. One on the video itself only shows as the page losing focus.
  useEffect(() => {
    if (!menu && !pop && !over) return;
    const pressed = (event: Event) => {
      const target = event.target as Element | null;
      if (target?.closest?.(".menu, .pop, [aria-haspopup], [data-over-button]") || (over && target?.closest?.(".panel"))) return;
      setMenu(null);
      setPop(false);
      setOver(false);
    };
    const left = () => setMenu(null);
    document.addEventListener("pointerdown", pressed);
    window.addEventListener("blur", left);
    return () => {
      document.removeEventListener("pointerdown", pressed);
      window.removeEventListener("blur", left);
    };
  }, [menu, pop, over]);

  const api: AppApi = useMemo(
    () => ({ route, shelf, extra, my, live, now, day: first.day, video, channel, detail: (vid) => details[vid], sheet: sheetNow, follows, go, play, menu: openMenu, toast, add: setAdding, copy }),
    [route, shelf, extra, my, live, now, first.day, video, channel, details, sheetNow, follows, go, play, openMenu, toast, copy],
  );

  const current = playing ? video(playing) : undefined;
  // The player makes room while someone searches, so that nothing covers it.
  const mini = Boolean(reel) && (route.page !== "watch" || ((finding || adding !== null || help) && !phone));
  const show = reel && (route.page === "watch" ? playing === route.vid || !shown : true);
  const section = route.page === "section" ? sectionAt(shelf.sections, route.id, route.part) : undefined;
  /** What the page has to say for a moment. */
  const word = soon ? (
    <>
      <span className="cut">
        Next in {soon.left}: {video(soon.vid)?.t}
      </span>
      <button type="button" onClick={() => setSoon(null)}>Stay here</button>
    </>
  ) : said ? (
    <>
      <span className="cut">{said.text}</span>
      {said.action ? (
        <button
          type="button"
          onClick={() => {
            said.action!.run();
            setSaid(null);
          }}
        >
          {said.action.text}
        </button>
      ) : null}
    </>
  ) : reel?.theirs && !deaf ? (
    <>
      <span className="cut">These are YouTube’s controls. The quality is behind the gear</span>
      <button type="button" onClick={() => remake(false)}>Done</button>
    </>
  ) : null;

  return (
    <AppContext.Provider value={api}>
      <a className="skip" href="#sheet">Skip to the videos</a>
      <div className="app" data-page={route.page} data-panel={my.panel} data-over={over ? "yes" : "no"} data-side={side} data-mini={mini ? "yes" : "no"}>
        <header className="bar">
          <div>
            <A className="brand" href={to.home} aria-label="Matcha TV, Home">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.svg" width={28} height={28} alt="" />
              Matcha TV
            </A>
            {back ? (
              <a
                className="back"
                href={back.path}
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                  event.preventDefault();
                  goBack();
                }}
              >
                <Icon name="left-line" />
                <span className="cut">{back.label}</span>
              </a>
            ) : null}
          </div>
          <button type="button" className="find" aria-label="Search" aria-haspopup="dialog" onClick={() => setFinding(true)}>
            <Icon name="search-2-line" />
            <span>Search</span>
            <kbd>⌘K</kbd>
          </button>
          <Right side={side} setSide={setSide} setFocus={setFocus} mini={mini} narrow={narrow} toggle={() => (narrow ? setOver((was) => !was) : change((was) => ({ ...was, panel: was.panel === "open" ? "shut" : "open" })))} full={() => playing && go(to.watch(playing))} bye={stop} />
        </header>
        <nav className="rail" aria-label="Views">
          <A href={to.home} aria-current={view !== "shelves" || route.page === "about" || (narrow && route.page === "sections") ? undefined : "page"}>
            <i>
              <Icon name="rows-3-fill" />
            </i>
            Shelves
          </A>
          {/* Where there is no room for the list of sections, it is a page of its own. */}
          <A className="slim" href={to.sections} aria-current={route.page === "sections" ? "page" : undefined}>
            <i>
              <Icon name="folder-fill" />
            </i>
            Sections
          </A>
          <A href={to.explore()} aria-current={view === "explore" ? "page" : undefined}>
            <i>
              <Icon name="compass-3-fill" />
            </i>
            Explore
          </A>
          <A href={to.series()} aria-current={view === "series" ? "page" : undefined}>
            <i>
              <Icon name="album-2-fill" />
            </i>
            Series
          </A>
          <span className="end" />
          <button type="button" aria-haspopup="dialog" aria-expanded={pop} onClick={() => setPop((was) => !was)}>
            <i>
              <Icon name="settings-3-fill" />
            </i>
            Settings
          </button>
        </nav>
        <aside className="side" key={view} aria-label={view === "explore" ? "Topics" : view === "series" ? "Series" : "Sections"}>
          <div>{view === "explore" ? <TopicNav /> : view === "series" ? <SeriesNav /> : <Nav last={last} />}</div>
        </aside>
        {route.page === "watch" && shown ? (
          <div className="band">
            <Pic vid={route.vid} size="large" eager />
          </div>
        ) : null}
        {reel && show ? (
          <Tube
            key={reel.key}
            ref={tube}
            reel={reel}
            vid={playing ?? reel.vid}
            title={current?.t ?? "YouTube video"}
            poster={thumb(playing ?? reel.vid, "medium")}
            paid={Boolean(detailNow?.paid)}
            flipRef={flip}
            small={mini}
            onEnd={onEnd}
            onDeaf={() => (setDeaf(true), remake(true))}
            controls={
              <Controls
                act={act}
                vid={playing ?? reel.vid}
                title={current?.t ?? ""}
                paid={Boolean(detailNow?.paid)}
                marks={marks}
                next={nextVid ? video(nextVid) : undefined}
                before={beforeVid ? video(beforeVid) : undefined}
                small={mini}
                full={full}
                wide={my.wide && side === "next"}
                sign={sign}
                hop={hop}
                fast={fast}
                hold={hold}
                loop={loop}
                sleep={sleep}
                set={{ loop: setLoop, sleep: setSleep, theirs: remake }}
              >
                {full ? word : null}
              </Controls>
            }
          >
            <button type="button" className="cap" onClick={() => playing && go(to.watch(playing))}>
              <b className="two">{current?.t}</b>
              <span className="meta">
                <span className="by cut">{current ? short(channel(current.c)?.name ?? "") : ""}</span>
                {current ? <Long video={current} /> : null}
              </span>
            </button>
            <button type="button" className="btn round bye" aria-label="Stop and close" onClick={stop}>
              <Icon name="close-line" />
            </button>
          </Tube>
        ) : null}
        <main className="sheet" id="sheet" ref={sheet} tabIndex={-1}>
          {route.page === "home" ? <HomePage /> : null}
          {route.page === "section" ? section ? <SectionPage key={addressOf(section)} section={section} tab={route.tab} /> : <Nothing icon="folder-fill" title="Section not found" /> : null}
          {route.page === "channel" ? channel(route.id) || lost === route.id ? <ChannelPage key={route.id} id={route.id} /> : null : null}
          {route.page === "list" ? <ListPage key={route.id} id={route.id} /> : null}
          {route.page === "own" ? <OwnListPage key={route.id} id={route.id} /> : null}
          {route.page === "watch" ? shown || details[route.vid] ? <WatchPage vid={route.vid} next={nextVid} /> : null : null}
          {route.page === "explore" ? route.id ? <TopicPage key={`${route.id}/${route.topic}`} id={route.id} topic={route.topic} sheet={sheetNow} /> : <ExplorePage sheet={sheetNow} /> : null}
          {route.page === "series" ? route.id ? <OneSeriesPage key={route.id} id={route.id} sheet={sheetNow} /> : <SeriesPage /> : null}
          {route.page === "search" ? <SearchPage key={route.q} q={route.q} sheet={sheetNow} /> : null}
          {route.page === "hidden" ? <HiddenPage /> : null}
          {route.page === "about" ? <AboutPage /> : null}
          {route.page === "sections" ? <SectionsPage /> : null}
          {route.page === "next" ? <NextPage /> : null}
        </main>
        <aside className="panel" aria-label={route.page === "watch" ? "Beside the video" : "Up next"}>
          <div>
            {route.page === "watch" ? (
              <>
                <div className="only">
                  <Sides side={side} set={(next) => pickSide(next, setSide, setFocus)} />
                </div>
                {side === "notes" ? <Paper key={route.vid} vid={route.vid} focus={focus} /> : <WatchNext />}
              </>
            ) : (
              <div className="mine">
                <div className="top only">
                  <h2>Up next</h2>
                  <PlayNext />
                </div>
                <UpNext />
              </div>
            )}
          </div>
        </aside>
      </div>
      <nav className="tabs" aria-label="Pages">
        <A href={to.home} aria-current={route.page === "home" ? "page" : undefined}>
          <Icon name="home-4-fill" />
          Home
        </A>
        <A href={to.explore()} aria-current={route.page === "explore" || route.page === "series" ? "page" : undefined}>
          <Icon name="compass-3-fill" />
          Explore
        </A>
        <A href={to.sections} aria-current={route.page === "sections" || route.page === "section" || route.page === "channel" ? "page" : undefined}>
          <Icon name="folder-fill" />
          Sections
        </A>
        <A href={to.next} aria-current={route.page === "next" ? "page" : undefined}>
          <Icon name="playlist-fill" />
          Up next
        </A>
        <A href={to.list("notes")} aria-current={route.page === "list" && route.id === "notes" ? "page" : undefined}>
          <Icon name="edit-4-fill" />
          Notes
        </A>
      </nav>
      {pop ? (
        <div className="pop" role="dialog" aria-label="Settings">
          <Settings done={() => setPop(false)} />
        </div>
      ) : null}
      {menu ? <Menu {...menu} close={() => setMenu(null)} /> : null}
      {finding ? <Spotlight close={() => setFinding(false)} learn={(found) => setOthers((was) => withSheet(was, found))} /> : null}
      {adding ? <AddTo vid={adding} close={() => setAdding(null)} /> : null}
      {help ? (
        <>
          <div className="veil" onPointerDown={() => setHelp(false)} />
          <div className="spot help" role="dialog" aria-label="Keys for the player" tabIndex={-1} ref={(node) => node?.focus({ preventScroll: true })}>
            <h2>Keys for the player</h2>
            <Keys />
          </div>
        </>
      ) : null}
      {word && !full ? (
        <div className="toast" role="status" key={soon ? "soon" : said?.id}>
          {word}
        </div>
      ) : null}
    </AppContext.Provider>
  );
}

type Others = { videos: Record<string, Video>; channels: Record<string, Channel> };

/** What a page brought along, so its videos and channels can be opened. What was known about a channel already stays. */
const withSheet = (was: Others, sheet: Pick<Sheet, "videos" | "channels"> | null): Others => (sheet ? { videos: { ...was.videos, ...Object.fromEntries(sheet.videos.map((item) => [item.v, item])) }, channels: { ...sheet.channels, ...was.channels } } : was);

/** Where a page's videos come from when they are not on the shelf. Home has one series on it. */
function sheetFor(route: Route, shelf: Shelf, my: My, day: number): string | null {
  const series = route.page === "home" ? seriesOf(shelf, my, day) : undefined;
  return series ? to.series(series.id) : sheetOf(route);
}

const pickSide = (next: Side, setSide: (side: Side) => void, setFocus: (step: (was: number) => number) => void) => {
  setSide(next);
  if (next === "notes") setFocus((was) => was + 1);
};

/** Where back leads on a page someone landed on from outside. */
function fallback(route: Route, shelf: Shelf, video: (vid: string) => Video | undefined): Place {
  if (route.page === "explore") return { label: shelf.library?.topics.find((item) => item.id === route.id)?.name ?? "Explore", path: to.explore(route.id) };
  if (route.page === "series") return { label: "Series", path: to.series() };
  const id = route.page === "channel" ? route.id : route.page === "watch" ? video(route.vid)?.c : undefined;
  const section = route.page === "section" ? sectionAt(shelf.sections, route.id) : id ? homeOf(shelf, id) : undefined;
  return section ? { label: section.name, path: to.section(section.id) } : { label: "Home", path: to.home };
}

function PlayNext() {
  const { play } = useApp();
  const { videos } = useNext();
  return videos.length ? (
    <button type="button" className="btn go round" aria-label="Play Up next" title="Play" onClick={() => play(videos[0].v)}>
      <Icon name="play" />
    </button>
  ) : null;
}

/** The right end of the top bar: Up next, what is playing, or the tabs beside a video. */
function Right({ side, setSide, setFocus, mini, narrow, toggle, full, bye }: { side: Side; setSide: (side: Side) => void; setFocus: (step: (was: number) => number) => void; mini: boolean; narrow: boolean; toggle: () => void; full: () => void; bye: () => void }) {
  const { route, my } = useApp();
  if (route.page === "watch")
    return (
      <div className="right">
        <Sides side={side} set={(next) => pickSide(next, setSide, setFocus)} />
      </div>
    );
  if (mini && !narrow)
    return (
      <div className="right">
        <h2>Playing</h2>
        <button type="button" className="btn round" aria-label="Back to the video" title="Back to the video (I)" onClick={full}>
          <Icon name="fullscreen-2-line" />
        </button>
        <button type="button" className="btn round" aria-label="Stop and close" title="Stop and close" onClick={bye}>
          <Icon name="close-line" />
        </button>
      </div>
    );
  const count = my.queue.length ? <span className="n">{my.queue.length}</span> : null;
  if (narrow || my.panel === "shut")
    return (
      <div className="right">
        <button type="button" className="btn shut" data-over-button onClick={toggle}>
          <Icon name="sidebar-right-line" />
          <span>Up next</span>
          {count}
        </button>
      </div>
    );
  return (
    <div className="right">
      <h2>Up next {count}</h2>
      <PlayNext />
      <button type="button" className="btn round" aria-label="Hide Up next" title="Hide" onClick={toggle}>
        <Icon name="sidebar-right-line" />
      </button>
    </div>
  );
}

/** A small menu that opens at the thing that was pressed. */
function Menu({ anchor, label, items, close }: OpenMenu & { close: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = box.current;
    if (!node) return;
    const at = anchor.getBoundingClientRect();
    const tall = node.offsetHeight;
    // Never on top of YouTube's player: where it would be, the menu covers its own button instead.
    const video = document.querySelector(".tube .screen")?.getBoundingClientRect();
    const covers = video !== undefined && video.bottom <= at.top && video.bottom > at.top - tall - 6;
    const up = at.bottom + tall + 14 > window.innerHeight && at.top > tall + 14 && !covers;
    node.style.top = `${Math.max(8, up ? at.top - tall - 6 : Math.min(at.bottom + 6, window.innerHeight - tall - 8))}px`;
    node.style.left = `${Math.max(8, Math.min(at.right - node.offsetWidth, window.innerWidth - node.offsetWidth - 8))}px`;
    node.style.setProperty("--o", up ? "bottom right" : "top right");
    anchor.setAttribute("aria-expanded", "true");
    node.querySelector("button")?.focus({ preventScroll: true });
    return () => {
      anchor.removeAttribute("aria-expanded");
      if (node.contains(document.activeElement)) anchor.focus({ preventScroll: true });
    };
  }, [anchor]);
  return (
    <div
      ref={box}
      className="menu"
      role="menu"
      aria-label={label}
      onKeyDown={(event) => {
        const buttons = [...(box.current?.querySelectorAll("button") ?? [])];
        const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
        if (step) {
          event.preventDefault();
          buttons[(at + step + buttons.length) % buttons.length]?.focus();
        }
        if (event.key === "Tab") close();
      }}
    >
      {items.map((item, index) =>
        item === "-" ? (
          <hr key={index} />
        ) : "head" in item ? (
          <h4 key={index}>{item.head}</h4>
        ) : (
          <button
            key={index}
            type="button"
            role="menuitemradio"
            aria-checked={Boolean(item.on)}
            onClick={() => {
              close();
              item.run();
            }}
          >
            <Icon name="check-line" />
            <span className="cut">{item.text}</span>
            {item.n !== undefined ? <span className="n">{item.n.toLocaleString("en-US")}</span> : null}
          </button>
        ),
      )}
    </div>
  );
}
