// Summaries and moments for single videos: data/matcha/moments/<video id>.json, one file each.
// Grok Bot writes them, in its own words. The shape is described in docs/content.md.

import fs from "node:fs";
import path from "node:path";

import { isVid } from "@/lib/route";
import type { Detail, Moment } from "@/lib/shelf-types";

export const MOMENTS = path.join(process.cwd(), "data", "matcha", "moments");

export type MomentsFile = { vid: string; title: string; channel: string; lang: string; summary: string; moments: Moment[] };

const words = (text: string) => text.trim().split(/\s+/).length;

/** What is wrong with a file, in words for whoever wrote it. Nothing when it is right. */
export function problemsIn(file: string, data: unknown): string[] {
  const { vid, title, channel, lang, summary, moments } = (data ?? {}) as Partial<MomentsFile>;
  const out: string[] = [];
  const say = (bad: boolean, text: string) => bad && out.push(`${file}: ${text}`);
  say(typeof vid !== "string" || !isVid(vid) || `${vid}.json` !== file, "vid must be the video's id, and the file is named after it");
  say(!title?.trim() || !channel?.trim(), "title and channel are missing");
  say(!/^[a-z]{2,3}(-[A-Za-z]+)?$/.test(lang ?? ""), "lang must be a language code such as en or zh");
  say(!summary?.trim() || summary.length > 240, "summary must be 1 to 240 characters");
  if (!Array.isArray(moments) || moments.length < 3 || moments.length > 5) say(true, "there must be 3 to 5 moments");
  else
    moments.forEach(({ at, label }, index) => {
      say(!Number.isInteger(at) || at < 0 || (index > 0 && at <= moments[index - 1].at), `moment ${index + 1}: at must be whole seconds, later than the one before`);
      say(typeof label !== "string" || !label.trim() || words(label) > 10 || /\.$/.test(label.trim()), `moment ${index + 1}: label must be 1 to 10 words without a period`);
    });
  return out;
}

export function readMoments(vid: string, folder = MOMENTS): Pick<Detail, "about" | "moments" | "fold"> {
  const file = path.join(/*turbopackIgnore: true*/ folder, `${vid}.json`);
  if (!isVid(vid) || !fs.existsSync(file)) return {};
  const data = JSON.parse(fs.readFileSync(file, "utf8")) as MomentsFile;
  if (problemsIn(`${vid}.json`, data).length) return {};
  // Reading along would spoil listening practice, so for Chinese it waits until someone asks.
  return { about: data.summary, moments: data.moments, ...(data.lang.startsWith("zh") ? { fold: true } : {}) };
}
