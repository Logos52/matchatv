---
name: Matcha TV
source: HTube shell (YouTube Modern layout), neutral colours in the manner of Apple apps
colors:
  primary: "#2997FF"
  primary-light: "#0066CC"
  on-primary: "#000000"
  on-primary-light: "#FFFFFF"
  background: "#000000"
  background-light: "#FFFFFF"
  surface: "#1D1D1F"
  surface-light: "#F5F5F7"
  surface-hover: "#2C2C2E"
  surface-hover-light: "#E8E8ED"
  text: "#F5F5F7"
  text-light: "#1D1D1F"
  text-muted: "#A1A1A6"
  text-muted-light: "#6E6E73"
  line: "#424245"
  line-light: "#D2D2D7"
  chip: "#1D1D1F"
  chip-light: "#F5F5F7"
  chip-on: "#2997FF"
  chip-on-light: "#0071E3"
  chip-on-text: "#000000"
  chip-on-text-light: "#FFFFFF"
  focus: "#2997FF"
  focus-light: "#0071E3"
typography:
  fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Text, Helvetica Neue, PingFang TC, Noto Sans TC, Microsoft JhengHei, Arial, sans-serif"
  baseSize: "14px"
  cardTitleSize: "15px"
  rowTitleSize: "16px"
  relatedTitleSize: "14px"
  sectionTitleSize: "18px"
  pageTitleSize: "20px"
  titleWeight: "500"
  titleLines: 2
  wordmarkSize: "19px"
avatars:
  xs: "24px"
  sm: "32px"
  md: "40px"
  row: "56px"
  lg: "80px"
  xl: "80px, 128px from 801px"
  comment: "32px, 40px from 640px"
rounded:
  card: "12px"
  button: "18px"
  search: "40px"
  iconButton: "9999px"
  logo: "8px"
layout:
  topbarHeight: "56px"
  sidebarWidth: "240px"
  relatedRail: "402px"
  gridColumns: "1, 2 from 720px, 3 from 1180px"
  icon: "24px"
  pagePaddingX: "16px"
  mobileMax: "800px"
---

# Matcha TV design system

YouTube's density and chrome in neutral greys with one blue accent, in the manner of Apple's own apps. Light is the default. Dark is a setting and uses the same geometry. The font is the device's own interface font (San Francisco on Apple devices, PingFang for Chinese), so no font files load. The values above with a `-light` ending are the light theme, the others the dark theme. Every screen reads them through the CSS variables in `src/app/globals.css`. Do not invent a second palette in a component.

## Logo

The mark is a rounded square with an 8/32 corner radius in the text colour, holding a play triangle in the background colour, so it follows the theme. It is drawn on a 32 unit grid; `src/components/logo.tsx` and `src/app/icon.svg` share that geometry and change together. The wordmark is the 24px mark, a 6px gap, then "Matcha TV" semibold at 19px with -0.015em tracking. In the top bar under 400px only the mark shows. The accessible name is "Matcha TV, home". favicon.ico (16/32/48), the 180px apple-icon and the icons in `public/icons` are the same mark in #1D1D1F and white; the apple-icon and the maskable icon have square corners because the system masks them. The product is not affiliated with YouTube, Google, Hacker News, Y Combinator or Netflix. Scrollbars are thin and use the hover surface color; horizontal rows (chips, shelves) hide theirs.

## Chrome

- Top bar is 56px, fixed, no bottom border. Leading edge: menu, wordmark, then from 801px the tier links (Home and one link per tier). Trailing edge: one pill search field with a `/` hint, 40px tall and 260px wide, then the theme icon button. Keyboard shortcuts live in Settings and open with `?`.
- Sidebar is 240px with three groups split by thin lines: Home, "You" (History, Watch later, Liked videos), and Settings. Items are 40px with a 10px radius. The "You" heading is plain text, not a link. Exactly one item is current: Home on any view of the home and on a network's or a show's page; the bottom bar "You" item on any library page.
- The sidebar never docks. On every page and at every width the menu opens it as a drawer over a scrim, and content has a 24px side padding from 801px up.
- The drawer is modal: it slides in from the left over a 50% black scrim and leaves along the same path, focus moves into it and returns to the menu button, the page behind is inert and does not scroll, and Escape, the scrim or any navigation closes it.
- Under 801px a bottom bar holds Home, Search, and You as icon over label, and the tier links move to a row at the top of the home. The bottom bar pads for the home indicator (`safe-area-inset-bottom`). No horizontal page overflow at any width.
- Stacking uses the named scale in `globals.css` (`--z-raised`, `--z-sticky`, `--z-rail`, `--z-header`, `--z-scrim`, `--z-drawer`, `--z-skip`), never raw numbers. Dialogs are native `<dialog>` in the top layer.
- The chip row under the top bar is sticky. The related column on a watch page is 402px and drops below the player under 1280px.

