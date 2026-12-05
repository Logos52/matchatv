import { expect, test } from "bun:test";

import type { Transcript } from "./schema";
import { NOWHERE, chunksOf, clock, converted, coverage, entryHref, follow, hasCard, isSimplified, lineAt, readingOf, stopOf, textOf, tokensOf, verdict, type DictEntry, type Follow } from "./reader";

const dictionary = new Map<string, DictEntry>([
  ["下雨", { h: "下雨", b: "A1", py: "xiàyǔ", zy: "ㄒㄧㄚˋ ㄩˇ", g: "water is coming down from the clouds", u: "w/下雨.html" }],
  ["放", { h: "放", b: "A1", py: "fàng", g: "to set something down", u: "c/放.html" }],
  ["外套", { h: "外套", b: "A2", py: "wàitào", g: "worn over other clothes" }],
]);
const texts = (line: string, words?: Parameters<typeof tokensOf>[1], dict = dictionary) => tokensOf(line, words, dict).map((item) => item.text);

test("the words a transcript lists are found in order, and punctuation is not a word", () => {
  const tokens = tokensOf("外面又下雨了。", [{ w: "外面", band: "Novice 1" }, { w: "又", band: "B1" }, { w: "下雨", band: "Novice 1" }, { w: "了", band: "Novice 1" }]);
  expect(tokens.map((item) => item.text)).toEqual(["外面", "又", "下雨", "了", "。"]);
  expect(tokens.map((item) => item.word)).toEqual([true, true, true, true, false]);
  expect(tokens[1].band).toBe("B1");
});

test("what the transcript says about a word wins, and the dictionary fills in the rest", () => {
  const [rain] = tokensOf("下雨", [{ w: "下雨", band: "Novice 1", g: "wet weather" }], dictionary);
  expect(rain).toEqual({ text: "下雨", word: true, band: "Novice 1", py: "xiàyǔ", zy: "ㄒㄧㄚˋ ㄩˇ", g: "wet weather", entry: "w/下雨.html" });
});

test("a line with no word list is cut by the dictionary's longest word, else character by character", () => {
  expect(texts("外套放在車上了。")).toEqual(["外套", "放", "在", "車", "上", "了", "。"]);
  expect(texts("外套放在車上了。", undefined, new Map())).toEqual(["外", "套", "放", "在", "車", "上", "了", "。"]);
  // A partial list: the gap before and after the listed word is cut the same way.
  expect(texts("下雨時放外套的地方", [{ w: "放" }])).toEqual(["下雨", "時", "放", "外套", "的", "地", "方"]);
  // Latin text and numbers stay together and are not words.
  expect(tokensOf("OK，外套 3 件", undefined, dictionary).map((item) => [item.text, item.word])).toEqual([["OK，", false], ["外套", true], [" 3 ", false], ["件", true]]);
});

test("a repeated word is matched where it comes, and a listed word that is not in the line is skipped", () => {
  expect(texts("幫幫我", [{ w: "幫" }, { w: "幫" }, { w: "他" }, { w: "我" }], new Map())).toEqual(["幫", "幫", "我"]);
});

const transcript: Transcript = {
  videoId: "EXAMPLE0003",
  cues: [
    { start: "00:00:01.000", end: "00:00:03.200", text: "外面又下雨了。", tr: "It is raining outside again.", words: [{ w: "外面", band: "Novice 1" }, { w: "又", band: "B1" }, { w: "下雨", band: "Novice 1" }, { w: "了", band: "Novice 1" }] },
    { start: "00:00:03.400", end: "00:00:06.000", text: "外套放在車上了。" },
    { start: "00:01:05.000", end: "00:01:07.000", text: "放", speaker: "甲" },
  ],
};

