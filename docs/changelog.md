# Changelog

## The player as on YouTube, January 2, 2027

- **The controls are in the picture, the same as on YouTube**: play, previous and next, the sound, the time, the chapter, captions, settings, theater mode and full screen, in YouTube's places, sizes and colors. They leave when the mouse rests.
- **The red line in chapters.** Point at it to see the time and the chapter, press or drag to go there. The chapter's name opens the list.
- **Theater mode**: the player over the whole width of the window. It stays on until it is switched off.
- **Settings behind the gear**: captions, their language and size, captions translated into 150 languages, a sleep timer, the speed, and the quality, which only YouTube's own controls can change.
- **Press the picture** to play or pause, twice for full screen. Hold it for twice the speed. The right button has loop, the miniplayer and links.
- **The keys are YouTube's.** Press ? for the list. Most of them work with the small player too, which has previous, play and next.
- The volume, the captions and theater mode are as they were left, also on the next visit.
- A video that someone paid to be in says so at the start, as on YouTube.
- New versions of the site no longer ask YouTube for everything again.

## Explore, Series and your own videos, December 29, 2026

- **Explore**, a view of its own: the whole library in 16 topics, with narrower ones inside. Choose the kind of video, who it is for, its length, and the order. The page of all topics shows others every day.
- **Series**, a view of its own: 27 ready-made lists to watch in order. One you started is on Home and under Keep going.
- **Your own videos.** Paste a YouTube link into search and it opens here, with notes and everything else. It stays in your browser.
- **Your own lists**, and videos you put on top of a section yourself. The three dots next to any video lead there, also under the player.
- **Home** has everything half watched, a series, and one video each from six sections that are not pinned. New uploads come from your own channels first.
- **All results** of a search have a page. Whole words come first, so rust no longer begins with trust.
- **What someone said** about a video on Hacker News stands under it, with a link.
- **Study notes** under the six talks at the top of Grok Bot Galaxy, folded, with diagrams and moments to go back to.
- **A channel's page** shows its latest uploads. Channels nobody has picked a video from are no longer empty.
- A pinned part of a video stops at its end. Press play to go on.
- Hide a video or a channel. Settings has the list, to bring them back.
- Light, dark or like the device, in Settings. The chosen tab can be seen in the dark.
- Going back to a list brings back what was chosen on it.

## Three parts for Flow Loop Lab, December 29, 2026

- Flow Loop Lab is divided into the three parts of the DevEx triangle: Flow state, Cognitive load and Feedback loops. One talk that covers all three opens the page. Each part has its own videos, channels, address and place in the sidebar, and search finds it. Any section can be divided this way in `channel-list/channels.md`.
- It shows only what was picked for it: 16 videos. Fifteen of its channels left, most of them about AI in general. Twelve were in other sections already. Two Minute Papers, AI Explained and Google DeepMind are in Dr Eggbot AI Bots now. DX, Matt Palmer, The Pragmatic Engineer, Cal Newport, Benjamin Keep, Andrew Huberman and Veritasium joined.
- Ten more sections open on videos picked by hand: Study Habits, Dr Eggbot AI Bots, Tofu Design, Mochi UX, Fixxit Engineering First Principles, Matcha Productivity, Natto Social Media, Taiwan Perspectives, Vietnam Travel & Life, and Philippines (Metro Manila). No section is empty any more.
- Music is a new section at the end, with game soundtracks.
- Summaries and moments worth jumping to for the six talks at the top of Grok Bot Galaxy.
- A channel's page opens on what was pinned from it, or on its best video that was not seen.
- The address of a video can carry its start, as in `/watch/7_kbBlaCQ9k?t=3234`.
- Home shows a pinned part as that part, and plays it from there.
- A channel that is here only for a pinned talk shows all its videos from the library.

## Front pages, December 28, 2026

- Every section opens on a front page. Videos pinned in `channel-list/channels.md` come first, also ones that start partway through. Where nothing is pinned, the site takes the best unseen one from each channel in turn.
- The order of sections in the channel list is the order on the site, and its first five are the pinned ones. Grok Bot Galaxy leads, Flow Loop Lab (formerly Intake Learning) is second, and Botnoulli Math is last.
- Channels in a section take turns, so a large one no longer fills the top. TED, TEDx and Y Combinator come after a section's own channels.
- Room for summaries and moments worth jumping to under a video. The first ones are being written.
- A new logo.
- The channel list: Andrej Karpathy and 3Blue1Brown left, Peter H. Diamandis joined Recap Interviews, and DamiLee is in Mochi UX and Butters Visuals too.

