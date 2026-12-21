# Matcha TV

A HackerTube-style start page for YouTube, arranged the way TV used to work. A network covers one topic and carries shows, where each show is usually one creator or an ordered series. You can fill networks by hand or with AI-assisted curation.

## Status

First public build, active as of December 2026. It is not yet deployed to a live public host. The Vercel deployment is drafted in a PRD and is waiting on publish decisions.

What works today:

- Home shell with five tiers, seven starter networks, network colours, icons and dark-mode shades, plus eight views in one switcher. The views are Modes, Networks, Feed, Trending, Topics, Playlists, Subscriptions and a view builder.
- Dedicated pages for every network and show, with continuous show playback, search and a browser-local library inherited from HTube.
- Public channel directory in `channel-list/`, with 32 sections and 291 YouTube channels, and a whole-app mainstream-media keep-out list in `data/matcha/keep-out.json`, with 85 creators and Team Coco kept.
- Mandarin study view for transcript-backed videos on marked networks: active line under the player, side or bottom transcript, word cards with readings and meanings or dictionary links, and line-loop, pause-after-line and slow-down controls. See [docs/content.md](docs/content.md). The view is not yet tested against a real Mandarin video with its own transcript.

Still to come: more views, the rest of the settings page, default-on player subtitles and the first Vercel deployment.

This repository starts from [HTube](https://github.com/Justmalhar/HTube) by Malhar Ujawane at commit `8d9ee9e` on November 8, 2026.

## How this fits in Matcha TV

| Component | Visibility | Role |
|---|---|---|
| [Logos52/matchatv](https://github.com/Logos52/matchatv) (this repo) | Public | Next.js web app, design system, starter networks, keep-out list, HackerTube catalogue and public channel directory |
| Private catalog repo | Private | Personal networks, shows and private channel curation kept outside this repository |
| Workspace coordination repo | Private | Local multi-repo workspace layout and agent handoff board |

## Networks, shows and content

Each network is a small JSON file under `data/matcha/networks`. The networks are Mandarin language and studies, Japanese anime officially on YouTube, Grok Bot, Explainers, Minimalism, Podcasts and Music. Music builds its shows from the HackerTube catalogue in `data/catalog`, one show per creator with three or more videos, plus a Specials show for the rest. Grok Bot and Explainers list shows under `data/matcha/shows`. The other four start with an empty pick list.

Your own networks, shows, transcripts and Mandarin dictionary files live outside this repository in a folder set with `MATCHA_CONTENT`, or in the gitignored `./content`. File formats are documented in [docs/content.md](docs/content.md), with a working sample in `content.example/`. Validate a content folder with:

```bash
bun run check:content path/to/your/content
```

## Run it

Requires [Bun](https://bun.sh) 1.4.4 or newer. The starter catalogue is committed in `data/catalog`, so no database, download or API key is needed.

```bash
bun install
bun dev            # http://localhost:3000
```

Production build:

```bash
bun run build
bun run start      # binds port 3000 or $PORT
```

Checks:

```bash
bun test
bun run typecheck
bun run lint
```

## Repo layout

```text
src/               Next.js 16 / React 19 application code
data/catalog/      committed HackerTube-derived starter catalogue
data/matcha/       starter networks, show lists and keep-out list
channel-list/      public YouTube channel directory (32 sections, 291 channels)
content.example/   working example for external MATCHA_CONTENT folders
scripts/           content validator and import scripts
docs/              content format, PRD, architecture and deployment docs
design.md          Matcha TV design system
```

## Documentation

- [docs/content.md](docs/content.md): networks, shows and external content files
- [docs/prd.md](docs/prd.md): HTube feature baseline
- [docs/architecture.md](docs/architecture.md): ranker, sync and player
- [docs/deployment.md](docs/deployment.md): hosting and post-deploy checks
- [design.md](design.md): Matcha TV design system built on the HTube shell

## License

Code is released under the [MIT License](LICENSE). The catalogue in `data/catalog` and `data/source` is derived from the HackerTube dataset and remains under ODC-By 1.0. See Credits. Show files in `data/matcha/shows` list YouTube video IDs with creator-written titles read from public YouTube pages in December 2026, with no YouTube statistics. Titles, names and handles belong to their creators.

## Credits

- [HTube](https://github.com/Justmalhar/HTube) by Malhar Ujawane, the codebase this project starts from.
- [HackerTube](https://hackertube.org) by Andrej Karpathy, for the idea and the dataset.
- [open-index/hacker-news](https://huggingface.co/datasets/open-index/hacker-news), the Hacker News archive the dataset derives from. Y Combinator provides the Hacker News data, and comments remain the work of their authors.
- Dataset licensed under the [Open Data Commons Attribution License (ODC-By) v1.0](https://opendatacommons.org/licenses/by/1-0/). Video titles and thumbnails belong to their creators on YouTube.

Matcha TV is not affiliated with or endorsed by YouTube, Google, Hacker News, Y Combinator, Netflix, the makers of Grok Bot and Grok Build, or any creator shown.
