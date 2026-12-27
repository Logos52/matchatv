// One short line on why a video is worth watching. The library's own notes were written for Hacker News
// readers ("HN commenters recommend it as the clearest..."). This says the same thing without the preamble.

const WHO = "(?:(?:HN|Hacker News)(?: commenters| users| people| readers| fans)?|Commenters|People|Several commenters|Many commenters)";
const HOW = "(?: (?:repeatedly|widely|often|mostly|mainly|consistently|frequently|regularly|commonly|usually|generally|routinely|constantly|also))?";
const IT = "(?: (?:it|this|this video|this talk|the video|the talk|the series|the lecture|the clip|people to it|others to it|back to it))?";

const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "Comes up whenever X comes up" says it twice. */
const when = (rest: string) => (rest.startsWith("when") ? `Useful ${rest}` : `Comes up ${rest}`);

const RULES: [RegExp, (rest: string) => string][] = [
  [new RegExp(`^${WHO}${HOW} (?:recommends?|treats?|cites?|uses?|links?|offers?|shares?|points? to|refers? to|holds? up|regards?|considers?|describes?|remembers?|mentions?|sees?|brings? up|returns? to|posts?|raises?|passes? around)${IT} as (.+)$`), upper],
  [/^(?:Mostly |Often |Usually |Widely |Repeatedly |Mainly )?(?:[Rr]ecommended|[Cc]ited|[Ll]inked|[Oo]ffered|[Uu]sed|[Pp]ointed to|[Mm]entioned|[Ss]hared|[Hh]eld up|[Bb]rought up|[Pp]osted|[Rr]eferenced) as (.+)$/, upper],
  [/^It is (?=the |an? )(.+)$/, upper],
  [new RegExp(`^${WHO}${HOW} (?:sends?|directs?) (?:people|others|readers) (?:here|to it) for (.+)$`), (rest) => `Good for ${rest}`],
  [new RegExp(`^${WHO}${HOW} recommends?${IT} for (.+)$`), (rest) => `Recommended for ${rest}`],
  [new RegExp(`^${WHO}${HOW} recommends?${IT} to (.+)$`), (rest) => `Recommended to ${rest}`],
  [new RegExp(`^${WHO}${HOW} (?:cites?|uses?|links?|shares?|points? to|refers? to|mentions?|brings? up|returns? to|sends?|brings?)${IT} to (.+)$`), (rest) => `Often used to ${rest}`],
  [new RegExp(`^${WHO}${HOW} (?:cites?|uses?|links?|shares?|points? to|refers? to|mentions?|brings? up|returns? to|sends?|reach(?:es)? for|brings?)${IT}(?: up)? (?=in |when|during |for |alongside )(.+)$`), when],
  [/^(?:Cited|Linked|Pointed to|Mentioned|Shared|Used|Brought up|Raised|Referenced)(?: up)? (?=in |when|during )(.+)$/, when],
];

/** "HN commenters recommend it as the go-to explanation of X." becomes "The go-to explanation of X." */
export function reason(note: string): string {
  let text = note.trim().replace(/\s+/g, " ");
  for (const [pattern, say] of RULES) {
    const found = pattern.exec(text);
    if (found) {
      text = say(found[1]);
      break;
    }
  }
  text = text
    .replace(/\b(?:HN|Hacker News) (threads|discussions|debates|comments)\b/g, "$1")
    .replace(/\bHN (?:commenters|users|people|readers)\b/g, "people")
    .replace(/\bHN's\b/g, "Hacker News's")
    .replace(/\bHN\b/g, "Hacker News")
    .replace(/\b([Cc])ommenters\b/g, (_, c: string) => (c === "C" ? "People" : "people"));
  // "The go-to argument and links it in every thread": the end belonged to the part that was cut.
  text = upper(text).replace(/,? and (?:often |frequently |regularly |repeatedly )?(?:links?|cites?|recommends?|uses?|shares?|points? to|returns? to) it\b.*$/, "");
  return text && !/[.!?…"”)]$/.test(text) ? `${text}.` : text;
}
