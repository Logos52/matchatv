# What is on Matcha TV

The site shows sections. A section has a front page, channels, and the videos of those channels. All of it is files in this repository. Change a file, run `bun test`, push, and the site follows.

## Sections, pinned videos and channels: `channel-list/channels.md`

One heading per section, its subject, the videos pinned to its front page, and its channels:

```markdown
## Flow Loop Lab

**Subject:** What the section is about

**Primary picks (2)**

1. [Its title on YouTube](https://www.youtube.com/watch?v=ID) — Channel name — One sentence on why it is worth watching.
2. [Its title on YouTube — "Name of the part" (53:54–58:38)](https://www.youtube.com/watch?v=ID&t=3234s) — Channel name — One sentence.

**Channels (1)**

- [DX](https://www.youtube.com/@getdx) — what the channel is about

### Flow state

**Subject:** What this part of the section is about

**Primary picks (1)**

1. [Its title on YouTube](https://www.youtube.com/watch?v=ID) — Channel name — One sentence.

**Channels (1)**

- [Cal Newport](https://www.youtube.com/@CalNewportMedia) — what the channel is about
```

- **The order is the order on the site.** The first five sections are the pinned ones and the ones Home picks from. A section at the bottom of this file is at the bottom everywhere.
- The heading is the section's name. The same name is used in the other files.
- **Pinned videos** are the numbered lines. The first one is large, the others stand beside it. Any YouTube address works, with a start as `t=3234s`, `t=3234` or `t=53m54s`. For a part of a video, its name goes in quotes and its times in brackets. The sentence can be left out. The channel does not have to be on the list. A video pinned in two places keeps the sentence it got first, and shows the other one only where that was written.
- With fewer than six pinned videos, the site fills the front page itself: the best video from each of the section's channels in turn, leaving out what someone has already seen. A section with few videos also shows what its channels put out lately, when the site has a YouTube key.
- **Channels** hold the YouTube handle in the link. The words after the dash are shown under the channel's name. A channel can be in more than one section, and the order inside a section counts: the first channels come first.
- **Parts** divide a section. A smaller heading (`###`) starts one, with its own subject, pinned videos and channels in the same form. What stands before the first part belongs to all of them: a video there opens the page, and channels there are listed first. A divided section shows its pinned videos and nothing else, because few channels are about one thing only. Five or six videos for each part fill it.
- A channel's videos come from the library in `data/catalog`, matched by the channel's name. One the library does not know is still on the site, with no videos yet.

## Looks: `data/matcha/sections.json`

```json
{ "groups": ["Learn", "Lifestyle", "Entertainment"],
  "broad": ["TED"],
  "sections": [{ "name": "Yuzu Science", "group": "Learn", "icon": "science-fill", "color": "blue" }] }
```

For a divided section, `"parts": { "Flow state": "wave-fill" }` gives each part its icon.

`group` is the heading a section stands under in the sidebar. `icon` is a name from `src/lib/icons.ts`. `color` is one of `blue`, `orange`, `violet`, `teal`, `sky`, `indigo`, `red`, `pink`, `amber`, `fuchsia`. `broad` holds the handles of channels with talks about everything. Their videos come after the others and never lead a section by themselves.

## Lines for library videos: `data/matcha/picks.json`

Videos that come first in a section after the pinned ones, with a line on why:

```json
{ "Yuzu Science": [
    { "vid": "AF8d72mA41M", "why": "A gripping story of stubborn persistence, and the start of modern LED light." }
] }
```

- `vid` is the 11 characters after `v=` in the video's address.
- `why` is one plain sentence, about 90 characters. Without it the library's own line is shown.
- `title` and `channel` are needed when the library does not have the video. `channel` is a name from the channel list.

A video the library calls news is left out everywhere.

## Summaries and moments: `data/matcha/moments/<video id>.json`

What a video is about, and three to five moments worth jumping to. They stand under the video:

```json
{ "vid": "nxi9M5jVTs0", "title": "Its title on YouTube", "channel": "Matt Palmer", "lang": "en",
  "summary": "One or two plain sentences.",
  "moments": [{ "at": 95, "label": "What this part is about" }],
  "from": "captions", "checked": "2026-12-28" }
```

