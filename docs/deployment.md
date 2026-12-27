# Hosting

The site runs on [Vercel](https://vercel.com), connected to this repository. A push to `main` builds it and puts it live. Nothing is deployed from a computer, so nothing that is only on a computer can end up on the site.

## Settings on Vercel

- Framework: Next.js. The rest stays as Vercel suggests.
- Vercel's GitHub app is given this repository only.
- `YOUTUBE_API_KEY` (optional): a YouTube Data API v3 key, limited to that one API in Google Cloud. After adding or changing it, deploy again.
- `NEXT_PUBLIC_SITE_URL` (optional): the address, when it is not the one Vercel gives the project. It is used in the sitemap and in link previews.
- Do not set `MATCHA_CONTENT`. It names a private content folder on someone's own machine.

## After a deploy

Open Home, a section and a video. Play it, go back, and see that it keeps playing. Then look at `/sitemap.xml`: its addresses should start with the site's own.

If new uploads are missing with a key set, look in the project's logs for "YouTube answered". 403 is a wrong key, a key that is not allowed to use the YouTube Data API, or the day's limit.

## Somewhere else

Any host that runs Node will do: `bun run build`, then `bun run start`, which listens on port 3000 or `$PORT`. The server reads `channel-list`, `data/matcha` and `data/catalog` from disk, so ship them with the build.
