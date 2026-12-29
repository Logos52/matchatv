# How it is built

Next.js 16 with React 19. No database, no accounts. The server reads files and answers with pages. Everything personal stays in the browser.

## One page for every address

`src/app/[[...path]]/page.tsx` catches every address and draws `App` (`src/components/app.tsx`). After the first load, moving around changes the address with `history.pushState` and redraws. It never loads a new page. That is what keeps a video playing while the page around it changes: an iframe that is moved or put back in the page starts over.

- `src/lib/route.ts` reads and writes addresses: `/`, `/section/<id>`, `/section/<id>/channels`, `/section/<id>/<part>` for a part of a divided section, `/channel/<id>`, `/watch/<video id>` (`?t=3234` starts it there), `/new`, `/later`, `/saved`, `/notes`, `/watched`, `/sections`, `/next`, `/about`.
- `src/components/use-nav.ts` holds where the app is, which page it came from, and the scroll position of each place in the history.
- Links work as usual in a new tab, and without the app's script they still lead to a full page.

## What the server sends

`src/lib/shelf.ts` builds the shelf once: the sections in their order, with their pinned videos and channels, from `channel-list/channels.md`, the looks from `data/matcha/sections.json`, lines from `data/matcha/picks.json`, and the videos of those channels from `data/catalog`. `frontOf` in `src/lib/derive.ts` puts a section's front page together in the browser, because it leaves out what someone has seen. Channels are matched to the library by name.

| Address | What |
|---|---|
| any page | The part of the shelf it needs for its first screen. Made once, and again after six hours. |
| `/shelf.json` | The whole shelf, about 105 KB compressed. Asked for once per visit. |
| `/extra.json` | Lengths, channel pictures and new uploads. Empty without a YouTube key. |
| `/api/find?q=` | Search in the whole library, for what is not on the shelf. |
| `/api/video/<id>` | The longer text about a video, its moments, and the video itself when it is not on the shelf. |
| `/api/channel/<id>` | A channel that is in the library and not on the channel list. |

## YouTube

- **The player** (`src/components/tube.tsx`) is YouTube's own, from `www.youtube-nocookie.com`. The app talks to it with `postMessage` and keeps its time in `src/lib/player-bus.ts`, which the notes read. It is one element for the whole visit. The styles lay it over its place on the watch page, or make it small at the side. Another video is put into the same player with `loadVideoById`.
- **The data service** (`src/lib/youtube.ts`, `src/lib/extra.ts`) is asked only when the server has `YOUTUBE_API_KEY`. Each answer is kept once for the whole site: channels and lengths for a week, uploads for six hours. An answer with many failures is thrown away, not kept. A key may spend 10,000 units a day. The first round costs about 650, and the uploads about 350 every six hours.
- **Shorts** are left out by length: three minutes or less.

## What is stored in the browser

One `localStorage` key, `matcha.v1`. `src/lib/my.ts` describes it and holds the functions that change it, all without side effects. `src/components/use-my.ts` ties it to the page and to other tabs. `read` checks every field, so an old or damaged copy loses only what cannot be used.

A video counts as started after 10 seconds and as seen after 93 percent.

## Not on the site now

The first version had more views: Modes, Networks, Feed, Topics, a view builder, comments, and a Chinese reading view. They left when the new design came in and return one by one as they are drawn in it. Their last code is at commit `a99c708`. Three parts are still here because the content check uses them: `src/lib/matcha/`, `data/matcha/networks` with `shows`, and `content.example/`.