- `summary` is 240 characters at most. `at` is whole seconds, in order. `label` is 10 words at most, without a period.
- `lang` is the language spoken. For Chinese the summary and the moments stay folded until someone opens them, so they do not spoil the listening.
- Everything is in the writer's own words. No lines from a transcript.
- A file that does not fit is not shown, and `bun test` says what is wrong with it.

## Study notes: `data/matcha/notes/<video id>.md`

Notes to study a talk by. They stand under the video, folded, with the time they take to read. Plain Markdown, about 600 words:

```markdown
# Its title

Channel · [Watch on YouTube](https://www.youtube.com/watch?v=ID)

What the talk says, in a paragraph or two.

## Core takeaways

- One idea to a line.

## Worth studying

- [18:53](https://www.youtube.com/watch?v=ID&t=1133s) What this moment is about.
```

- The title and the line with the channel are left out on the site, because the page has them.
- Only these forms are read: headings with `##`, paragraphs, lists with `-`, `**bold**`, links, and one kind of figure. Anything else shows as plain words.
- A link into the same video jumps there. The last list is the moments, in the order of the video.
- A figure is `<figure>` with an `<img>` that has an `alt`, and a `<figcaption>`. Its picture comes from `public/notes/<video id>.light.svg` and `.dark.svg`.
- Everything is in the writer's own words. `bun test` checks the form, the pictures and the order.

## Gone: `data/matcha/gone.json`

Videos of the library that are private or deleted on YouTube, by id. They are left out everywhere. With a YouTube key, a video in Explore that has no length is likely one of them.

## Topics and series: `data/matcha/topics.json`

Explore shows the library by topic, and Series shows its ready-made lists. Which video is on which topic, and what is in a series, comes from `data/catalog`. This file says how they look here:

```json
{ "topics": [{ "id": "ai-data", "name": "AI & data", "icon": "ai-fill", "color": "teal" }],
  "names": { "data-visualization": "Data visualization" },
  "series": { "hn-canon": { "about": "What it is, in one or two sentences.", "intro": "What to expect.", "notes": { "VIDEO_ID": "Why it is here." } } } }
```

- `topics` is the order on the site. Every topic of the library has to be in it.
- `names` holds shorter names for the narrower topics, 24 characters at most, so they fit beside the page.
- `series` holds other words for a series that lost a video because its creator is kept out. `bun test` says when one needs them.

## Kept out: `data/matcha/keep-out.json`

