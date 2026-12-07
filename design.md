---
name: Matcha TV
source: HTube shell (YouTube Modern layout), neutral greys and one green accent
colors:
  primary: "#53C556"
  primary-light: "#006C10"
  on-primary: "#000000"
  on-primary-light: "#FFFFFF"
  background: "#191919"
  background-light: "#FFFFFF"
  surface: "#252525"
  surface-light: "#F3F3F3"
  surface-hover: "#303030"
  surface-hover-light: "#E9E9E9"
  text: "#EFEFEF"
  text-light: "#1A1A1A"
  text-muted: "#9C9C9C"
  text-muted-light: "#666666"
  line: "#303030"
  line-light: "#E7E7E7"
  chip: "#252525"
  chip-light: "#F3F3F3"
  chip-on: "#10A122"
  chip-on-light: "#10A122"
  chip-on-text: "#FFFFFF"
  chip-on-text-light: "#FFFFFF"
  focus: "#10A122"
  focus-light: "#10A122"
  brand: "#10A122"
  brand-light: "#10A122"
  wash: "#18291A"
  wash-light: "#DEF2E0"
  raised: "#1F1F1F"
  raised-light: "#FFFFFF"
typography:
  fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Text, Helvetica Neue, PingFang TC, Noto Sans TC, Microsoft JhengHei, Arial, sans-serif"
  baseSize: "14px"
  cardTitleSize: "15px"
  rowTitleSize: "16px"
  relatedTitleSize: "14px"
  sectionTitleSize: "18px"
  pageTitleSize: "20px"
  titleWeight: "500"
  nameWeight: "700"
  titleLines: 2
  wordmarkSize: "21px"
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
  logo: "circle"
  showCard: "8px"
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

A simple, standard design: YouTube's density and chrome in neutral greys with one green accent. There is no theme: "Matcha TV" is only a name. Light is the default. Dark is a setting and uses the same geometry. The font is the device's own interface font (San Francisco on Apple devices, PingFang for Chinese), so no font files load. The values above with a `-light` ending are the light theme, the others the dark theme. Every screen reads them through the CSS variables in `src/app/globals.css`. Do not invent a second palette in a component. `primary` is green text and links. `brand` is the logo circle, the "On now" dot and the main button. `wash` is the current transcript line and the "In your range" chip. `raised` is the word card and the transcript panel. The network colours below are the only other colours.

## Logo

The mark is a 13px circle in `brand`. It holds the place of an icon that is still to come. The wordmark is the circle, an 8px gap, then "Matcha TV" bold at 21px. In the top bar under 400px only the circle shows. The accessible name is "Matcha TV, home". Until the icon comes, favicon.ico, `src/app/icon.svg`, the 180px apple-icon, the icons in `public/icons` and the share image keep the earlier play-square mark. The product is not affiliated with YouTube, Google, Hacker News, Y Combinator or Netflix. Scrollbars are thin and use the hover surface color; horizontal rows (chips, shelves) hide theirs.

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
- Modes sorts by tier: the first tier leads with one large video marked "On now" with its network's icon and name, then "Up next" and three of its shows as show cards; the middle tiers sit side by side with their networks named under them; the last tier is a strip of network pills. A video row carries its network's icon and name on a line above the title. A video shows once on the page.
- Networks is a programme guide: every network is a row of its show cards and then one video tile, its thumbnail captioned "Up next on" and the network's name. The networks are listed by tier, each with its icon, on the left from 1000px.
- Feed is the ranked, endless feed. Picking a filter chip turns it into a plain listing with that filter; "All" goes back.
- Custom ("Build a view") lets the viewer pick what to group by (tier, network, show, type, language) and how to lay it out. The choices are links, so the URL is the state.
- Networks, shows, tiers and the videos in them come from files. `docs/content.md` describes them.

## Networks and shows

- A network's page is `/n/<network>`: the icon at 30px and the name in bold at 36px, "On now" on the right, the about line and the facts, then its lineup of show cards, then every video on it, 48 at a time. In that list the shows take turns, so no one show fills the front.
- A show's page is `/n/<network>/<show>`: a letter avatar, the title, how much is in it and the network it is on. A creator's videos are a grid, 48 at a time. A series is laid out season by season. When the library knows the creator, the page has Subscribe and a link to everything by them.
- A network heading (Networks view, a home narrowed to one tier) is the icon at 22px and the name in bold at 24px, with "On now" on the right: a 7px `brand` dot, then "On now: " and the show that plays first, in `primary`. "On now" is a label for what plays first. It is not a schedule.
- A show card is 16:9 with an 8px radius and 10px padding, filled with the network's card colour. The network's icon sits top left at 16px and the show's name bottom left in bold at 19px on up to two lines, both in the card's text colour. Under the card is only the count: videos for a creator, episodes and seasons for a series. A show card has no thumbnail.

## Network icons and colours

Each network has an icon and a colour, set in its file (`icon`, `color`; see `docs/content.md`). The icon is a Lucide icon, drawn alone in the network's colour with nothing behind it. A network without an icon shows `tv`. A network without a colour gets one picked from its id, so it stays the same.

