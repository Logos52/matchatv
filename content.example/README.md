# Private content: a starting point

This folder shows the shape of a private content folder. The Not Just Bikes show takes real videos from the public library. The other shows, their videos and the transcripts are made up.

It holds two networks. Travel carries three shows: a creator with listed videos, a series with seasons, and a creator pulled from the public library by a rule. Mandarin carries one show and is marked for the Chinese view.

`transcripts/` holds two short transcripts: one in Traditional, and one in Simplified that the app shows in Traditional. `dictionary/` holds a dozen sample word entries in the shape of Tsumugu Core's dictionary files. The example ids are not real videos, so the player has nothing to play: the files show the shapes.

To start your own:

1. Copy this folder somewhere outside the public repo, for example into a private repo.
2. Point the app at it: `MATCHA_CONTENT=/path/to/that/folder bun dev`. A folder named `content` at the repo root is picked up without the setting, and git ignores it.
3. Check it before you run or commit: `bun run check:content /path/to/that/folder`.

The full contract is in `docs/content.md`.