## Words

- A network is one topic, like Travel or History, and carries shows. It is what a TV channel was.
- A show is usually one creator, or a series with episodes in order. Every video on a network sits under a show.
- A creator is what YouTube calls a channel. The word "channel" is not used in the interface, because it would mean two things.
- Tiers group the networks.

## Home

- The home is one page with a switcher. `/` opens the start view (Modes). The views are `/v/modes`, `/v/networks`, `/v/feed`, `/v/trending`, `/v/topics`, `/v/playlists`, `/v/subscriptions` and `/v/custom`.
- A sticky bar under the top bar holds the view chips, and on phones the tier links above them.
- Modes, Networks and Custom are built from the networks. `?tier=<id>` narrows them to one tier and is kept when moving between them.
- Feed, Trending, Topics, Playlists and Subscriptions show the public library. They were pages of their own in HTube (Browse, Trending, Categories, Playlists, Subscriptions) and their old addresses redirect. A tier does not narrow them: a tier link there opens the start view narrowed to that tier.
- Modes sorts by tier: the first tier leads with one large video, what is next and some of its shows; the middle tiers sit side by side with their networks named under them; the last tier is a strip of network pills. A video shows once on the page.
- Networks is a programme guide: every network is a row of its shows, with the networks listed by tier on the left from 1000px.
- Feed is the ranked, endless feed. Picking a filter chip turns it into a plain listing with that filter; "All" goes back.
- Custom ("Build a view") lets the viewer pick what to group by (tier, network, show, type, language) and how to lay it out. The choices are links, so the URL is the state.
- Networks, shows, tiers and the videos in them come from files. `docs/content.md` describes them.

## Networks and shows

- A network's page is `/n/<network>`: its lineup of shows as tiles, then every video on it, 48 at a time. In that list the shows take turns, so no one show fills the front.
- A show's page is `/n/<network>/<show>`: a letter avatar, the title, how much is in it and the network it is on. A creator's videos are a grid, 48 at a time. A series is laid out season by season. When the library knows the creator, the page has Subscribe and a link to everything by them.
- A show tile is a 16:9 picture from the show's first video, the title on up to two lines, then the count: videos for a creator, episodes and seasons for a series.
- A creator's own page is `/creator/<slug>` (HTube's channel page; `/channel/<slug>` redirects). It lists everything the library has by them, whatever the topic.

## Playing on

- A video opened from a show carries the network and the show on its link (`?on=<network>/<show>`). The watch page then shows the show beside the player, with the viewer's place in it.
- What plays next after such a video is the viewer's choice in Settings: the next video of the show (the default) or a related video. Playlists, the mix and the queue come first, as before. At the end of a show the related list takes over.
- A video that only a show file lists has no related videos, so it always plays on in its show.

## The Chinese view

The watch page for a Mandarin video that has a transcript, on a network marked for it. It is for listening and saying lines back, so the line being spoken is the centre of the page.

- Under the player: the line being spoken, large, in Traditional. Each word that has something to say is a button.
- English under the line is the viewer's choice. On, it shows under every line. Off, one Translate button under the line being spoken shows that line's English, and the next line covers it again.
- Beside the player: the whole transcript, as tall as the player block and scrolling inside itself. It follows the video and never moves the page. It stops following for a few seconds after the viewer scrolls it. A tap on a line plays from it.
- A word opens a card by the word: the word, pinyin and zhuyin (the viewer picks which leads), its meaning, its level, and a link to its full entry in the Tsumugu dictionary when it has one. On a phone the card is a sheet at the bottom. The video waits while a card is open, unless the viewer turns that off.
- The controls, in the order they are used: Back, Again, Next (a line each), Loop, Pause each line, the speeds 0.5, 0.75 and 1, and English. Keys: a, s, d, r, t.
- The viewer's level sits above the transcript with the share of the video's words at or below it. 80 to 95 percent is "In your range", under that "Above your range", over it "Easy for you". Words above the level get a dotted underline in the accent colour: a shape, so it does not rest on colour alone.
- The line on show has the `surface-hover` background and its time in the accent colour. A row under the pointer has the `surface` background.
- A word and the punctuation after it never part at a line's end.
- On a phone the order is player, line, controls, transcript, then the title: the transcript is what the page is for.
- No waveform. YouTube gives a page the video's time and takes commands. It does not give its sound.

## Video cards

