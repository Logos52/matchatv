import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import type { Card, Playlist } from "@/lib/types";

import { PUBLIC_DIR, PUBLIC_LIBRARIES, checkTranscripts, diskLibrary, loadContent, loadDictionary, loadLevels, loadTranscript, toTraditional, transcriptIds } from "./content-fs";
import { readingOf, textOf } from "./reader";
import { convertContent } from "./convert";
import { isLucideIcon } from "./icons";
import { networkColor, networkIconName } from "./look";
import { keepOutOf, readKeepOut, unknownKeptOut } from "./keep-out";
import { NETWORK_COLORS, checkKeepOut, checkNetwork, checkShow, checkTiers, checkTranscript, seconds, type Network, type Show, type Tier } from "./schema";
import { SHOW_MINIMUM, findVideo, matches, resolveNetwork, slugOf, stubCard, type Library } from "./select";

const EXAMPLE = path.join(process.cwd(), "content.example");
const TIERS = ["learn", "entertainment"];
const tier: Tier = { id: "learn", name: "Learn" };

function card(vid: string, extra: Partial<Card> = {}): Card {
  return { ...stubCard({ vid, title: vid }), ...extra };
}

function library(cards: Card[], playlists: Playlist[] = []): Library {
  return {
    name: "lib",
    cards,
    byId: new Map(cards.map((item) => [item.vid, item])),
    areaOf: (category) => (category === "chess" ? "games" : category === "proofs" ? "math" : undefined),
    playlists,
  };
}

const vids = (cards: readonly { vid: string }[]) => cards.map((item) => item.vid);

