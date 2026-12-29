// Study notes for a video: data/matcha/notes/<video id>.md, written by hand in plain Markdown. Only the few
// forms the notes use are read: headings, paragraphs, lists, bold words, links, and a figure. What comes
// out is plain data, so nothing in a file can put markup on the page.

import fs from "node:fs";
import path from "node:path";

import { isVid, linkIn } from "@/lib/route";
import type { Bit, Block, Study } from "@/lib/shelf-types";

export const NOTES = path.join(process.cwd(), "data", "matcha", "notes");

/** Bold words and links. A link into the same video is a moment to jump to. */
function bits(text: string, vid: string): Bit[] {
  const out: Bit[] = [];
  let from = 0;
  for (const found of text.matchAll(/\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g)) {
    if (found.index > from) out.push(text.slice(from, found.index));
    const [whole, bold, words, href] = found;
    const link = href ? linkIn(href) : undefined;
    if (bold) out.push({ b: bold });
    else if (link?.vid === vid) out.push({ at: link.at ?? 0, x: words });
    else if (/^https:\/\//.test(href)) out.push({ href, x: words });
    else out.push(words);
    from = found.index + whole.length;
  }
  if (from < text.length) out.push(text.slice(from));
  return out;
}

const inside = (text: string, tag: RegExp) => tag.exec(text)?.[1]?.replace(/\s+/g, " ").trim();

export function parseStudy(text: string, vid: string): Block[] {
  const out: Block[] = [];
  // A figure can have empty lines in it. Everything else ends at one.
  for (const part of text.replace(/\r/g, "").split(/(<figure>[\s\S]*?<\/figure>)|\n\s*\n/)) {
    const block = part?.trim();
    // The title and the line with the channel are on the page already.
    if (!block || block.startsWith("# ") || /\[Watch on YouTube\]/.test(block)) continue;
    if (block.startsWith("<figure>")) {
      out.push({ fig: vid, alt: inside(block, /alt="([^"]*)"/) ?? "", ...(inside(block, /<figcaption>([\s\S]*?)<\/figcaption>/) ? { cap: inside(block, /<figcaption>([\s\S]*?)<\/figcaption>/) } : {}) });
    } else if (/^#{2,3} /.test(block)) {
      const [head, ...rest] = block.split("\n");
      out.push({ h: head.replace(/^#+ /, "") });
      if (rest.length) out.push(...parseStudy(rest.join("\n"), vid));
    } else if (/^[-*] /.test(block)) {
      out.push({ ul: block.split(/\n(?=[-*] )/).map((line) => bits(line.slice(2).replace(/\s+/g, " "), vid)) });
    } else out.push({ p: bits(block.replace(/\s+/g, " "), vid) });
  }
  return out;
}

const textOf = (list: readonly Bit[]) => list.map((bit) => (typeof bit === "string" ? bit : "b" in bit ? bit.b : bit.x)).join("");

/** Minutes it takes to read, at 200 words a minute. */
export function minutes(blocks: readonly Block[]): number {
  const words = blocks.flatMap((block) => ("h" in block ? [block.h] : "p" in block ? [textOf(block.p)] : "ul" in block ? block.ul.map(textOf) : [])).join(" ").split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
}

/** The notes for a video, or undefined when nobody wrote any. */
export function readStudy(vid: string, folder = NOTES): Study | undefined {
  const file = path.join(/*turbopackIgnore: true*/ folder, `${vid}.md`);
  if (!isVid(vid) || !fs.existsSync(file)) return undefined;
  const blocks = parseStudy(fs.readFileSync(file, "utf8"), vid);
  return blocks.length ? { mins: minutes(blocks), blocks } : undefined;
}
