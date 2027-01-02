# Matcha TV

A quiet way to watch YouTube. Channels are sorted into sections, a line under each video says why it is worth your time, and you can take notes that keep their moment in the video.

**[matchatv.vercel.app](https://matchatv.vercel.app)**

## What it does

- **33 sections, 300 channels.** Each section opens on a front page: videos pinned by hand, or the best ones you haven't seen. A section can have parts, each with a page of its own. Pin the sections you use most.
- **Explore.** About 5,850 videos that readers of Hacker News pass on to each other, in 16 topics with 150 narrower ones. Filter by kind of video and by who it is for.
- **Series.** 27 ready-made lists to watch in order, with a line on why each video is in it.
- **Your own videos and lists.** Paste any YouTube link into search and watch it here. Put it in a list of your own, or on top of a section. Only you see it.
- **List or pictures.** Words first, or thumbnails. Every section remembers which.
- **A page that never restarts the video.** Go back to the list and the video keeps playing small at the side. Press its title and it is large again.
- **The player you know from YouTube.** The same controls in the same places, and the same keys: chapters, captions and their language, speed, theater mode, full screen, a sleep timer. Press ? for the keys.
- **Study notes** under some talks: what it says, and what is worth going back to.
- **Notes beside the video.** Press N and write. The video pauses while you type, and each line keeps its time. Press the time to go back there. Copy the lot as Markdown.
- **Continue, Up next, Watch later, Saved, Watched.** Videos go on from where you stopped. A part of a video stops at its end.
- **Search with ⌘K.** Sections, channels, about 5,900 videos, your lists and your own notes. All results have a page.
- **Hide** a video or a channel you don't want to see. Settings brings it back.
- **Light or dark**, like the device or as you choose, with five accent colors.
- **New uploads, channel pictures, chapters and video lengths**, when the site has a YouTube key.

There are no accounts. Lists and notes stay in the browser, and Settings can save a backup file.

Every video plays in YouTube's own player. No view counts, no likes, no Shorts.

## Run it

You need [Bun](https://bun.sh) 1.4.4 or newer.

```bash
bun install
bun dev            # http://localhost:3000
```

Without a key everything works except new uploads, channel pictures, chapters and video lengths. To add them, make a [YouTube Data API](https://developers.google.com/youtube/v3/getting-started) key and put it in `.env.local`, which git ignores:

```
YOUTUBE_API_KEY=your-key
```

Checks, the same ones GitHub runs on every push:

```bash
bun test
bun run typecheck
bun run lint
bun run build
```

## Change what is on it

| To | Edit |
|---|---|
| reorder or divide sections, pin a video to a front page, add a channel | `channel-list/channels.md` |
| write a line for a library video | `data/matcha/picks.json` |
| add a summary and moments to a video | `data/matcha/moments/` |
| add study notes to a video | `data/matcha/notes/` |
| change a section's icon, color or group | `data/matcha/sections.json` |
| rename a topic in Explore, or change its icon | `data/matcha/topics.json` |
| keep a creator off the site | `data/matcha/keep-out.json` |

[docs/content.md](docs/content.md) has the formats. `bun test` says when something in them does not fit.

## Where things are

```text
src/app/           pages, routes and matcha.css, the whole look in one file
src/components/    the app: frame, pages, player, notes, search
src/lib/           the shelf, the library, what is stored in the browser, YouTube
data/catalog/      the HackerTube library
data/matcha/       looks, lines, moments, study notes, topics, keep-out list, and the starter networks
channel-list/      the sections in order, with their pinned videos and channels
docs/              content formats, how it is built, hosting, changes
design.md          the look, and the rules behind it
```

## License and credits

The code is under the [MIT License](LICENSE).

- It began as [HTube](https://github.com/Justmalhar/HTube) by Malhar Ujawane, at commit `8d9ee9e`.
- The library in `data/catalog` and `data/source` comes from [HackerTube](https://hackertube.org) by Andrej Karpathy, under the [Open Data Commons Attribution License 1.0](https://opendatacommons.org/licenses/by/1-0/). It is built from the [Hacker News archive](https://huggingface.co/datasets/open-index/hacker-news). Comments belong to their authors.
- The icons are [MingCute](https://www.mingcute.com), under the [Apache License 2.0](docs/licenses/Apache-2.0.txt).
- The letters in the player are [Roboto](https://github.com/googlefonts/roboto-classic), under the [SIL Open Font License 1.1](docs/licenses/OFL-1.1-Roboto.txt).
- Video titles, thumbnails, names and handles belong to their creators.

Matcha TV is not made or endorsed by YouTube, Google, Hacker News, Y Combinator, or any creator shown.