describe("content checks", () => {
  test("a keep-out list names each creator once, with a name and a reason", () => {
    expect(checkKeepOut({ creators: [{ slug: "cnn", name: "CNN", youtube: "@CNN", why: "Mainstream media" }] }, "keep-out.json")).toEqual([]);
    expect(checkKeepOut({ creators: [{ slug: "cnn", name: "CNN", why: "x" }, { slug: "cnn", name: "", youtube: "CNN", reason: "x" }] }, "keep-out.json")).toEqual([
      'keep-out.json: creator 2: "cnn" is listed twice',
      'keep-out.json: creator 2: "name" is missing',
      'keep-out.json: creator 2: "why" is missing',
      'keep-out.json: creator 2: "youtube" must be a handle, such as "@name"',
      'keep-out.json: creator 2: unknown field "reason"',
    ]);
    expect(checkKeepOut([], "keep-out.json")).toEqual(['keep-out.json: needs a "creators" list']);
  });

  test("a well-formed network has no problems", () => {
    const network = { id: "science", name: "Science", tier: "learn", select: [{ library: "hackertube", area: ["physics-space"] }], excluded: [{ vid: "AAAAAAAAAAA" }] };
    expect(checkNetwork(network, "science.json", { tiers: TIERS, fileId: "science" })).toEqual([]);
  });

  test("a network reports each thing that is wrong", () => {
    const problems = checkNetwork({ id: "Science", name: "", tier: "nope", order: "random", colour: "red" }, "x.json", { tiers: TIERS });
    expect(problems.length).toBe(5);
    expect(problems.join("\n")).toContain('unknown field "colour"');
  });

  test("a network may name its icon and colour", () => {
    const network = { id: "science", name: "Science", tier: "learn", icon: "atom", color: "blue" };
    expect(checkNetwork(network, "science.json", { tiers: TIERS, isIcon: isLucideIcon })).toEqual([]);
  });

  test("an unknown icon or colour is a problem", () => {
    const problems = checkNetwork({ id: "science", name: "Science", tier: "learn", icon: "no-such-icon", color: "green" }, "x.json", { tiers: TIERS, isIcon: isLucideIcon });
    expect(problems).toEqual([`x.json: "color" must be one of ${NETWORK_COLORS.join(", ")}`, 'x.json: "icon" "no-such-icon" is not a Lucide icon']);
    expect(checkNetwork({ id: "science", name: "Science", tier: "learn", icon: "Atom" }, "x.json", { tiers: TIERS })).toEqual([
      'x.json: "icon" must be a Lucide icon name, such as "atom" or "heart-pulse"',
    ]);
  });

  test("without an icon or colour a network gets tv and a colour from its id that stays put", () => {
    const bare = { id: "grok-bot" };
    expect(networkIconName(bare)).toBe("tv");
    expect(NETWORK_COLORS).toContain(networkColor(bare));
    expect(networkColor(bare)).toBe(networkColor({ id: "grok-bot" }));
    expect(networkColor({ id: "grok-bot", color: "pink" })).toBe("pink");
    expect(new Set(["a", "b", "c", "d", "e", "f", "g", "h"].map((id) => networkColor({ id }))).size).toBeGreaterThan(1);
  });

  test("every starter network's icon is a Lucide icon", () => {
    const loaded = loadContent(PUBLIC_DIR, null);
    expect(loaded.problems).toEqual([]);
    for (const network of loaded.networks) expect(isLucideIcon(networkIconName(network))).toBe(true);
    expect(isLucideIcon("music")).toBe(true);
    expect(isLucideIcon("icon")).toBe(false);
  });

  test("the id must match the file name", () => {
    const problems = checkNetwork({ id: "science", name: "Science", tier: "learn" }, "other.json", { tiers: TIERS, fileId: "other" });
    expect(problems).toEqual(['other.json: id "science" must match the file name']);
  });

  test("a file in the first shape is told what changed", () => {
    expect(checkNetwork({ id: "talks", name: "Talks", tier: "learn", kind: "feed" }, "talks.json", { tiers: TIERS })).toEqual([
      'talks.json: "kind" is no longer used. A network always carries shows',
    ]);
    const show = { id: "s", network: "n", title: "S", kind: "creator", videos: [{ vid: "AAAAAAAAAAA", account: "Someone" }] };
    expect(checkShow(show, "s.json", { networks: ["n"] })).toEqual(['s.json: video 1: "account" is called "creator" now']);
  });

  test("tiers need unique ids", () => {
    expect(checkTiers({ tiers: [{ id: "a", name: "A" }, { id: "a", name: "B" }] }, "tiers.json")).toEqual(['tiers.json: tier 2: id "a" is used twice']);
  });

  test("a creator show and a series are both well formed", () => {
    const context = { networks: ["travel"], fileId: "dee", folder: "travel" };
    const creator = { id: "dee", network: "travel", title: "Dee", kind: "creator", youtube: "@dee", videos: [{ vid: "AAAAAAAAAAA", by: "ai", why: "Fits" }] };
    const series = { id: "dee", network: "travel", title: "Dee", kind: "series", seasons: [{ title: "Season 1", episodes: [{ vid: "AAAAAAAAAAA" }] }] };
    const pulled = { id: "dee", network: "travel", title: "Dee", kind: "creator", select: [{ library: "hackertube", channelSlug: "dee" }] };
    for (const show of [creator, series, pulled]) expect(checkShow(show, "dee.json", context)).toEqual([]);
  });

  test("a show reports what is wrong with it", () => {
    const context = { networks: ["travel"], fileId: "dee", folder: "travel" };
    const base = { id: "dee", network: "travel", title: "Dee", kind: "creator" };
    expect(checkShow(base, "k.json", context)).toEqual(['k.json: needs "videos", "seasons" or "select"']);
    expect(checkShow({ ...base, videos: [{ vid: "short" }] }, "k.json", context)).toEqual(['k.json: video 1: "vid" must be an 11 character YouTube video id']);
    expect(checkShow({ ...base, network: "food", videos: [] }, "k.json", context)).toEqual(['k.json: "network" must name an existing network']);
    expect(checkShow({ ...base, videos: [] }, "k.json", { networks: ["travel", "food"], folder: "food" })).toEqual(['k.json: network "travel" must match the folder name']);
    expect(checkShow({ ...base, kind: "channel", videos: [] }, "k.json", context)).toEqual(['k.json: "kind" must be one of creator, series']);
    expect(checkShow({ ...base, seasons: [{ title: "", episodes: [] }] }, "k.json", context)).toEqual(['k.json: a creator show lists "videos". "seasons" are for a series']);
    expect(checkShow({ ...base, select: [{ library: "lib", playlists: "all" }] }, "k.json", context).join("\n")).toContain("belongs in a network file");
  });

  test("transcript lines must run forward in time", () => {
    const cues = [
      { start: "00:00:05.000", end: "00:00:06.000", text: "一" },
      { start: "00:00:02.000", end: "00:00:01.000", text: "二" },
    ];
    const problems = checkTranscript({ videoId: "EXAMPLE0003", cues }, "t.json", "EXAMPLE0003");
    expect(problems).toEqual(["t.json: cue 2: ends before it starts", "t.json: cue 2: starts before the line above it"]);
  });

  test("times read as seconds", () => {
    expect(seconds("01:02:03.500")).toBe(3723.5);
    expect(seconds("02:03")).toBe(123);
    expect(seconds("soon")).toBeNull();
  });
});