Creators that are nowhere on the site: not in a section, not in Explore or a series, not in search, and with no page. A pasted link to one of their videos does not open either. The fields are described [further down](#kept-out-datamatchakeep-outjson).

---

# Networks, shows and transcripts

This part is about views that are not on the site now: networks with shows, and the Chinese reading view. The files and their check are kept, so they are ready when those views are drawn in the new design. `bun run check:content [folder]` still checks them.

Matcha TV arranges YouTube the way TV used to work.

- A **network** covers one topic, like Travel or History. It is what a TV channel was. It carries shows.
- A **show** is usually one **creator**, which is what YouTube calls a channel. The Travel network carries travel creators. A show can also be a **series**: episodes in order, like a drama.
- Every **video** on a network sits under a show.
- **Tiers** group the networks on the home.

So the order is tier, network, show, videos. The word "channel" is not used for any of them, because it would mean two things.

## Two halves

- **Public**, in this repo: the interface, the public HackerTube library, and the starter networks under `data/matcha`.
- **Private**, in its own folder or private repo: your networks, your shows, libraries, transcripts, a dictionary and levels.

The app reads the private half when it is there and runs on the public half alone when it is not. Nothing private is ever committed to the public repo.

## Using a private folder

- Point the app at it: `MATCHA_CONTENT=/path/to/folder bun dev`.
- Or name the folder `content` and put it at the repo root. Git ignores it.
- Check it before you run or commit: `bun run check:content /path/to/folder`. The command lists the problems it finds and exits 1 if it finds one. It does not report a misspelt card field or value in a `select` rule, or a library file that cannot be read, and it does not read `levels.csv`. If you name no folder and `MATCHA_CONTENT` names a folder that does not exist, it checks the public half alone and does not count that as a problem.

`content.example/` is a small working example to copy.

## What goes in the folder

```
tiers.json                      optional, replaces the public tiers
networks/<network>.json         one file per network
shows/<network>/<show>.json     one file per show, in a folder named after its network
libraries/<name>/catalog/       optional, a whole library in the catalog format
transcripts/<vid>.json          the timed lines of one video, for the Chinese view
dictionary/entries-<n>.json     optional, word entries for the Chinese view
levels.csv                      optional, difficulty per video
```

The public half uses the same shapes for `tiers.json`, `networks/` and `shows/` under `data/matcha`. The `libraries/`, `transcripts/` and `dictionary/` folders and `levels.csv` are read from the private folder only. `keep-out.json` is read from `data/matcha` only.

Four rules hold everywhere:

1. A file is named after its id. Network `travel` lives in `networks/travel.json`. Its show `example-creator` lives in `shows/travel/example-creator.json`.
2. A private network with the same id as a public one replaces it. The same goes for a show.
3. A private folder can add a show to a public network: put the file in `shows/<that network>/`.
4. In tiers, networks, shows and transcripts, a field the app does not know is reported as a problem. That catches typos. Inside a `select` rule, a field the app does not know is read as a card field, so a misspelt one is not reported.

## Tiers: `tiers.json`

The groups of networks on the home, in order. A private `tiers.json` replaces the public one. A starter network whose tier it leaves out is hidden, and the check reports it as a problem.

```json
{ "tiers": [{ "id": "learn", "name": "Learn", "about": "Things that teach" }] }
```

## A network: `networks/<network>.json`

```json
{
  "id": "travel",
  "name": "Travel",
  "tier": "lifestyle",
  "about": "One line shown under the name",
  "icon": "plane",
  "color": "sky",
  "language": "en",
  "subtitles": "en",
  "reader": false,
  "fill": "both",
  "brief": "What belongs here and what does not, in plain words",
  "position": 1
}
```

| Field | Needed | Meaning |
|---|---|---|
| `id` | yes | Lower-case letters, digits and dashes. Same as the file name. |
| `name` | yes | What the viewer sees. Any title you like: "Travel", "Travel Channel". |
| `tier` | yes | The id of a tier. |
| `about` | no | One line under the name. |
| `icon` | no | A Lucide icon name, such as `atom` or `heart-pulse` (lucide.dev/icons). It is drawn alone in the network's colour beside its name and on its show cards. Without one the network shows `tv`. |
| `color` | no | The network's colour, for its icon and its show cards: `blue`, `orange`, `violet`, `teal`, `sky`, `indigo`, `red`, `pink`, `amber` or `fuchsia`. Without one a colour is picked from the id, so it stays the same. |
| `language` | no | The spoken language, as a code: `en`, `zh`, `ja`. |
| `subtitles` | no | A subtitle language: `en`, `zh-Hant`. It is recorded and not used yet. |
| `reader` | no | `true` marks the network for the Chinese view. Its videos that have a transcript open in it. |
| `fill` | no | Who adds shows and videos: `hand`, `ai` or `both`. |
| `brief` | no | Instructions for whoever fills the network. Not shown to the viewer. |
| `position` | no | Order inside the tier. Lower comes first. |
| `order` | no | How videos are ordered inside its shows. See "Order" below. |
| `select` | no | Rules that pull videos from a library and sort them into shows. See below. |
| `excluded` | no | Videos that never show on this network: `[{ "vid": "...", "why": "..." }]`. |

A network file says what the network is. Its shows are separate files.

## A show: `shows/<network>/<show>.json`

One file per show. This is the file a person or a bot writes to put a creator on a network.

### A creator

```json
{
  "id": "example-creator",
  "network": "travel",
  "title": "Example Creator",
  "kind": "creator",
  "creator": "Example Creator",
  "youtube": "@examplecreator",
  "about": "One line about the show",
  "position": 1,
  "videos": [
    { "vid": "EXAMPLE0001", "title": "A week in one town", "type": "vlog", "by": "hand" },
    { "vid": "EXAMPLE0002", "title": "What the trip cost", "by": "ai", "why": "Same creator, same run of trips" }
  ],
  "excluded": [{ "vid": "EXAMPLE0009", "why": "Sponsored video" }]
}
```

### A series

```json
{
  "id": "example-series",
  "network": "travel",
  "title": "Example Series",
  "kind": "series",
  "creator": "Example Studio",
  "seasons": [
    { "title": "Season 1", "episodes": [{ "vid": "EXAMPLE0005", "title": "Episode 1" }] }
  ]
}
```

| Field | Needed | Meaning |
|---|---|---|
| `id` | yes | Lower-case letters, digits and dashes. Same as the file name. |
| `network` | yes | The id of the network. Same as the folder name. |
| `title` | yes | What the viewer sees. |
| `kind` | yes | `creator` or `series`. |
| `creator` | no | The creator's name. For a creator show it defaults to the title. |
| `youtube` | no | The creator's YouTube handle (`@name`) or channel id (`UC...`). Gives the show a link to YouTube. |
| `about` | no | One line under the title. |
| `position` | no | Order in the network's lineup. Lower comes first. |
| `order` | no | Overrides the network's `order` for this show. Videos that the network's own rules add to the show still follow the network's `order`. |
| `videos` | no | The show's videos, one by one. |
| `seasons` | no | For a series: seasons, each with a `title` and `episodes`. |
| `select` | no | Rules that pull the show's videos from a library instead of listing them. |
| `excluded` | no | Videos that never show in this show. |

A show needs at least one of `videos`, `seasons` or `select`. `seasons` are for a series; a creator show lists `videos`.

### A video

```json
{ "vid": "EXAMPLE0001", "title": "Title on the card", "creator": "Who made it", "type": "vlog", "by": "ai", "why": "Why it was picked", "note": "A longer note" }
```

- `vid` is the 11 character YouTube video id. It is the only field a video must have.
- `title` is shown on the card. If a library already knows the video, the library's title is shown instead, so it can be left out.
- `creator` is only needed when it differs from the show's creator.
- `type` is the kind of video, such as `vlog`, and `note` is a longer text about it. Both are used only when no library knows the video.
- `by` is `hand` or `ai`. `why` records why it was picked. It is shown on the watch page when the public library does not know the video, and in the Chinese view.

### A show pulled from a library

A show does not have to list its videos. A rule can pull them:

```json
{
  "id": "not-just-bikes",
  "network": "travel",
  "title": "Not Just Bikes",
  "kind": "creator",
  "select": [{ "library": "hackertube", "channelSlug": "not-just-bikes" }]
}
```

## Rules: `select`

Each rule names a library and the card fields to match. Every field in a rule must match. A list means any one of its values.

```json
"select": [
  { "library": "hackertube", "area": ["physics-space"] },
  { "library": "hackertube", "topic": ["world-history", "military-warfare"] },
  { "library": "hackertube", "channelSlug": "veritasium" },
  { "library": "hackertube", "playlists": "all" }
]
```

- `area` and `topic` look at the video's main topic, its first category. So a video lands on one topic network, not on every network one of its side topics touches.
- Any other field of a video card can be used: `contentType`, `level`, `categories`, `channelSlug`, and any field a private library adds. `channelSlug` is the library's own name for the creator's id.
- `playlists` is for a network file only. Each playlist becomes a series. Use `"all"` or a list of playlist slugs. A rule with `playlists` pulls playlists only: apart from `library`, its other fields are not used.

### What a network's own rules do

When a network file has `select`, the videos it pulls are sorted into shows automatically, one show per creator.

- A creator with three or more videos on the network gets a show.
- Creators with fewer share one show named Specials, which comes last. Its show id is `specials`. A show file with that id replaces it, and the videos that would have gone to Specials are left off the network.
- If a show file exists for that creator (same id as the creator's `channelSlug`), the library's videos join that show, after the videos the file lists.

Music is the starter network that works this way: `data/matcha/networks/music.json` holds the rules, and its shows come from the library.

## Order

The lineup of a network: show files first (by `position`, then title), then the creators its rules pull (the one with the most videos first), then playlists, then Specials.

Inside a show, `order` decides:

- `listed`: as written in the file. The default for a show file when the network sets no `order`. Videos a rule pulls come after, best first.
- `ranked`: by the library's score, best first. The default for shows that come from a network's rules.
- `easiest`: by `levels.csv`, easiest first, unscored videos last.

A network's own video list lets its shows take turns, one video each, so no single show fills the front. When the network's `order` is `easiest`, that list is sorted by `levels.csv` instead.

## Kept out: `data/matcha/keep-out.json`

Creators that never show anywhere in the app. The list is in the public half and holds for the private half too.

```json
{
  "creators": [
    { "slug": "lastweektonight", "name": "Last Week Tonight", "youtube": "@LastWeekTonight", "why": "Mainstream media" }
  ]
}
```

| Field | Needed | Meaning |
|---|---|---|
| `slug` | yes | The creator's id in the library, its `channelSlug`. |
| `name` | yes | The creator's name, for people reading the list. |
| `youtube` | no | The creator's YouTube handle. A show file with the same `youtube` is kept out too. |
| `why` | yes | Why the creator is kept out. |

A creator on the list:

- is in no lineup, no Specials and no playlist, whatever a network's or a show's rules pull;
- has no show: a show file with the same id as its `slug`, or the same `youtube`, is left out, and the check reports the file;
- loses a video a show file lists: matched by the library's `channelSlug`, or for a video no library knows, by its `creator` name;
- is not in search, has no creator page, and its videos have no watch page. Their comments, their place in playlists and the related links to them go too, in the copy of the library the browser keeps.

The HackerTube files in `data/catalog` are not edited: the app leaves the videos out when it reads them. The check reports a `slug` that no library knows, since a misspelt one keeps nobody out.

## Libraries: `libraries/<name>/catalog/`

A library is a large set of video cards in the catalog format the importers already write (`index.json`, `taxonomy.json`, `playlists.json`, `manifest.json`, `shards/`). Drop a catalog folder in and networks and shows can select from it by name. The public library is named `hackertube`.

## The Chinese view

A video opens in the Chinese view when two things are true:

1. It is on a network with `"reader": true`.
2. It has a transcript file, and the file has no problems.

Anything else opens in the normal view. When the check finds no problem in the tiers, networks and shows, it says how many transcripts belong to no video on a marked network and names up to five.

The Chinese view shows the line being spoken under the player. The whole transcript sits beside the player on a wide screen and under the line controls on a narrower one. A line plays when it is tapped. A word that has a reading, a meaning or a link to its full dictionary entry opens a card with its reading, meaning and level. English sits under each line, or behind a Translate button, as the viewer chooses. The viewer can loop a line, pause after every line and slow the video down. Words above the viewer's level are marked, and the page says what share of the video's words the viewer knows.

The app shows what the files hold. It makes no transcripts and no translations.

## Transcripts: `transcripts/<vid>.json`

Timed lines, each with an optional translation and optional words. A line has the fields of a cue in Tsumugu Core's transcripts (`start`, `end`, `text`, `tr`, `speaker`), plus `words`, which is this app's own. A Tsumugu Core transcript file can still need changes before it passes the check. The check names them, some only after others are fixed, so run it until it reports no problems.

```json
{
  "videoId": "EXAMPLE0003",
  "lang": "zh-Hant",
  "source": "captions",
  "cues": [
    {
      "start": "00:00:01.000",
      "end": "00:00:03.200",
      "text": "外面又下雨了。",
      "tr": "It is raining outside again.",
      "speaker": "Host",
      "words": [
        { "w": "外面", "band": "Novice 2" },
        { "w": "下雨", "band": "Novice 1", "py": "xiàyǔ", "zy": "ㄒㄧㄚˋ ㄩˇ", "g": "water is coming down from the clouds" }
      ]
    }
  ]
}
```

| Field | Needed | Meaning |
|---|---|---|
| `videoId` | yes | The YouTube id. Same as the file name. |
| `lang` | no | The language of `text`: `zh-Hant`, `zh-Hans`. See "Simplified text" below. |
| `source` | no | Where the text came from: `captions`, `auto`, `audio` or `file`. The view says so above the transcript. |
| `cues` | yes | The lines, in order. |

A line:

| Field | Needed | Meaning |
|---|---|---|
| `start`, `end` | yes | Times like `00:01:02.500`. Lines run forward in time. |
| `text` | yes | The line. |
| `tr` | no | The line in English. Without it the line has no Translate button. |
| `speaker` | no | Who says it. |
| `words` | no | The words of the line, in the order they come. |

A word:

| Field | Needed | Meaning |
|---|---|---|
| `w` | yes | The word, exactly as it stands in `text`. |
| `band` | no | Its level: Novice 1, Novice 2, A1, A2, B1, B2, C1 or C2. |
| `py` | no | Pinyin. |
| `zy` | no | Zhuyin. |
| `g` | no | Its meaning in English. |

Three things to know about `words`:

- The list can be partial or missing. Whatever it does not cover, the app cuts into words itself: the longest dictionary word at each spot, else one character at a time. A list made by a real word segmenter reads better than that.
- What a word says about itself wins. The dictionary fills in what it leaves out.
- The share of words the viewer knows counts only words that have a level, from the transcript or from the dictionary. With no levels at all the view says so and shows no percent.

### Simplified text

A transcript whose `lang` says Simplified (`zh-Hans`, `zh-CN`) is shown in Traditional. The file can stay as the captions came. The `speaker` names are not converted.

The conversion changes characters and nothing else, in Taiwan's standard forms. It does not swap in Taiwan's own words: a speaker who says 视频 is shown 視頻, not 影片, because the line has to match the sound. Tsumugu Core converts its written stories with the phrase setting. Speech needs the other one.

A bare `zh` says nothing either way, and that text is shown as it is.

## The dictionary: `dictionary/entries-<n>.json`

Optional. These are Tsumugu Core's dictionary files, as they are: copy the `entries-<n>.json` files from its `dict-search` folder. Other files in the folder are ignored.

Each file is a list of entries. The app reads these fields:

```json
{ "h": "下雨", "k": "w", "b": "Novice 1", "py": "xiàyǔ", "zy": "ㄒㄧㄚˋ ㄩˇ", "g": "water is coming down from the clouds", "u": "w/下雨.html" }
```

| Field | Meaning |
|---|---|
| `h` | The word, in Traditional. |
| `k` | The kind of entry: `w` a word, `c` a character, `g` a grammar note. A word or character entry wins over a grammar note with the same `h`. |
| `b` | Its level. |
| `py`, `zy` | Pinyin and zhuyin. |
| `g` | Its meaning in English. |
| `u` | The path of its full entry on the dictionary site. The word card links there. |

The dictionary text is content, not code. It stays in the private folder and is never committed to this repo. `content.example/dictionary` holds a dozen sample rows written for the example.

## Levels: `levels.csv`

One row per video. The first line names the columns. The app reads `video_id` and `score_0_100`. `tocfl_band` is not used yet, and other columns are ignored. Each line is split at every comma and quotes are not read, so those two column names and their cells must not be in quotes, and a column whose cells hold commas must come after both. A row with an empty score cell counts as 0, the lowest score.

```
video_id,score_0_100,tocfl_band
EXAMPLE0003,22.5,Novice 2
```

## A folder in the first shape

The first version of this contract had `channels/` and `items/`. A folder in that shape is reported by the check. This converts it:

```bash
bun scripts/convert-content.ts /path/to/folder
```

A channel becomes a network. Its series keep their seasons. Its loose videos go under a show for their creator. Videos that name no creator go under a show named Picks. Nothing is deleted: the old folders are renamed `channels.old` and `items.old`.

## What is not content

Likes, history, watch progress and settings are stored in the viewer's browser. They are not part of either half.
