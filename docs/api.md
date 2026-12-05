# API

Matcha TV has no accounts and no per-viewer database. Pages are server-rendered from `data/catalog`, `data/matcha` and the private folder (`MATCHA_CONTENT` or `./content`). Route handlers live in `src/app/api`. None of them read `data/private`. Personal id lists are stored in the browser and sent to these routes when a page needs the server to rank or look up cards. The handlers do not save those lists. A deployed host can still receive the requests; this app does not control that host's logs. Card objects below are the `Card` type in `src/lib/types.ts` (camelCase fields: `vid`, `title`, `channel`, `channelSlug`, `contentType`, `level`, `shelfLife`, `primaryTopic`, `tags`, `categories`, `score`, `recommenders`, `recMonths`, `strongRecs`, `mentions`, `firstYear`, `lastYear`, `whyHn`, `summary`, `quote`, `shard`). A feed card adds optional `reason` and `via`. Cards never include views, likes, durations or publish dates.

## Pages and their query keys

The Feed view, search, category, area and creator lists share these keys:

| Key | Meaning |
| --- | --- |
| `q` | Search text (`/search`) |
| `type` | Content type such as `talk` or `lecture` |
| `level` | Level |
| `area`, `category`, `channel` | Id or slug filters (pinned by `/a/[id]`, `/c/[id]`, `/creator/[slug]`) |
| `shelf` | `evergreen`, `dated` or `news` |
| `evergreen` | `1` keeps evergreen only |
| `gems` | `insistent` (or `1`) for hidden gems |
| `sort` | `hn` (default), `recent`, `title`, `oldest`. Search ignores it and lists results by match score |
| `news`, `cited` | `show` includes news and uncited videos; default hides them |
| `offset` | Item offset, 24 per batch |

`dur` is not applied as a filter. On `/creator/[slug]?tab=videos`, `sort` defaults to `recent`. On that page and on `GET /api/feed` with `path=/creator/<slug>`, `news` and `cited` are set to `show` whatever the query says.

Other page keys: `/watch/[vid]` takes `list`, `mix`, `rel=channel` and `on`; `/creator/[slug]` and `/u/[author]` take `tab`; `/v/trending` takes `tab`; `/v/playlists` takes `set`; `/`, `/v/modes`, `/v/networks` and `/v/custom` take `tier`; `/v/custom` also takes `group` and `layout`; `/n/[network]` and `/n/[network]/[show]` take `n`.

## GET /api/feed

Continuation for list pages. With `path=/` it returns the ranked feed for an empty library, which the Feed view (`/v/feed`) falls back to when its POST fails.

Query: `path` (required: `/`, `/v/feed`, `/search`, `/c/<id>`, `/a/<id>` or `/creator/<slug>`). The list paths take the keys above. `/` takes only `offset` and `seed` and ignores the other keys.

Response `200`: `{ "items": FeedCard[], "offset": number, "total": number }`. Unknown `path`: `404 { "error": "Unknown feed" }`.

## POST /api/feed

Personalized feed of the Feed view (`/v/feed`). The browser stores the library and POSTs a copy so this process can rank. `parseFeedBody` (`src/lib/feed-body.ts`) keeps `likes`, `dislikes`, `seen` and `later` only. `subs`, `seenAt`, `frames` and `paused` are ignored if a client sends them. The handler does not write the body. The host that receives the POST can see it.

Request body:

```json
{ "likes": ["vid"], "dislikes": ["vid"], "seen": ["vid"], "later": ["vid"], "seed": 123, "offset": 0 }
```

Each list keeps string entries only, at most 2000. `seed` and `offset` default to 0 when missing or not numeric. An invalid body is treated as empty.

Response `200`:

```json
{
  "items": [], "offset": 0, "total": 0,
  "because": { "title": "Last liked video", "items": [] },
  "later": [],
  "explore": []
}
```

`because`, `later` and `explore` appear only when `offset` is 0. `explore` lists up to 11 categories (`id`, `name`, `count`, `vid`) that hold no liked or seen video. `because` is null when nothing is liked or no neighbours exist; `later` has up to 12 cards from the catalogue in `data/catalog`, newest first, without disliked ones. A video that only a show file lists is left out. Offsets above 0 return only `items`, `offset` and `total`.

## GET /api/suggest

Query: `q`. Empty or blank returns no items. Response `200`, cached for 5 minutes (`Cache-Control: public, max-age=300`):

```json
{ "items": [{ "kind": "query" | "channel" | "topic", "text": "Rust", "href": "/search?q=Rust" }] }
```

At most 10 items; `channel` links to `/creator/<slug>`, `topic` to `/c/<id>`.

## GET /api/subscriptions

Query: `slugs` (comma-separated channel slugs, at most 500) and `offset` (default 0).

Response `200`:

```json
{ "items": [], "offset": 0, "total": 0, "channels": [{ "slug": "x", "name": "X" }] }
```

`items` are 24 cards from those channels, newest on HN first. `channels` lists the known subscribed channels and is empty when `offset` is above 0.

## GET /api/cards

Query: `ids` (comma-separated video ids, at most 500). Response `200`: `{ "items": Card[] }` in request order, unknown ids skipped. Used by You, History and the library pages to turn local ids into cards.

## Sync

These copy the catalogue to the device. `index`, `taxonomy`, `playlists` and `shard` send `cache-control: public, max-age=86400`.

| Route | Body |
| --- | --- |
| `GET /api/sync/manifest` | Version, shard list and counts |
| `GET /api/sync/index` | Slim index, one row per video |
| `GET /api/sync/taxonomy` | Areas and categories |
| `GET /api/sync/playlists` | The 27 playlists |
| `GET /api/sync/shard/[id]` | One shard (`00` to `15`): videos, mentions, related edges. Unknown id returns `404 { "error": "Unknown shard" }` |

## Catalogue files

| File | Holds |
| --- | --- |
| `data/catalog/index.json` | One slim row per video, including `shard` |
| `data/catalog/shards/00.json` to `15.json` | Videos, mentions, related edges |
| `data/catalog/taxonomy.json` | Areas and categories |
| `data/catalog/playlists.json` | Playlist order and notes |
| `data/catalog/channels.json` | Channel slug and video count |
| `data/catalog/manifest.json` | Shard map |
| `data/catalog/import-report.json` | Counts from the last import |

`data/private/youtube-meta.jsonl` is gitignored. Do not add a route that returns it.