describe("networks and their shows", () => {
  // Ann has four videos, Bob three, Cy one. Dee's one video is about something else.
  const by = (creator: string, slug: string) => ({ channel: creator, channelSlug: slug });
  const cards = [
    card("ANN00000001", { ...by("Ann", "ann"), score: 5, categories: ["chess"] }),
    card("ANN00000002", { ...by("Ann", "ann"), score: 9, categories: ["chess"] }),
    card("ANN00000003", { ...by("Ann", "ann"), score: 7, categories: ["chess"] }),
    card("ANN00000004", { ...by("Ann", "ann"), score: 1, categories: ["chess", "proofs"] }),
    card("BOB00000001", { ...by("Bob", "bob"), score: 8, categories: ["chess"] }),
    card("BOB00000002", { ...by("Bob", "bob"), score: 2, categories: ["chess"] }),
    card("BOB00000003", { ...by("Bob", "bob"), score: 4, categories: ["chess"] }),
    card("CY000000001", { ...by("Cy", "cy"), score: 6, categories: ["chess"] }),
    card("DEE00000001", { ...by("Dee", "dee"), score: 3, categories: ["proofs", "chess"] }),
  ];
  const playlist: Playlist = { slug: "path", title: "Path", pitch: "From the start", intro: "", kind: "start", tier: "start", cover: [], items: [{ vid: "BOB00000002", note: "" }, { vid: "ANN00000001", note: "" }] };
  const libraries = new Map([["lib", library(cards, [playlist])]]);
  const games: Network = { id: "games", name: "Games", tier: "learn", select: [{ library: "lib", area: ["games"] }] };

  test("a rule matches on every key, any value in a list, and on the main topic only", () => {
    const areaOf = libraries.get("lib")!.areaOf;
    expect(matches(cards[0], { library: "lib", channelSlug: ["ann", "bob"] }, areaOf)).toBe(true);
    expect(matches(cards[0], { library: "lib", channelSlug: "bob" }, areaOf)).toBe(false);
    expect(matches(cards[0], { library: "lib", area: ["games"] }, areaOf)).toBe(true);
    expect(matches(cards[0], { library: "lib", topic: ["chess"] }, areaOf)).toBe(true);
    // Dee's video touches chess, but its main topic is proofs, so it is a math video.
    expect(matches(cards[8], { library: "lib", area: ["games"] }, areaOf)).toBe(false);
    expect(matches(cards[8], { library: "lib", topic: ["chess"] }, areaOf)).toBe(false);
    expect(matches(cards[8], { library: "lib", area: ["math"] }, areaOf)).toBe(true);
  });

  test("what a network pulls from a library becomes one show per creator, the biggest first", () => {
    const resolved = resolveNetwork(games, tier, [], libraries);
    expect(resolved.shows.map((show) => [show.id, show.kind, show.cards.length])).toEqual([["ann", "creator", 4], ["bob", "creator", 3], ["specials", "creator", 1]]);
    // Inside a show the library's best comes first.
    expect(vids(resolved.shows[0].cards)).toEqual(["ANN00000002", "ANN00000003", "ANN00000001", "ANN00000004"]);
    expect(resolved.shows[0].creator).toBe("Ann");
    expect(resolved.shows[0].creatorSlug).toBe("ann");
  });

  test(`a creator with fewer than ${SHOW_MINIMUM} videos goes to Specials, which comes last`, () => {
    const specials = resolveNetwork(games, tier, [], libraries).shows.at(-1)!;
    expect(specials.specials).toBe(true);
    expect(vids(specials.cards)).toEqual(["CY000000001"]);
    expect(specials.creatorSlug).toBe("");
  });

  test("every video on a network sits under a show, once, and the shows take turns", () => {
    const resolved = resolveNetwork(games, tier, [], libraries);
    expect(vids(resolved.cards)).toEqual(["ANN00000002", "BOB00000001", "CY000000001", "ANN00000003", "BOB00000003", "ANN00000001", "BOB00000002", "ANN00000004"]);
    for (const item of resolved.cards) expect(resolved.showOf.get(item.vid)?.cards.some((entry) => entry.vid === item.vid)).toBe(true);
    expect(resolved.showOf.get("BOB00000003")?.id).toBe("bob");
  });

  test("a show file lists its videos in its own order, names its creator and carries the reason", () => {
    const show: Show = { id: "example-creator", network: "travel", title: "Example Creator", kind: "creator", youtube: "@examplecreator", videos: [{ vid: "ZZZZZZZZZZ2", title: "Second" }, { vid: "ZZZZZZZZZZ1", title: "First", why: "Picked" }] };
    const resolved = resolveNetwork({ id: "travel", name: "Travel", tier: "learn" }, tier, [show], libraries);
    const [listed] = resolved.shows;
    expect(vids(listed.cards)).toEqual(["ZZZZZZZZZZ2", "ZZZZZZZZZZ1"]);
    expect(listed.cards[0].channel).toBe("Example Creator");
    expect(listed.cards[1].reason).toBe("Picked");
    expect([listed.creator, listed.youtube, listed.creatorSlug]).toEqual(["Example Creator", "@examplecreator", ""]);
    expect(resolved.shows.length).toBe(1);
  });

  test("a show can pull a creator from a library, and a series keeps its seasons", () => {
    const pulled: Show = { id: "bob", network: "travel", title: "Bob", kind: "creator", position: 2, select: [{ library: "lib", channelSlug: "bob" }] };
    const series: Show = { id: "drama", network: "travel", title: "Drama", kind: "series", position: 1, seasons: [{ title: "Season 1", episodes: [{ vid: "EEEEEEEEEE1" }, { vid: "EEEEEEEEEE2" }] }, { title: "Season 2", episodes: [{ vid: "EEEEEEEEEE3" }] }] };
    const resolved = resolveNetwork({ id: "travel", name: "Travel", tier: "learn" }, tier, [pulled, series], libraries);
    expect(resolved.shows.map((show) => show.id)).toEqual(["drama", "bob"]);
    expect(resolved.shows[0].seasons.map((season) => [season.title, season.cards.length])).toEqual([["Season 1", 2], ["Season 2", 1]]);
    expect(vids(resolved.shows[1].cards)).toEqual(["BOB00000001", "BOB00000003", "BOB00000002"]);
    expect(resolved.shows[1].creatorSlug).toBe("bob");
  });

  test("a show file for a creator the network also pulls keeps the file's videos first and takes the rest", () => {
    const ann: Show = { id: "ann", network: "games", title: "Ann, hand-picked", kind: "creator", videos: [{ vid: "ANN00000004" }] };
    const resolved = resolveNetwork(games, tier, [ann], libraries);
    expect(resolved.shows.map((show) => show.id)).toEqual(["ann", "bob", "specials"]);
    expect(resolved.shows[0].title).toBe("Ann, hand-picked");
    expect(vids(resolved.shows[0].cards)).toEqual(["ANN00000004", "ANN00000002", "ANN00000003", "ANN00000001"]);
  });

  test("excluded videos never show, whether the network or the show excludes them", () => {
    const network: Network = { ...games, excluded: [{ vid: "ANN00000002" }] };
    const bob: Show = { id: "bob", network: "games", title: "Bob", kind: "creator", select: [{ library: "lib", channelSlug: "bob" }], excluded: [{ vid: "BOB00000001" }] };
    const resolved = resolveNetwork(network, tier, [bob], libraries);
    expect(vids(resolved.cards)).not.toContain("ANN00000002");
    expect(vids(resolved.shows.find((show) => show.id === "bob")!.cards)).toEqual(["BOB00000003", "BOB00000002"]);
  });

  test("easiest order uses the levels and leaves unscored videos last", () => {
    const network: Network = { ...games, order: "easiest" };
    const levels = new Map([["ANN00000004", 10], ["ANN00000001", 40], ["BOB00000002", 20]]);
    const resolved = resolveNetwork(network, tier, [], libraries, levels);
    expect(vids(resolved.shows[0].cards).slice(0, 2)).toEqual(["ANN00000004", "ANN00000001"]);
    expect(vids(resolved.cards).slice(0, 3)).toEqual(["ANN00000004", "BOB00000002", "ANN00000001"]);
  });

  test("a library playlist becomes a series with its own page", () => {
    const resolved = resolveNetwork({ id: "paths", name: "Paths", tier: "learn", select: [{ library: "lib", playlists: "all" }] }, tier, [], libraries);
    expect(resolved.shows.map((show) => [show.id, show.kind, show.playlist])).toEqual([["path", "series", true]]);
    expect(vids(resolved.shows[0].cards)).toEqual(["BOB00000002", "ANN00000001"]);
    // Two creators in one playlist, so no single creator's page stands for it.
    expect(resolved.shows[0].creatorSlug).toBe("");
  });

  test("a video is found on its network and show, the place the viewer came from first", () => {
    const paths = resolveNetwork({ id: "paths", name: "Paths", tier: "learn", select: [{ library: "lib", playlists: "all" }] }, tier, [], libraries);
    const all = [resolveNetwork(games, tier, [], libraries), paths];

    const plain = findVideo(all, "ANN00000001");
    expect([plain?.network.network.id, plain?.show.id]).toEqual(["games", "ann"]);
    expect(vids(plain!.list)).toEqual(["ANN00000002", "ANN00000003", "ANN00000001", "ANN00000004"]);

    const fromPath = findVideo(all, "ANN00000001", { network: "paths", show: "path" });
    expect([fromPath?.network.network.id, fromPath?.show.id]).toEqual(["paths", "path"]);
    expect(vids(fromPath!.list)).toEqual(["BOB00000002", "ANN00000001"]);

    // A place the video is not in is ignored.
    expect(findVideo(all, "CY000000001", { network: "paths", show: "path" })?.show.id).toBe("specials");
    expect(findVideo(all, "NOWHERE0000")).toBeUndefined();
  });

  test("a creator on the keep-out list leaves the network's rules, Specials, show rules and playlists", () => {
    const keepOut = keepOutOf([{ slug: "bob", name: "Bob", why: "test" }, { slug: "cy", name: "Cy", why: "test" }]);
    // Cy was all Specials held, so Specials goes too.
    const resolved = resolveNetwork(games, tier, [], libraries, new Map(), keepOut);
    expect(resolved.shows.map((show) => show.id)).toEqual(["ann"]);
    expect(vids(resolved.cards).filter((vid) => !vid.startsWith("ANN"))).toEqual([]);

    const pulled: Show = { id: "picks", network: "games", title: "Picks", kind: "creator", select: [{ library: "lib", channelSlug: ["ann", "bob"] }] };
    expect(vids(resolveNetwork(games, tier, [pulled], libraries, new Map(), keepOut).shows[0].cards).filter((vid) => !vid.startsWith("ANN"))).toEqual([]);

    const paths: Network = { id: "paths", name: "Paths", tier: "learn", select: [{ library: "lib", playlists: "all" }] };
    expect(vids(resolveNetwork(paths, tier, [], libraries, new Map(), keepOut).shows[0].cards)).toEqual(["ANN00000001"]);
    // A playlist made only of kept-out videos leaves no show behind.
    expect(resolveNetwork(paths, tier, [], libraries, new Map(), keepOutOf([{ slug: "ann", name: "Ann", why: "test" }, { slug: "bob", name: "Bob", why: "test" }])).shows).toEqual([]);
  });

  test("a show file for a kept-out creator is dropped, and so is a listed video by one", () => {
    const keepOut = keepOutOf([{ slug: "bob", name: "Bob", youtube: "@BobTV", why: "test" }, { slug: "zed", name: "Zed", why: "test" }]);
    const byId: Show = { id: "bob", network: "travel", title: "Bob", kind: "creator", videos: [{ vid: "BOB00000001" }] };
    const byHandle: Show = { id: "bobs-show", network: "travel", title: "Bob's show", kind: "creator", youtube: "@bobtv", videos: [{ vid: "XXXXXXXXXX1" }] };
    // Zed's video is in no library, so its creator's name is what matches.
    const mixed: Show = { id: "one-offs", network: "travel", title: "One-offs", kind: "creator", videos: [{ vid: "ZED00000001", creator: "Zed" }, { vid: "CY000000001" }, { vid: "BOB00000002" }] };
    const resolved = resolveNetwork({ id: "travel", name: "Travel", tier: "learn" }, tier, [byId, byHandle, mixed], libraries, new Map(), keepOut);
    expect(resolved.shows.map((show) => show.id)).toEqual(["one-offs"]);
    expect(vids(resolved.shows[0].cards)).toEqual(["CY000000001"]);
  });

  test("a creator with no slug still gets a usable show id", () => {
    expect(slugOf("Kurzgesagt – In a Nutshell")).toBe("kurzgesagt-in-a-nutshell");
    expect(slugOf("頻道")).toBe("creator");
  });
});

