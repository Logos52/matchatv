// What the app shows, in the shape the browser holds it. Short keys: the whole shelf is one download.

/** A video. */
export type Video = {
  v: string;
  /** Title, without the channel's own name at the end. */
  t: string;
  /** Channel id: a key of `Shelf.channels`. */
  c: string;
  /** One line on why it is worth watching. */
  w?: string;
  /** Length in seconds. Known only when the site has a YouTube key. */
  n?: number;
  /** New uploads: the day it came out, as 2026-12-24. */
  d?: string;
  /** On the pages of the library: what kind of video it is, who it is for, and its narrower topics. */
  k?: string;
  l?: string;
  g?: string[];
};

export type Channel = {
  name: string;
  /** YouTube handle without the @, when it is on the channel list. */
  handle?: string;
  about?: string;
  /** Talks about everything. Its videos come after the others and never lead a section by themselves. */
  broad?: boolean;
  /** Not on the channel list, and here for a pinned video. The library has more of its videos than the shelf. */
  more?: boolean;
  /** How many of its videos the site has. */
  count: number;
  /** Best first. Left out until the whole shelf has loaded, unless this page needs it. */
  videos?: string[];
};

/** A place on a section's front page: a video, or a part of one. */
export type Pin = {
  v: string;
  /** Where the part starts and ends, in seconds. */
  s?: number;
  e?: number;
  /** What the part is called. */
  t?: string;
  /** Why this one, here. */
  w?: string;
};

export type Section = {
  id: string;
  name: string;
  about: string;
  icon: string;
  color: string;
  group: string;
  /** Place among the pinned ones, for someone who has not chosen their own. */
  pin?: number;
  /** What was pinned to the front page by hand. The app fills the rest. */
  front?: Pin[];
  /** A section can be divided. It shows its parts one below the other, and each has a page of its own. */
  parts?: Section[];
  /** On a part: the section it belongs to. */
  of?: string;
  /** In a divided section, also those of its parts. */
  channels: string[];
  count: number;
  videos?: string[];
};

/** A topic of the library, or a narrower one inside it. */
export type Topic = { id: string; name: string; count: number; icon?: string; color?: string; topics?: Topic[] };

/** A ready-made list, in the order to watch it. `first`: a good one to start with. `cover`: the video whose picture it has. */
export type Series = { id: string; name: string; about: string; first: boolean; cover: string; videos: string[] };

/** The library beyond the sections: how many videos it has, its topics and its series. */
export type Library = { count: number; topics: Topic[]; series: Series[] };

export type Shelf = {
  groups: string[];
  sections: Section[];
  channels: Record<string, Channel>;
  videos: Record<string, Video>;
  /** Left out of the slice for pages that don't show it. */
  library?: Library;
  /** False for the slice a page is served with, true once everything is here. */
  whole: boolean;
};

/** What only YouTube knows. Asked for with a key, kept for days at most, never written to a file. */
export type Extra = {
  /** Seconds by video id. */
  lengths: Record<string, number>;
  /** Channel picture by channel id. */
  faces: Record<string, string>;
  /** Uploads of the last 30 days, newest first. */
  fresh: Video[];
};

export const NOTHING_EXTRA: Extra = { lengths: {}, faces: {}, fresh: [] };

/** The videos of a page that is not on the shelf: a topic, a series, or the results of a search. */
export type Sheet = {
  videos: Video[];
  channels: Record<string, Channel>;
  /** On the page of all topics: which of the videos stand for which topic. */
  best?: Record<string, string[]>;
  /** On a series: a few words before it, and a line for each video. */
  intro?: string;
  notes?: string[];
  /** False when only the first ones are here. */
  whole: boolean;
};

/** A moment worth jumping to, in seconds. */
export type Moment = { at: number; label: string };

/** The long text for one video's page, and the video itself for one the shelf does not have. `fold`: keep it closed until asked, because reading it would spoil the listening. `chapters` are the video's own, for the line in the player, and `paid` says that someone paid to be in it. */
export type Detail = { about?: string; moments?: Moment[]; chapters?: Moment[]; paid?: boolean; fold?: boolean; said?: Said; study?: Study; video?: Video; channel?: Channel };

/** A piece of a line: words, bold words, a moment in the video, or a link. */
export type Bit = string | { b: string } | { at: number; x: string } | { href: string; x: string };
/** `fig` names a picture in public/notes, with a light and a dark one. */
export type Block = { h: string } | { p: Bit[] } | { ul: Bit[][] } | { fig: string; alt: string; cap?: string };
/** Notes someone wrote about the video, to study it by. `mins`: how long they take to read. */
export type Study = { mins: number; blocks: Block[] };

/** What someone on Hacker News wrote about a video. `id` is the comment's number there. */
export type Said = { x: string; year?: string; id?: number };
