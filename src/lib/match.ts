// How well a text answers a search. The same here and on the server, so results keep their order.

/** Letters and numbers. Chinese is written without spaces, so there every sign can start a word. */
const INSIDE = /[\p{L}\p{N}]/u;
const HAN = /\p{Script=Han}/u;
const joins = (char: string | undefined) => char !== undefined && INSIDE.test(char) && !HAN.test(char);

/** 3 when `word` stands in the text by itself, 2 when a word starts with it, 1 when it is inside one, 0 when it is not there. Both in small letters. */
export function holds(text: string, word: string): number {
  let best = 0;
  for (let at = text.indexOf(word); at >= 0 && best < 3; at = text.indexOf(word, at + 1)) {
    const starts = !joins(text[at - 1]) || !joins(word[0]);
    const ends = !joins(text[at + word.length]) || !joins(word.at(-1));
    best = Math.max(best, starts ? (ends ? 3 : 2) : 1);
  }
  return best;
}

export const wordsOf = (text: string): string[] => text.toLowerCase().normalize("NFKC").split(/[^\p{L}\p{N}+#]+/u).filter(Boolean);

const TITLE = [0, 2, 8, 10];
const CHANNEL = [0, 1, 6, 7];
const REST = [0, 0.5, 2, 2.5];

/** How well a video answers the search: 0 when a word is missing. The title counts most, then the channel, then what is said about it. */
export function fit(query: string, title: string, channel: string, rest = ""): number {
  const words = wordsOf(query);
  if (!words.length) return 0;
  const [inTitle, inChannel, inRest] = [title, channel, rest].map((text) => text.toLowerCase().normalize("NFKC"));
  let sum = 0;
  for (const word of words) {
    const best = Math.max(TITLE[holds(inTitle, word)], CHANNEL[holds(inChannel, word)], REST[holds(inRest, word)]);
    if (!best) return 0;
    sum += best;
  }
  // All of it, in this order.
  if (words.length > 1 && holds(inTitle, words.join(" ")) > 1) sum += 20;
  return sum / words.length;
}