- Thumbnail radius 12px, 16:9, middle-frame image (`hq2.jpg`) unless the viewer turns frames off. The thumbnail zooms slightly on hover and the whole card gets a 16px radius hover surface.
- Title is 15px, weight 500, two lines. The creator is a separate muted link. Cards carry no avatar (no avatar URLs in the catalogue); letter avatars appear only on creator, show, profile, You and comment surfaces, and in rows of creators.
- A clock button on the thumbnail saves to Watch later. A three-dot menu holds Save to Watch later, Add to queue, Not interested, and Open on YouTube. Not interested swaps the card for a "Video hidden" panel with Undo.
- Shelves (topics, playlists, shows) scroll sideways with round arrow buttons that only appear when there is more to see.
- View counts, like counts, durations, and upload dates are never shown.

## Page headers

One `PageHeader` for every page that has a title. The title is 20px bold with slightly tight tracking and balanced wrapping. On desktop, actions sit on the title row, vertically centred on it, at one fixed width (`headerActionClass`). The description is one short line under the title (about 30 to 45 characters) and spans the row. On phones, actions go full width under the description. Counts belong in chips, not in the description.

## Controls

- Chips are 32px tall with an 8px radius; the selected chip takes the accent fill (`chip-on`). Pills are 36px and icon buttons 40px, both fully round. One trailing action width where a page header has an action, so sibling pages do not jump.
- Icon buttons are circular.
- Focus is a 2px `focus` outline, offset 2px (`#0071E3` in light, `#2997FF` in dark; 3px under `prefers-contrast: more`). Every clickable card is a real link or button.
- Touch targets are at least 40px. Chips and pills keep their visual size and grow their hit area with the `hit` utility.
- Counts and ranges use tabular numerals.
- Filters are links. The URL is the state.

## Type scale

One scale, defined as class strings in `src/components/ui.ts`. Do not set sizes ad hoc.

- Page title 20px bold (`PageHeader`). Identity title (creator, show, profile, You) 24px on phones, 36px from 801px.
- Section title 18px bold (`sectionTitleClass`). Sub-section 16px medium.
- Video titles, weight 500, two lines: card 15px, list row 14px on phones and 16px from 801px, related row 14px.
- Body and muted lines 14px. Counts use tabular numerals.
- Buttons: chip 32px tall, 8px radius, single-select; pill 36px; icon button 40px circle. Ghost pill for quiet actions ("View all"), inverted pill for the one primary action in a panel.

## Shared components

Reuse these; do not rebuild them per page.

- `Avatar` (`channel/avatar.tsx`): letter avatar with a deterministic color. Sizes are the enum `xs`, `sm`, `md`, `row`, `lg`, `xl`, `comment`; no other sizes.
- `IdentityHeader`: avatar, title, stats, one-line description and an actions slot. Shared by creator, show, profile and You. Actions sit under the text on desktop and span the width on phones.
- `UnderlineTabs`: link tabs for identity pages (creator Home, Videos, About; profile Videos, Comments).
- `ChipBar`: the one chip row for filters and page tabs (Trending). Sticky by default, solid background. `FilterBar` is single-select: every chip is one choice, "All" clears, picking a chip replaces the previous one (like YouTube). The URL is the state.
- `Section` with optional "View all", and `Shelf` / `CardShelf` for horizontal shelves with one tile width (240px, 280px from 801px).
- `StatusPanel`: the one empty and error state (title, optional body, optional action).
- `useSnackbar`: the one toast, bottom-left above the mobile bar, 5 seconds, optional Undo action.
- `PlaylistSidebar`: cover, title, count, Play all and Shuffle, shared by playlist, Watch later and Liked pages.
- `compactGridClass`: dense auto-fill grid with 14px titles for creator and profile video lists.

## Copy

Short and concrete. "Talks HN keeps recommending", not a paragraph under the logo. No em dashes. No middle dots as separators. No colored left borders on cards or quotes.

## Motion

Hover changes a surface by one step (`surface-hover`), instantly. The step is darker in the light theme and lighter in the dark theme. Pressed controls scale to 0.97 over 100ms (`press` utility). Animate only transform and opacity, with `ease-out-quart` for small things and `ease-out-expo` for the drawer. No blur bands or gradient fades anywhere under the sticky chip row or the top bar; they sit on a solid background. The one exception is the top bar of a watch page. Until the page scrolls it is transparent, and the blurred copy of the thumbnail around the player shows through it. Sidebar and bottom bar items take the hover surface color while a navigation is pending. Under `prefers-reduced-motion` every transition and animation is effectively instant and press scaling is off. Under `prefers-contrast: more` muted text and lines get stronger.

## What not to copy from YouTube

No Shorts shelf, no comment composer, no view-count race. Subscriptions are local follows of creators only. The catalogue is Hacker News recommendations. The chrome is only the shell.

## Verification

Check UI changes headlessly, not by eye alone: drive the running app with a headless browser at 375px and a desktop width, assert no horizontal overflow, read computed font sizes against the type scale, confirm exactly one chip is selected after a click, and check the console is clean. Then run `bun test`, `bun run lint` and `bun run typecheck`.
