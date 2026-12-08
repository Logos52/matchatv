# Matcha TV

A HackerTube-style front door to YouTube, arranged the way TV used to work. A network covers one topic and carries shows. A show is usually one creator. You fill networks by hand or let AI fill them for you.

## Status

First build. The home runs: five tiers and seven starter networks, each a topic that carries shows, and eight views in one switcher (Modes, Networks, Feed, Trending, Topics, Playlists, Subscriptions, and a view builder). Every network and every show has its own page, and a video opened from a show plays on in that show. Search and the library kept in the browser come from HTube and still work.

Mandarin videos have their own view. A video that has a transcript, on a network marked for it, opens with the line being spoken under the player, the transcript beside or below it, a card for each word that has a reading, a meaning or a link to its full dictionary entry, and controls for saying lines back: loop a line, pause after every line, slow down. See "The Chinese view" in [docs/content.md](docs/content.md). The Chinese view has not yet been checked against a real Mandarin video with its own transcript.

Still to come: more views, the rest of the settings page, and subtitles on by default in the player.

This repository starts from [HTube](https://github.com/Justmalhar/HTube) by Malhar Ujawane at commit `8d9ee9e` (8 November 2026).

## Networks, shows and content

A network works like a TV channel: one topic, such as Science or History, that carries shows. A show is usually one creator (what YouTube calls a channel), or a series with episodes in order.

A network is a small JSON file. The starter networks are in `data/matcha/networks`: Mandarin language and studies, Japanese anime officially on YouTube, Grok Bot, Explainers, Minimalism, Podcasts and Music. Music takes its shows from the HackerTube library in `data/catalog`, one show per creator that has three or more videos on the network, and one show named Specials for the rest. Grok Bot and Explainers list shows in files under `data/matcha/shows`. The other four start with an empty pick list.

Your own networks and shows live outside this repository, in a folder you name with `MATCHA_CONTENT` (or `./content`, which git ignores). So do transcripts and the dictionary for the Chinese view. Tiers, networks and shows use the same file shapes on both sides. [docs/content.md](docs/content.md) describes them, `content.example/` is a working example, and this checks a folder:

```bash
bun run check:content path/to/your/content
```

## Run it

You need [Bun](https://bun.sh) 1.4.4 or newer. The catalogue is committed in `data/catalog`, so there is nothing to download, no database and no API key.

```bash
bun install
bun dev            # http://localhost:3000
```

Production build:

```bash
bun run build
bun run start      # binds 3000, or $PORT
```

Checks:

```bash
bun test
bun run typecheck
bun run lint
```

## Documentation

- [docs/content.md](docs/content.md): networks, shows and the other content files
- [docs/prd.md](docs/prd.md): what the HTube part does
- [docs/architecture.md](docs/architecture.md): ranker, sync and player
- [docs/deployment.md](docs/deployment.md): hosting and post-deploy checks
- [design.md](design.md): the Matcha TV design system, built on the HTube shell

## License

The code is released under the [MIT License](LICENSE). The catalogue in `data/catalog` and `data/source` is derived from the HackerTube dataset and stays under ODC-By 1.0 (see Credits). The show files in `data/matcha/shows` list YouTube video ids with the titles their creators wrote, read from public YouTube pages in December 2026. They hold no YouTube statistics. Titles, names and handles belong to their creators.

## Credits

- [HTube](https://github.com/Justmalhar/HTube) by Malhar Ujawane, the code this project starts from.
- [HackerTube](https://hackertube.org) by Andrej Karpathy, for the idea and the dataset.
- [open-index/hacker-news](https://huggingface.co/datasets/open-index/hacker-news), the HN archive the dataset is derived from. Hacker News data is provided by Y Combinator, and comments remain the work of their authors.
- The data is released under the [Open Data Commons Attribution License (ODC-By) v1.0](https://opendatacommons.org/licenses/by/1-0/). Video titles and thumbnails belong to their creators on YouTube.

Matcha TV is not affiliated with or endorsed by YouTube, Google, Hacker News, Y Combinator, Netflix, the makers of Grok Bot and Grok Build, or any creator shown.
