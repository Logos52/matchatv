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
| `/api/video/<id>` | The longer text about a video, its chapters, its moments, its study notes, and the video itself when it is not on the shelf. |
| `/api/channel/<id>` | A channel that is in the library and not on the channel list. |
| `/api/sheet/<address>` | The videos of a topic, a series, a search, or a channel's latest uploads. The address is the page's own. |
| `/api/any/<id>` | Title and channel of any video on YouTube, for someone who pasted its link. Not for creators who are kept out. |

## YouTube

- **The player** (`src/components/tube.tsx`) is YouTube's own, from `www.youtube-nocookie.com`. The app talks to it with `postMessage` and keeps its time in `src/lib/player-bus.ts`, which the notes read. It is one element for the whole visit. The styles lay it over its place on the watch page, or make it small at the side. Another video is put into the same player with `loadVideoById`.
- **The controls** (`src/components/controls.tsx`, `src/components/player-menu.tsx`) are the page's own, for anyone with a mouse. They lie in the picture, on a layer over YouTube's frame, and YouTube's are switched off (`controls=0`). Buttons and keys do the same through `act` in `src/components/app.tsx`, and the keys are YouTube's (`watchAction` in `src/lib/player-message.ts`). A finger gets YouTube's own controls, and so does anyone whose player does not answer the page within eight seconds.
- **Nothing else lies on the picture.** YouTube asks other sites to leave its player uncovered. The controls are the one exception, by the owner's decision, and an ad or a message is never covered: the layer is away while YouTube tells of an ad or an error, and when a video that should run stands still for a few seconds.
- **YouTube's own words.** When a video starts or goes on, YouTube writes its title and a few buttons into the picture for four seconds. `tube.tsx` keeps them out of sight. For as long as they are there the frame is wider than the picture, so they lie beside it. And the frame is laid out 2,670 pixels high and shown smaller (`zoom`), which makes the sign in the middle tiny and leaves the picture and the captions as they are. Higher than that, YouTube would send 4K. Safari paints a frame like that wrong, so there it only gets wider, and the sign in the middle can be seen for those seconds. YouTube's notice of paid promotion would be out of sight too, so the page shows its own.
- **What only YouTube's own controls can do** is the quality and another audio track. Settings can put them into the picture. YouTube remembers the quality for the players after that.
- **YouTube does not say** whether captions are on. It puts them on with every video, and once more when the video begins to run. The page puts them back as they were left, and does the same with the sound.
- **The data service** (`src/lib/youtube.ts`, `src/lib/extra.ts`) is asked only when the server has `YOUTUBE_API_KEY`. Each answer is kept once for the whole site: channels and lengths for a week, the last 15 uploads of each channel for six hours. New, and the page of a channel nobody has picked from, are made of those. An answer with many failures is thrown away, not kept. A key may spend 10,000 units a day. The first round costs about 800, and the uploads about 400 every six hours. A video's chapters, and whether someone paid to be in it, cost one unit when someone opens it, and are kept for a week. The chapters are read from its description by YouTube's own rules (`src/lib/chapters.ts`). What is kept has a fixed name, so every new version of the site, and every part of it, uses the same answers. Channels are asked for in twelve groups: one that joins the list costs its own group and no more.
- **Shorts** are left out by length: three minutes or less. Where a channel's last 15 videos are nearly all Shorts, the 35 before them are looked at too.

## What is stored in the browser

One `localStorage` key, `matcha.v1`. `src/lib/my.ts` describes it and holds the functions that change it, all without side effects. `src/components/use-my.ts` ties it to the page and to other tabs. `read` checks every field, so an old or damaged copy loses only what cannot be used.

A video counts as started after 10 seconds and as seen after 93 percent.

Lists, own videos in a section, started series and what is hidden are in there too, and how the player was left: theater mode, the volume, the captions with their language and size. The speed lasts until the page is closed, as on YouTube. A pasted video is known to that browser alone: for anyone else its address says it isn't on Matcha TV.

## Not on the site now

The first version had more views: Modes, Networks, Feed, Topics, a view builder, comments, and a Chinese reading view. They left when the new design came in and return one by one as they are drawn in it. Their last code is at commit `a99c708`. Three parts are still here because the content check uses them: `src/lib/matcha/`, `data/matcha/networks` with `shows`, and `content.example/`.