## The new design, December 27, 2026

Matcha TV is built again from the front, on a design that was approved screen by screen. `design.md` describes it.

- Home, 32 sections with 291 channels, channel pages, and a watch page. Each section can be a list or pictures.
- One page draws every address, so a video keeps playing, small, while you look around.
- Notes beside the video. Each line keeps its moment, and the lot copies as Markdown.
- Continue from where a video stopped, Up next, Watch later, Saved, Watched, pinned sections, and a backup file for all of it.
- Search over sections, channels, the whole library and your notes.
- With a YouTube key: new uploads without Shorts, video lengths, channel pictures, and a filter by length.
- A line under each video says why it is worth watching. The 32 at the top of the first sections are written by hand. The rest are the library's own notes, without the preamble.
- Security headers, a sitemap, and link previews.
- Not in the new design yet, so not on the site: Modes, Networks, Feed, Trending, Topics, Playlists, the view builder, comments, dark mode, and the Chinese view. Their code is at commit `a99c708`.
- What an earlier version kept in the browser (`oht.library.v1`) is not read by this one.

## Before the new design

Mainstream media stays out
- `data/matcha/keep-out.json` lists creators that never show anywhere in the app: not in a lineup, Specials, a playlist, search, a creator page or a watch page. The library files are not edited. The check reports a slug that names no creator.
- 85 creators are on it, all as mainstream media: Last Week Tonight, CNN, Vox, Bloomberg and other news outlets, their other channels, late-night TV comedy, and magazine and tech news sites. 282 of the library's videos go. On the starter networks, Music's Specials loses five videos by four of them.
- The Grok Bot network loses the How To Grok Bot show and one video in its one-offs.

New look
- Neutral greys with one green accent, in light and dark. No theme.
- Every network has an icon (a Lucide icon) and a colour from ten, set by `icon` and `color` in its file. Without them a network shows `tv` and a colour picked from its id.
- Show cards are filled with the network's colour, with its icon and the show's name on them, in place of a thumbnail.
- Network headings show the icon, the name in bold and "On now" with the show that plays first. The Networks view ends each network's shelf with the video up next.
- The home lead marks its video "On now" with its network, "Next up" is "Up next", and its shows are three show cards. Video rows on the home carry their network's icon and name.
- The logo is a green circle and "Matcha TV" in bold. Chips and pills are 32px with 13px text. Names are bold.
- The Chinese view: the line being read is 38px on desktop, the current transcript line is on a green wash, and the open word has a green ring.