describe("content on disk", () => {
  test("the public content has no problems", () => {
    const loaded = loadContent(PUBLIC_DIR, null);
    expect(loaded.problems).toEqual([]);
    expect(loaded.tiers.map((item) => item.id)).toEqual(["learn", "language", "lifestyle", "entertainment", "background"]);
    expect(loaded.networks.map((network) => network.id)).toEqual(["grok-bot", "explainers", "mandarin", "minimalism", "podcasts", "japanese-anime", "music"]);
    // Every tier has at least one starter network, so no tier opens empty.
    for (const item of loaded.tiers) expect(loaded.networks.some((network) => network.tier === item.id)).toBe(true);
  });

  test("the seven starter networks keep their shows, and an empty pick list stays empty", () => {
    const loaded = loadContent(PUBLIC_DIR, null);
    const hackertube = diskLibrary("hackertube", PUBLIC_LIBRARIES.hackertube);
    const libraries = new Map([["hackertube", hackertube]]);
    const resolved = new Map(
      loaded.networks.map((network) => {
        const tier = loaded.tiers.find((item) => item.id === network.tier)!;
        return [network.id, resolveNetwork(network, tier, loaded.shows.get(network.id) ?? [], libraries, new Map(), loaded.keepOut)] as const;
      }),
    );
    expect(loaded.shows.get("grok-bot")?.map((show) => show.id).sort()).toEqual(["agent-desk-daily", "grok", "grok-build", "matt-palmer", "one-offs"]);
    expect(loaded.shows.get("explainers")?.map((show) => show.id).sort()).toEqual(["cgp-grey", "cleo-abram", "design-theory", "fern", "front-page", "maxinomics", "nerdwriter1", "wendover-productions"]);
    for (const id of ["mandarin", "japanese-anime", "minimalism", "podcasts"]) {
      expect(loaded.shows.get(id)).toBeUndefined();
      expect(resolved.get(id)?.shows).toEqual([]);
      expect(resolved.get(id)?.network.select).toEqual([]);
    }
    for (const id of ["grok-bot", "explainers", "music"]) {
      const item = resolved.get(id)!;
      expect(item.shows.length).toBeGreaterThan(0);
      for (const video of item.cards) expect(item.showOf.has(video.vid)).toBe(true);
    }
    // A show file can list a video the library does not hold. Music's videos come from the library.
    for (const video of resolved.get("music")!.cards) expect(hackertube.byId.has(video.vid)).toBe(true);
    // No creator on the keep-out list is on any network.
    const cards = [...resolved.values()].flatMap((item) => item.cards);
    expect(cards.filter((video) => loaded.keepOut.slugs.has(video.channelSlug)).map((video) => video.vid)).toEqual([]);
  });

  test("every creator on the public keep-out list is one the public library knows", () => {
    const { keepOut, problems } = readKeepOut(path.join(PUBLIC_DIR, "keep-out.json"));
    expect(problems).toEqual([]);
    expect(keepOut.creators.length).toBeGreaterThan(0);
    const known = new Set(diskLibrary("hackertube", PUBLIC_LIBRARIES.hackertube).cards.map((item) => item.channelSlug));
    expect(unknownKeptOut(keepOut, known)).toEqual([]);
    expect(unknownKeptOut(keepOutOf([{ slug: "no-such-creator", name: "Nobody", why: "test" }]), known).map((entry) => entry.slug)).toEqual(["no-such-creator"]);
  });

  test("the example private content has no problems and adds to the public content", () => {
    const loaded = loadContent(PUBLIC_DIR, EXAMPLE);
    expect(loaded.problems).toEqual([]);
    expect(loaded.networks.length).toBe(8);
    expect(loaded.shows.get("travel")?.map((show) => show.id).sort()).toEqual(["example-creator", "example-series", "not-just-bikes"]);
    expect(checkTranscripts(EXAMPLE)).toEqual([]);
    expect(loadLevels(EXAMPLE).get("EXAMPLE0004")).toEqual({ score: 41, band: "A2" });
  });

  test("the example transcripts load, and the Simplified one arrives in Traditional", () => {
    expect(transcriptIds(EXAMPLE)).toEqual(["EXAMPLE0003", "EXAMPLE0004"]);
    const plain = loadTranscript(EXAMPLE, "EXAMPLE0003");
    expect([plain?.converted, plain?.transcript.cues.length, plain?.transcript.cues[0].text]).toEqual([false, 3, "外面又下雨了。"]);
    const simplified = loadTranscript(EXAMPLE, "EXAMPLE0004");
    expect([simplified?.converted, simplified?.transcript.lang]).toEqual([true, "zh-Hant"]);
    // Characters change and words do not: 视频 stays 視頻, the word that was said. 只 is 隻 when it counts an animal and 只 in 只有.
    expect(simplified?.transcript.cues.map((cue) => cue.text)).toEqual(["我只有一隻貓。", "視頻下面有字幕。"]);
    expect(simplified?.transcript.cues[0].words?.map((word) => word.w)).toEqual(["我", "只有", "一", "隻", "貓"]);
    expect(toTraditional("只")).toBe("只");
    // No file, a bad id and no content folder all mean no transcript.
    expect([loadTranscript(EXAMPLE, "EXAMPLE0009"), loadTranscript(EXAMPLE, "../tiers"), loadTranscript(null, "EXAMPLE0003")]).toEqual([null, null, null]);
  });

  test("the example dictionary fills in what a transcript leaves out", () => {
    const dictionary = loadDictionary(EXAMPLE);
    expect([dictionary.problems, dictionary.entries.size]).toEqual([[], 12]);
    const reading = readingOf(loadTranscript(EXAMPLE, "EXAMPLE0003")!.transcript, dictionary.entries);
    const word = (text: string) => reading.words.find((item) => item.text === text);
    // Line 1 lists its words with levels: the transcript's level wins, the dictionary adds the rest.
    expect(word("又")).toEqual({ text: "又", band: "A2", py: "yòu", zy: "ㄧㄡˋ", g: "once more, said of something that has happened before", entry: "c/又.html" });
    // Line 2 lists no words, so the dictionary cuts it: 外套 is found whole, 車上 is not in it.
    expect(reading.lines[1].parts.map((part) => (typeof part === "number" ? reading.words[part].text : part))).toEqual(["外套", "放", "在", "車", "上", "了", "。"]);
    // Line 3 says everything about 麵店 itself, and it has no entry to link to.
    expect(word("麵店")).toEqual({ text: "麵店", band: "A2", py: "miàndiàn", zy: "ㄇㄧㄢˋ ㄉㄧㄢˋ", g: "a small restaurant that sells noodles", entry: "" });
    expect(textOf(reading.lines[2], reading.words)).toBe("車站旁邊有麵店。");
  });

  const folder = (files: Record<string, unknown>) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "matcha-"));
    for (const [name, data] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
      fs.writeFileSync(path.join(dir, name), JSON.stringify(data));
    }
    return dir;
  };

  test("a private network replaces the public one with the same id", () => {
    const dir = folder({ "networks/music.json": { id: "music", name: "My music", tier: "background" } });
    const loaded = loadContent(PUBLIC_DIR, dir);
    expect(loaded.problems).toEqual([]);
    expect(loaded.networks.find((network) => network.id === "music")?.name).toBe("My music");
    expect(loaded.notes.length).toBe(1);
    fs.rmSync(dir, { recursive: true });
  });

  test("a show file for a creator on the keep-out list is reported and left out", () => {
    const dir = folder({ "shows/music/cnn.json": { id: "cnn", network: "music", title: "CNN", kind: "creator", videos: [{ vid: "AAAAAAAAAAA" }] } });
    const loaded = loadContent(PUBLIC_DIR, dir);
    expect(loaded.problems.length).toBe(1);
    expect(loaded.problems[0].endsWith('shows/music/cnn.json: "CNN" is on the keep-out list, so this show never shows. Delete the file')).toBe(true);
    expect(loaded.shows.get("music")?.some((show) => show.id === "cnn") ?? false).toBe(false);
    fs.rmSync(dir, { recursive: true });
  });

  test("a private folder can add a show to a public network", () => {
    const dir = folder({ "shows/music/mine.json": { id: "mine", network: "music", title: "Mine", kind: "creator", videos: [{ vid: "AAAAAAAAAAA" }] } });
    const loaded = loadContent(PUBLIC_DIR, dir);
    expect(loaded.problems).toEqual([]);
    expect(loaded.shows.get("music")?.map((show) => show.id)).toEqual(["mine"]);
    fs.rmSync(dir, { recursive: true });
  });

  test("dot files in the shows folders are not content", () => {
    const dir = folder({
      "shows/.DS_Store": {},
      "shows/music/.DS_Store": {},
      "shows/music/.mine.json": { id: "hidden", network: "music", title: "Hidden", kind: "creator", videos: [{ vid: "BBBBBBBBBBB" }] },
      "shows/music/mine.json": { id: "mine", network: "music", title: "Mine", kind: "creator", videos: [{ vid: "AAAAAAAAAAA" }] },
    });
    const loaded = loadContent(PUBLIC_DIR, dir);
    expect(loaded.problems).toEqual([]);
    expect(loaded.shows.get("music")?.map((show) => show.id)).toEqual(["mine"]);
    fs.rmSync(dir, { recursive: true });
  });

  test("a missing library, a misplaced show and the first shape of the folder are all reported", () => {
    const dir = folder({
      "networks/mine.json": { id: "mine", name: "Mine", tier: "learn", select: [{ library: "nowhere" }] },
      "shows/loose.json": { id: "loose", network: "mine", title: "Loose", kind: "creator", videos: [] },
      "shows/mine/pulled.json": { id: "pulled", network: "mine", title: "Pulled", kind: "creator", select: [{ library: "elsewhere" }] },
      "channels/old.json": { id: "old", name: "Old", tier: "learn", kind: "feed" },
    });
    const problems = loadContent(PUBLIC_DIR, dir).problems.join("\n");
    expect(problems).toContain('library "nowhere" was not found');
    expect(problems).toContain('library "elsewhere" was not found');
    expect(problems).toContain("a show file belongs in a folder named after its network");
    expect(problems).toContain("this is the old shape");
    fs.rmSync(dir, { recursive: true });
  });
  test("a dictionary folder is read from Tsumugu Core's entry files and nothing else", () => {
    const dir = folder({
      "dictionary/entries-0.json": [{ h: "把", k: "g", py: "bǎ", u: "g/ba3.html" }, { h: "把", k: "c", b: "A1", py: "bǎ", u: "c/把.html" }, { h: "按照", k: "g", py: "ànzhào", b: null }, { g: "no headword" }],
      "dictionary/entries-10.json": [{ h: "把", k: "g", u: "g/later.html" }, { h: "好", k: "c", b: 3 }],
      "dictionary/entries-meta.json": { count: 4 },
      "dictionary/cjk-00.json": [{ h: "不該讀" }],
      "dictionary/entries-2.json": { not: "a list" },
    });
    const { entries, problems } = loadDictionary(dir);
    expect([...entries.keys()].sort()).toEqual(["好", "把", "按照"].sort());
    // The character entry beats both grammar notes on 把. A level that is not text is dropped.
    expect(entries.get("把")).toEqual({ h: "把", k: "c", u: "c/把.html", g: undefined, py: "bǎ", zy: undefined, b: "A1" });
    expect(entries.get("好")?.b).toBeUndefined();
    expect(problems.join("\n")).toContain('1 entry has no "h"');
    expect(problems.join("\n")).toContain("entries-2.json: must be a list of entries");
    expect(loadDictionary(null).entries.size).toBe(0);
    fs.rmSync(dir, { recursive: true });
  });

  test("a folder in the first shape converts to networks and shows, and nothing is lost", () => {
    const dir = folder({
      "channels/mandarin.json": { id: "mandarin", name: "Mandarin", tier: "learn", kind: "feed", reader: true, order: "easiest" },
      "channels/dramas.json": { id: "dramas", name: "Dramas", tier: "entertainment", kind: "shows" },
      "items/mandarin.json": {
        channel: "mandarin",
        videos: [
          { vid: "EXAMPLE0003", title: "Lesson", account: "Teacher Li", by: "hand" },
          { vid: "EXAMPLE0004", title: "Lesson 2", account: "Teacher Li", by: "ai", why: "Close to your picks" },
          { vid: "EXAMPLE0006", title: "No creator named" },
        ],
        excluded: [{ vid: "EXAMPLE0005", why: "Too fast" }],
      },
      "items/dramas.json": { channel: "dramas", shows: [{ id: "one", title: "Drama One", seasons: [{ title: "Season 1", episodes: [{ vid: "EXAMPLE0001", account: "Studio" }] }] }] },
    });
    expect(loadContent(PUBLIC_DIR, dir).problems.join("\n")).toContain("this is the old shape");

    convertContent(dir);
    const loaded = loadContent(PUBLIC_DIR, dir);
    expect(loaded.problems).toEqual([]);
    const mandarin = loaded.networks.find((network) => network.id === "mandarin");
    expect(mandarin).toEqual({ id: "mandarin", name: "Mandarin", tier: "learn", reader: true, order: "easiest", excluded: [{ vid: "EXAMPLE0005", why: "Too fast" }] });
    expect(loaded.shows.get("mandarin")?.map((show) => [show.id, show.kind, show.creator]).sort()).toEqual([["picks", "series", undefined], ["teacher-li", "creator", "Teacher Li"]]);
    expect(loaded.shows.get("mandarin")?.find((show) => show.id === "teacher-li")?.videos).toEqual([
      { vid: "EXAMPLE0003", title: "Lesson", by: "hand" },
      { vid: "EXAMPLE0004", title: "Lesson 2", by: "ai", why: "Close to your picks" },
    ]);
    expect(loaded.shows.get("dramas")?.[0].seasons?.[0].episodes).toEqual([{ vid: "EXAMPLE0001", creator: "Studio" }]);
    // The old folders are kept, renamed. Running it again changes nothing.
    expect(fs.existsSync(path.join(dir, "channels.old", "mandarin.json"))).toBe(true);
    expect(convertContent(dir)).toEqual(["nothing to convert: no channels/ or items/ folder here"]);
    fs.rmSync(dir, { recursive: true });
  });
});
