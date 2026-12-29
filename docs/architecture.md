# How it is built

Next.js 16 with React 19. No database, no accounts. The server reads files and answers with pages. Everything personal stays in the browser.

## One page for every address

`src/app/[[...path]]/page.tsx` catches every address and draws `App` (`src/components/app.tsx`). After the first load, moving around changes the address with `history.pushState` and redraws. It never loads a new page. That is what keeps a video playing while the page around it changes: an iframe that is moved or put back in the page starts over.

- `src/lib/route.ts` reads and writes addresses: `/`, `/section/<id>`, `/section/<id>/channels`, `/section/<id>/<part>` for a part of a divided section, `/channel/<id>`, `/watch/<video id>` (`?t=3234` starts it there), `/explore`, `/explore/<topic>`, `/explore/<topic>/<narrower one>`, `/series`, `/series/<id>`, `/search?q=`, `/new`, `/later`, `/saved`, `/notes`, `/watched`, `/list/<id>` for a list someone made, `/hidden`, `/sections`, `/next`, `/about`.
- `src/components/use-nav.ts` holds where the app is, which page it came from, and for each place in the history its scroll position and what was chosen on it. Going back brings both back.
- Links work as usual in a new tab, and without the app's script they still lead to a full page.

## What the server sends

`src/lib/shelf.ts` builds the shelf once: the sections in their order, with their pinned videos and channels, from `channel-list/channels.md`, the looks from `data/matcha/sections.json`, lines from `data/matcha/picks.json`, and the videos of those channels from `data/catalog`. `frontOf` in `src/lib/derive.ts` puts a section's front page together in the browser, because it leaves out what someone has seen. Channels are matched to the library by name. `personal` in the same file takes out what someone hid and adds the videos they put in a section themselves.

`src/lib/explore.ts` reads the topics and series of the library. Their videos are not on the shelf. A page of theirs brings a sheet: the first 24 videos with the page, and all of them a moment later.

| Address | What |
|---|---|
| any page | The part of the shelf it needs for its first screen. Made once, and again after six hours. |
| `/shelf.json` | The whole shelf, with the names of all topics and series, about 115 KB compressed. Asked for once per visit. |
| `/extra.json` | Lengths, channel pictures and new uploads. Empty without a YouTube key. |
| `/api/find?q=` | Search in the whole library, for what is not on the shelf. |
| `/api/video/<id>` | The longer text about a video, its moments, its study notes, and the video itself when it is not on the shelf. |
| `/api/channel/<id>` | A channel that is in the library and not on the channel list. |
| `/api/sheet/<address>` | The videos of a topic, a series, a search, or a channel's latest uploads. The address is the page's own. |
| `/api/any/<id>` | Title and channel of any video on YouTube, for someone who pasted its link. Not for creators who are kept out. |

## YouTube

- **The player** (`src/components/tube.tsx`) is YouTube's own, from `www.youtube-nocookie.com`. The app talks to it with `postMessage` and keeps its time in `src/lib/player-bus.ts`, which the notes read. It is one element for the whole visit. The styles lay it over its place on the watch page, or make it small at the side. Another video is put into the same player with `loadVideoById`.
- **The data service** (`src/lib/youtube.ts`, `src/lib/extra.ts`) is asked only when the server has `YOUTUBE_API_KEY`. Each answer is kept once for the whole site: channels and lengths for a week, the last 15 uploads of each channel for six hours. New, and the page of a channel nobody has picked from, are made of those. An answer with many failures is thrown away, not kept. A key may spend 10,000 units a day. The first round costs about 900, and the uploads about 400 every six hours. Pages and `/extra.json` are built apart, so each can cost double.
- **Shorts** are left out by length: three minutes or less. Where a channel's last 15 videos are nearly all Shorts, the 35 before them are looked at too.

## What is stored in the browser

One `localStorage` key, `matcha.v1`. `src/lib/my.ts` describes it and holds the functions that change it, all without side effects. `src/components/use-my.ts` ties it to the page and to other tabs. `read` checks every field, so an old or damaged copy loses only what cannot be used.

A video counts as started after 10 seconds and as seen after 93 percent.

Lists, own videos in a section, started series and what is hidden are in there too. A pasted video is known to that browser alone: for anyone else its address says it isn't on Matcha TV.

## Not on the site now

The first version had more views: Modes, Networks, Feed, Topics, a view builder, comments, and a Chinese reading view. They left when the new design came in and return one by one as they are drawn in it. Their last code is at commit `a99c708`. Three parts are still here because the content check uses them: `src/lib/matcha/`, `data/matcha/networks` with `shows`, and `content.example/`.