| Name | Light: icon and card | Dark: card | Dark: icon | Text on a card |
|---|---|---|---|---|
| blue | #406EB9 | #507FCB | #6798E6 | white |
| orange | #C56D3D | #C56D3D | #DA8050 | white |
| violet | #6F55B8 | #876ED3 | #9E87EF | white |
| teal | #44988C | #44988C | #51A598 | white |
| sky | #3D8AB7 | #3D8AB7 | #529FCD | white |
| indigo | #5359B3 | #6E77D3 | #858FEE | white |
| red | #B84B47 | #CB5C56 | #E7756E | white |
| pink | #B84F7E | #C55B89 | #E173A2 | white |
| amber | #C78E46 | #C78E46 | #C78E46 | #111111 |
| fuchsia | #AB51B9 | #B55AC3 | #CF73DE | white |

Icons are thin lines, so on the dark page they are brighter: every dark icon stands out from the page by about 6 to 1. Cards stay close to the light ones so white names stay readable; the six deeper colours are lifted a little in dark so no card sinks into the page. Do not darken, mute or re-tint these. The CSS is the `[data-net]` block in `globals.css`.
- A creator's own page is `/creator/<slug>` (HTube's channel page; `/channel/<slug>` redirects). It lists everything the library has by them, whatever the topic.

## Playing on

- A video opened from a show carries the network and the show on its link (`?on=<network>/<show>`). The watch page then shows the show beside the player, with the viewer's place in it.
- What plays next after such a video is the viewer's choice in Settings: the next video of the show (the default) or a related video. Playlists, the mix and the queue come first, as before. At the end of a show the related list takes over.
- A video that only a show file lists has no related videos, so it always plays on in its show.

## The Chinese view

The watch page for a Mandarin video that has a transcript, on a network marked for it. It is for listening and saying lines back, so the line being spoken is the centre of the page.

- Under the player: the line being spoken, in Traditional, at 38px on a 58px line from 801px (26px on phones). Each word that has something to say is a button.
- English under the line is the viewer's choice. On, it shows under every line. Off, one Translate button under the line being spoken shows that line's English, and the next line covers it again.
- Beside the player: the whole transcript, as tall as the player block and scrolling inside itself. It follows the video and never moves the page. It stops following for a few seconds after the viewer scrolls it. A tap on a line plays from it.
- A word opens a card by the word: the word, pinyin and zhuyin (the viewer picks which leads), its meaning, its level, and a link to its full entry in the Tsumugu dictionary when it has one. On a phone the card is a sheet at the bottom. The video waits while a card is open, unless the viewer turns that off.
- The controls, in the order they are used: Back, Again, Next (a line each), Loop, Pause each line, the speeds 0.5, 0.75 and 1, and English. Keys: a, s, d, r, t.
- The viewer's level sits above the transcript with the share of the video's words at or below it. 80 to 95 percent is "In your range", under that "Above your range", over it "Easy for you". Words above the level get a dotted 2px underline in `brand`: a shape, so it does not rest on colour alone. The word whose card is open sits on `raised` with a 2px `brand` ring. "In your range" sits on `wash` in `primary`.
- The line on show has the `wash` background and its time in `primary`. A row under the pointer has the `surface` background. The transcript panel and the word card are `raised`.
- The chosen speed and the switches that are on (Loop, Pause each line, English) take `chip-on`.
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

One `PageHeader` for every page that has a title, except a network's page, which has the network heading described above. The title is 20px bold with slightly tight tracking and balanced wrapping. On desktop, actions sit on the title row, vertically centred on it, at one fixed width (`headerActionClass`). The description is one short line under the title (about 30 to 45 characters) and spans the row. On phones, actions go full width under the description. Counts belong in chips, not in the description.

## Controls

- Chips and pills are 32px tall with 13px text, fully round, on `chip`; the chosen one takes `chip-on`. The main button in a panel is a pill in `brand`. Icon buttons are 40px. One trailing action width where a page header has an action, so sibling pages do not jump.
- Icon buttons are circular.
- Focus is a 2px `focus` outline, offset 2px (`#10A122`; 3px under `prefers-contrast: more`). Every clickable card is a real link or button.
- Touch targets are at least 40px. Chips and pills keep their visual size and grow their hit area with the `hit` utility.
- Counts and ranges use tabular numerals.
- Filters are links. The URL is the state.

## Type scale

One scale, defined as class strings in `src/components/ui.ts`. Do not set sizes ad hoc.

- Names are bold (700): "Matcha TV", tier headings, network names, show names on cards, and section headings such as "Shows", "All videos" and "Transcript". Video titles stay at 500.
- Page title 20px bold (`PageHeader`). Identity title (creator, show, profile, You) 24px on phones, 36px from 801px.
- Section title 18px bold (`sectionTitleClass`). Sub-section 16px medium.
- Video titles, weight 500, two lines: card 15px, list row 14px on phones and 16px from 801px, related row 14px.
- Body and muted lines 14px. Counts use tabular numerals.
- Buttons: chip and pill 32px tall, 13px text, fully round; icon button 40px circle. Ghost pill for quiet actions ("View all"), the `brand` pill for the one main action in a panel.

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
