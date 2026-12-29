# The look

Matcha TV should feel like a good Mac app, like Notes, with YouTube in it. The pictures get the attention. The interface stays quiet around them.

Everything here is in one file, `src/app/matcha.css`, in this order: colors, frame, rail, sections, sheet, list, pictures, channels, home, watching, player, notes, settings, menus, narrow windows, phone.

## The frame

A light grey window with one white sheet in the middle.

- **Top bar**, 56 pixels: the name, search in the center, and what belongs to the right side.
- **Rail**, 72 pixels: the views, each an icon with its name, and Settings at the bottom.
- **Sections**, 228 pixels: Home and your lists, then Pinned, Learn, Lifestyle and Entertainment. The open section shows its five biggest channels, or its parts when it is divided.
- **The sheet**: the page itself, 18 pixel corners.
- **Right side**, 312 pixels: Up next and Keep going. While you watch it is 372 pixels, with Up next and Notes as two tabs.

There are four kinds of page: a **list**, the same in **pictures**, a **channel**, and **watching**. A new page is made from the parts of these four.

## Color

Greys, one green, and small colored icons. No gradients, no colored panels.

| Name | Value | For |
|---|---|---|
| `--win` | `#f5f5f7` | the window |
| `--sheet` | `#ffffff` | the sheet |
| `--ink` | `#1d1d1f` | titles |
| `--body` | `#58585d` | the line under a title |
| `--grey` | `#67676c` | names, numbers, lengths |
| `--icon` | `#8e8e93` | icons at rest |

The green comes in five shades. People choose one in Settings, and the second is the default. Each shade has four values: `--m` the color, `--mi` words on top of it, `--md` words in it, `--mt` a pale one.

| Shade | `--m` | `--md` |
|---|---|---|
| 1 | `#b7c49a` | `#636f47` |
| 2 | `#a5b886` | `#5e6f3f` |
| 3 | `#94ab75` | `#596d3d` |
| 4 | `#92af85` | `#546e47` |
| 5 | `#869a73` | `#586a45` |

Green marks what you can press to start (Play, Continue), where you are in the rail, and progress. One green button to a page.

Section icons are grey until a section is open or pointed at. Then they take the section's own color, softened. Ten colors are defined in the stylesheet: blue, orange, violet, teal, sky, indigo, red, pink, amber, fuchsia.

Words keep a contrast of at least 4.5 to 1 in all five shades.

## Type

The device's own font: San Francisco on Apple devices.

| Size | Weight | For |
|---|---|---|
| 25 | 650 | the page's title |
| 21 | 640 | the video on Home |
| 17 | 640 | a heading on Home |
| 15.5 | 620 | a heading in a page or beside it |
| 15 | 570 | a video's title |
| 14 | 400 | the line under it, and everything else |
| 13 | 400 | the channel's name, the length |

Sentence case everywhere. Numbers line up (`tabular-nums`).

## Parts

- **A row**: a picture 164 pixels wide, the title, one line on why, then the channel and the length in grey. The whole row plays the video. The channel's name goes to the channel. The three dots appear when you point at it.
- **A picture**: 16 to 9, 9 pixel corners, a thin line and a soft shadow so a white thumbnail still has an edge. No badges, no length on top of it.
- **A divided section**: the video that covers all of it on top, large. Below it each part with its icon in the section's color, its name, a line on what it is about, and its videos as a list or pictures. The name leads to the part's own page, which is built like a section's. The Channels tab is divided the same way.
- **A section's front page**: one large picture with its title, line and the green button, and up to five small rows beside it. For a pinned part of a video the title is the part's name, and the button says where it starts. It gives way to the plain list when someone filters or sorts.
- **In pictures**: as many columns of at least 216 pixels as fit.
- **Buttons**: 32 pixels high, round ends. Grey, or green for the one that starts something.
- **Two choices** sit in one grey pill with a white thumb that slides.
- **Menus and search** look like the Mac's own: white, slightly see-through, 13 and 20 pixel corners.
- **Icons** are MingCute, filled for places and things, outlined for actions. They are in `src/lib/icons.ts`.
- **The logo** is supplied artwork, the avatar of the bot that looks after the content, in hojicha brown `#936439`: `public/logo.svg`, with the same drawing in `src/app` and `public/icons`. It is the only brown on the site.

## Watching

The player is as large as the sheet allows with room left for the title and the buttons. Under it: the title, the channel, Save, Share, Next, then why it is worth watching and what it is about.

- Going back keeps the video playing, small, at the top of the right side. In a narrower window it sits at the bottom right. On a phone the video stops, because there is no room for both.
- Nothing ever lies on top of the player. When you search, it moves aside.
- Moments are lines with a time in front, under what the video is about. Pressing one jumps there.
- Notes are a white sheet of their own next to it. The time stands in front of each line. The last line is always empty and shows where the video is now.

## Sizes of window

| Width | What changes |
|---|---|
| over 1240 | all of the above |
| to 1240 | Up next opens over the page |
| to 980 | the sections become a page of their own, and what is beside the video goes below it |
| to 640 | a phone: tabs at the bottom, the player at the top edge |

## Movement

Things move only when someone does something. The picture that was pressed grows into the player, and the player slides when it changes size: 420 milliseconds. Menus and the pill's thumb are faster. With reduced motion set, nothing moves.

## Words

Short and plain. Say what a thing is or does. A button keeps one name everywhere. An empty page says how to fill it. No em dashes, no middle dots between things, no all caps, no exclamation marks.
