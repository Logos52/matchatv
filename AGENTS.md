<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Matcha TV

- Read `design.md` before touching anything people see. It describes a design the owner approved screen by screen. Do not change colors, type, spacing or layout without being asked.
- Read `docs/architecture.md` before touching the player, moving between pages, or what is stored in the browser.
- One page component draws every address (`src/app/[[...path]]/page.tsx`), so the player is never taken out of the page. Links inside the app go through `A` and `Hit` in `src/components/parts.tsx`. A plain `<a>` to an inside address would stop the video.
- The player's controls lie in the picture and are the same as on YouTube. That is the owner's decision, so leave them there and don't restyle them. Nothing else may lie on top of YouTube's player, and nothing at all over an ad or a message from YouTube. It is never smaller than 200 by 200 pixels.
- Never show view counts, like counts or subscriber counts. Lengths and upload dates come from YouTube's data service while the site runs. Never write them into a file here.
- Content is files: `channel-list/channels.md`, `data/matcha/sections.json`, `data/matcha/picks.json`, `data/matcha/moments/`, `data/matcha/keep-out.json`. `channels.md` comes out of a script, so change it there and not here. The formats are in `docs/content.md`. `data/catalog` is not edited by hand.
- What someone saves or writes stays in their browser under `matcha.v1`. If you change its shape, `read` in `src/lib/my.ts` still has to take the old one.
- This repository is public, and what is pushed cannot be taken back. No keys, no personal lists, no transcripts, no dictionary text. `data/private` is not to be read.
- Words: a section holds channels, and a channel holds videos. Say video, not content. No em dashes, no middle dots as separators, no all caps.
- Before you finish: `bun test`, `bun run typecheck`, `bun run lint`, `bun run build`, and look at the change at 1440 and 390 pixels wide.