test("a reading keeps each distinct word once and its lines point at them", () => {
  const reading = readingOf(transcript, dictionary);
  expect(reading.lines.map((line) => [line.start, line.end])).toEqual([[1, 3.2], [3.4, 6], [65, 67]]);
  expect(reading.lines.map((line) => textOf(line, reading.words))).toEqual(["外面又下雨了。", "外套放在車上了。", "放"]);
  expect([reading.lines[0].tr, reading.lines[1].tr, reading.lines[2].speaker]).toEqual(["It is raining outside again.", "", "甲"]);
  // 放 is said twice and held once. 了 comes with a level in line 1 and without one in line 2, so it is two words.
  expect(reading.words.map((word) => word.text)).toEqual(["外面", "又", "下雨", "了", "外套", "放", "在", "車", "上", "了"]);
  expect(reading.lines[1].parts).toEqual([4, 5, 6, 7, 8, 9, "。"]);
  expect(reading.lines[2].parts).toEqual([5]);
});

test("a word gets a card only when there is something to say, and a link only when it has an entry", () => {
  const { words } = readingOf(transcript, dictionary);
  const by = (text: string) => words.find((word) => word.text === text)!;
  expect([hasCard(by("下雨")), hasCard(by("外套")), hasCard(by("在"))]).toEqual([true, true, false]);
  expect(entryHref(by("下雨"), "pinyin")).toBe("https://tsumugu-ed.com/w/%E4%B8%8B%E9%9B%A8.html?s=trad&r=pinyin&g=en");
  expect(entryHref(by("放"), "zhuyin")).toBe("https://tsumugu-ed.com/c/%E6%94%BE.html?s=trad&r=zhuyin&g=en");
  expect(entryHref(by("外套"), "pinyin")).toBe("");
});

test("a word holds on to the punctuation around it, so no line starts with a full stop", () => {
  expect(chunksOf([0, 1, "。"])).toEqual([{ word: 0, before: "", after: "" }, { word: 1, before: "", after: "。" }]);
  // Quotes open before a word and close after one. A comma and the quote that follows it part ways.
  expect(chunksOf(["他說：「", 0, 1, "」，「", 2, "！」"])).toEqual(["他說：", { word: 0, before: "「", after: "" }, { word: 1, before: "", after: "」，" }, { word: 2, before: "「", after: "！」" }]);
  // Text between words that is no punctuation stays where it is, and so does text with no word beside it.
  expect(chunksOf([0, " 3 ", 1, "，OK"])).toEqual([{ word: 0, before: "", after: "" }, " 3 ", { word: 1, before: "", after: "，" }, "OK"]);
  expect(chunksOf(["……", 0])).toEqual(["……", { word: 0, before: "", after: "" }]);
  expect(chunksOf(["（笑）"])).toEqual(["（笑）"]);
});

const lines = readingOf(transcript).lines;

test("the current line is the last one that has started", () => {
  expect([0, 1, 3.3, 3.4, 30, 65, 999].map((time) => lineAt(lines, time))).toEqual([-1, 0, 0, 1, 1, 2, 2]);
  expect(lineAt([], 5)).toBe(-1);
});

test("a line stops at its end, or where the next line starts when that comes first", () => {
  const overlapping = [{ start: 1, end: 5 }, { start: 3, end: 6 }, { start: 6, end: 6 }];
  expect([0, 1, 2].map((index) => stopOf(overlapping, index))).toEqual([3, 6, 6.2]);
  expect(stopOf(lines, 0)).toBe(3.2);
});

/** Runs the video through `times` and gives the lines it finished on the way. */
function play(times: number[], from: Follow = NOWHERE): number[] {
  let state = from;
  const finished: number[] = [];
  for (const time of times) {
    const result = follow(lines, state, time);
    state = result.now;
    if (result.finished >= 0) finished.push(result.finished);
  }
  return finished;
}

