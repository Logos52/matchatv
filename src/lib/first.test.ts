import { expect, test } from "bun:test";

import { otherChannel } from "@/lib/first";
import { shelf } from "@/lib/shelf";

test("a channel that is here for a pinned video still shows all it has in the library", () => {
  const some = Object.entries(shelf().channels).filter(([, channel]) => channel.more);
  expect(some.length).toBeGreaterThan(0);
  for (const [id, { name, count, videos }] of some) {
    const { channel, videos: all } = otherChannel(id)!;
    expect([channel.name, channel.count, all.length]).toEqual([name, count, count]);
    expect(all.slice(0, videos!.length).map((video) => video.v)).toEqual(videos!);
    expect(new Set(all.map((video) => video.v)).size).toBe(all.length);
  }
});

test("a channel on the list has everything on the shelf already", () => {
  expect(otherChannel("veritasium")).toBeNull();
  expect(otherChannel("nobody-by-this-name")).toBeNull();
});
