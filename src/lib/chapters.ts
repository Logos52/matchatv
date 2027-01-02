// A video's chapters, from the list of times in its description. YouTube makes them from the same list,
// by the same rules: it starts at 0:00, has three or more, in order, each at least ten seconds long.

import type { Moment } from "@/lib/shelf-types";

const TIME = String.raw`(?:(\d{1,2}):)?(\d{1,2}):(\d{2})`;
/** "0:00 Name", "(0:00) - Name" and "1. 0:00 Name", or "Name 0:00". */
const FIRST = new RegExp(String.raw`^[^\p{L}\p{N}]*(?:\d{1,2}[.)]\s+)?[^\p{L}\p{N}]*${TIME}(?![\d:])(.*)$`, "u");
const LAST = new RegExp(String.raw`^(.*?)[\s([{–—-]+${TIME}[\s)\]}]*$`, "u");
const SHORTEST = 10;

/** Without the dashes, brackets and second time around a name. */
const tidy = (name: string) =>
  name
    .replace(new RegExp(String.raw`^[\s–—-]*${TIME}`, "u"), "")
    .replace(/^[\s\-–—:|.,)\]}>•·~=]+|[\s\-–—:|,([{<•·~=]+$/gu, "")
    .trim();

const seconds = (hours: string | undefined, minutes: string, rest: string) => Number(hours ?? 0) * 3600 + Number(minutes) * 60 + Number(rest);

/** The chapters, or none when the list would not make any on YouTube either. */
export function chaptersIn(text: string): Moment[] {
  const found = text.split(/\r?\n/).flatMap((line): Moment[] => {
    const first = FIRST.exec(line);
    if (first) return [{ at: seconds(first[1], first[2], first[3]), label: tidy(first[4]) }];
    const last = LAST.exec(line);
    return last ? [{ at: seconds(last[2], last[3], last[4]), label: tidy(last[1]) }] : [];
  });
  // A description can have other times in it. The list starts at the first 0:00 and ends where the order does.
  const start = found.findIndex(({ at }) => at === 0);
  if (start < 0) return [];
  const list = [found[start]];
  for (const moment of found.slice(start + 1)) {
    if (moment.at <= list.at(-1)!.at) break;
    list.push(moment);
  }
  const good = list.length >= 3 && list.every(({ at, label }, index) => label && (index === 0 || at - list[index - 1].at >= SHORTEST));
  return good ? list : [];
}