test("playing through the end of a line finishes it once", () => {
  // Line 1 runs 1 to 3.2, then a gap, line 2 runs 3.4 to 6.
  expect(play([0.5, 1.1, 2, 3.1, 3.25, 3.3, 3.5, 5.9, 6.05, 6.1])).toEqual([0, 1]);
  // Lines that touch: the time that ends one is already inside the next.
  const touching = [{ start: 0, end: 2 }, { start: 2, end: 4 }];
  let state = NOWHERE;
  const seen = [1, 1.9, 2.02, 3.9, 4.01].map((time) => {
    const result = follow(touching, state, time);
    state = result.now;
    return result.finished;
  });
  expect(seen).toEqual([-1, -1, 0, -1, 1]);
});

test("jumping around the video finishes nothing", () => {
  // Forward from inside line 1 to far inside line 3, back to line 1, and from before the first line.
  expect(play([2, 66, 2, 0.2, 5])).toEqual([]);
  // Starting again from nowhere, as the view does after it moves the video itself.
  expect(play([3.3], NOWHERE)).toEqual([]);
});

test("how much of a video is known counts every word said that has a level", () => {
  const reading = readingOf(transcript, dictionary);
  // With levels: 外面 又 下雨 了 (line 1), 外套 放 (line 2), 放 (line 3). 在 車 上 了 in line 2 have none.
  expect(coverage(reading, "Novice 1")).toEqual({ words: 7, known: 3, percent: 43 });
  expect(coverage(reading, "A2")).toEqual({ words: 7, known: 6, percent: 86 });
  expect(coverage(reading, "B1").percent).toBe(100);
  expect(coverage(readingOf(transcript), "A1")).toEqual({ words: 4, known: 3, percent: 75 });
  expect(coverage({ lines: [], words: [] }, "A1").percent).toBeNull();
});

test("the range is 80 to 95 percent known", () => {
  expect([null, 79, 80, 95, 96].map(verdict)).toEqual(["", "Above your range", "In your range", "In your range", "Easy for you"]);
});

test("a line's start reads as a clock", () => {
  expect([0, 65, 3723.9].map(clock)).toEqual(["0:00", "1:05", "1:02:03"]);
});

test("only a tag that says Simplified counts as Simplified", () => {
  expect(["zh-Hans", "zh-CN", "zh-hans-CN", "cmn-Hans", "zh_SG"].map(isSimplified)).toEqual([true, true, true, true, true]);
  expect(["zh", "zh-Hant", "zh-TW", "zh-HK", "en", undefined].map(isSimplified)).toEqual([false, false, false, false, false, false]);
});

test("converting keeps each listed word where it was in the line", () => {
  // A stand-in converter with the trap that matters: 发 alone is 發, inside 头发 it is 髮.
  const convert = (text: string) => text.replaceAll("头发", "頭髮").replaceAll("发", "發").replaceAll("现", "現").replaceAll("长", "長");
  const simplified: Transcript = { videoId: "EXAMPLE0003", lang: "zh-Hans", cues: [{ start: "0:01", end: "0:03", text: "头发长，发现", tr: "x", words: [{ w: "头发", band: "A2" }, { w: "长" }, { w: "没有" }, { w: "发现", py: "fāxiàn" }] }, { start: "0:04", end: "0:05", text: "发" }] };
  const out = converted(simplified, convert);
  expect(out.lang).toBe("zh-Hant");
  expect(out.cues[0].text).toBe("頭髮長，發現");
  expect(out.cues[0].words).toEqual([{ w: "頭髮", band: "A2" }, { w: "長" }, { w: "發現", py: "fāxiàn" }]);
  expect([out.cues[0].tr, out.cues[1].text, out.cues[1].words]).toEqual(["x", "發", undefined]);
  // A converter that changes a line's length: each word is converted on its own instead.
  const longer = converted({ videoId: "EXAMPLE0003", cues: [{ start: "0:01", end: "0:02", text: "互联网好", words: [{ w: "互联网" }, { w: "好" }] }] }, (text) => text.replaceAll("互联网", "網際網路"));
  expect(longer.cues[0].words).toEqual([{ w: "網際網路" }, { w: "好" }]);
});