Matcha TV, first build
- Renamed to Matcha TV with a neutral play mark, a light default theme, neutral greys with one blue accent, and the device's system font.
- Networks and shows. A network is one topic and carries shows, the way a TV channel did. A show is usually one creator, or a series with episodes in order. Five tiers and seven starter networks in `data/matcha`: Mandarin language and studies, Japanese anime officially on YouTube, Grok Bot, Explainers, Minimalism, Podcasts and Music. Music takes its shows from the HackerTube library, one show per creator with three or more videos on the network, and one show named Specials for the rest. Grok Bot and Explainers list shows in files. The other four start with an empty pick list. Each network has a page at `/n/<network>` and each show at `/n/<network>/<show>`.
- The home is one page with a view switcher: Modes, Networks (a programme guide of every network's shows), Feed (the ranked feed that was the home), Trending, Topics, Playlists, Subscriptions and a view builder. Tier links in the top bar narrow the views built from networks.
- Content files: networks, shows, transcripts and levels can come from a private folder (`MATCHA_CONTENT` or `./content`). `docs/content.md` is the contract, `content.example/` an example, `bun run check:content` the check, `scripts/convert-content.ts` the converter from the first shape.
- A video that a show file lists and no library knows still plays, with its show beside it, and shows in saved and watched lists.
- A video opened from a show shows that show beside the player and plays on in it. Settings has "What plays next": the next video of the show (default) or a related video.
- What YouTube calls a channel is a creator here, in the interface and in addresses: `/creator/<slug>`, with `/channel/<slug>` redirecting.
- Browse, Trending, Categories, Playlists and Subscriptions are views of the home (Feed, Trending, Topics, Playlists, Subscriptions). Their old addresses redirect. The menu is Home, You and Settings; the phone bar is Home, Search and You. "Longs" is gone: it never filtered by length, because the library has no video lengths.
- The sidebar no longer docks or collapses to a rail. The menu opens it as a drawer on every page.

The Chinese view
- A video that has a transcript, on a network marked `reader`, opens in its own view: the line being spoken under the player in Traditional, the transcript beside or below it following the video, and a tap on a line plays from it.
- English under the line is a toggle. When it is off, a Translate button shows the English of the line being spoken.
- Each word that has a reading, a meaning or a link to its full dictionary entry opens a card: reading, meaning, level, and a link to its full entry in the Tsumugu dictionary when the dictionary gives one. Readings and meanings come from the transcript, or from Tsumugu Core's dictionary files in `dictionary/` of the private folder.
- For saying lines back: step a line back or on, play it again, loop it, pause after every line, and play at 0.5 or 0.75 speed. Keys a, s, d, r and t.
- The viewer sets a level. Words above it are marked, and the page says what share of the video's words are at or below it, against the 80 to 95 percent range.
- Simplified transcripts are shown in Traditional, converted character by character so the words stay the ones spoken.
- Settings has a Chinese view section. The choices are kept in the browser with the rest of the library.
- The player handshake is repeated until the player answers, and its first command waits for the player to say it is ready.

## HTube, before this repository started from it

Rebrand
- Renamed to HTube with a new H play mark; page title template, manifest and accessible names updated.
- Removed the `/data` page and in-app source attribution; unknown routes return a real 404.

Features
- Personalized home feed: seeded ranker over likes, decayed watch history, dislikes and co-recommendations; fresh seed on every load; 30% exploration; channel and category diversity caps. `POST /api/feed` carries the local library.
- Search suggestions (`/api/suggest`) with recent searches.
- Channel subscriptions, `/subscriptions` feed and `/api/subscriptions`.
- Trending page ranked by decayed HN stance weights, with tabs.
- Playlist mode, autoplay with a 5 second Up next countdown, Subscribe on watch.
- Mix, Queue, and watch keyboard shortcuts (player postMessage control); shortcuts list moved to Settings.
- Commenter profiles at `/u/[author]`; channel pages with Home, Videos and About tabs; related topics, similar channels, top channels.
- History with date groups, search, remove, clear with Undo, and pause.
- You hub and an installable manifest with icons.
- Infinite scrolling replaces pagination; Play all and Shuffle on saved lists.

UI polish
- Shared primitives: `ui.ts` class strings and type scale, `Avatar` size enum, `IdentityHeader`, `UnderlineTabs`, `Section`, `CardShelf`, `ChipBar`, `StatusPanel`, one `useSnackbar`, one `PlaylistSidebar`.
- Type scale fixed: card title 15px, list row 16px (14px on phones), related 14px, section 18px, page title 20px.
- Filter chips are single-select. Gradient fades under the sticky chip row removed.
- Compact grid for profile and channel video lists.

Fixes
- Drawer focus trap, header search keeps the query, mobile bar updated.
- Client-side links on cards, full-width search cards on phones, stable hidden-card height, shelf arrows, categories layout.
- First-row thumbnails prioritized; catalogue sync deferred to idle time.
- Catalogue sync, browse offsets and library API caps fixed.

Docs
- README, PRD, architecture, API, design and AGENTS.md rewritten to match the code. Storage keys corrected to `oht.library.v1`.
- Privacy copy matches the feed route. Preferences stay in browser storage, and the server ranks from a POST. Removed the claims that watch history never leaves the device and that the home feed is ranked on-device.

## Earlier

- Catalogue split into `index.json` and 16 shards; sync routes under `/api/sync`.
- Browser-only library, lexical search, derived `hq2.jpg` thumbnails and youtube-nocookie embeds. No YouTube counts or dates are shown.
