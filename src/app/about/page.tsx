import type { Metadata } from "next";

import { PageHeader } from "@/components/page-header";
import { listRowClass, readingClass } from "@/components/ui";
import { getManifest } from "@/lib/server-catalog";

export const metadata: Metadata = { title: "About" };

export default function About() {
  const counts = getManifest().counts;
  return (
    <article className={readingClass}>
      <PageHeader title="About" />
      <p>Matcha TV arranges YouTube the way TV used to work. A network covers one topic and carries shows. A show is usually one creator, or a series with episodes in order.</p>
      <p className="mt-3">
        Most of the networks that come with it draw on the HackerTube library: the YouTube videos Hacker News commenters recommend most. Grok Bot, Explainers and Learning Science list shows from named creators. The code starts from HTube by Malhar Ujawane.
      </p>
      <ul className="mt-4 divide-y divide-line overflow-hidden rounded-xl bg-surface tabular-nums">
        <li className={`${listRowClass} justify-between rounded-none px-4`}><span className="text-muted">videos</span><b>{counts.videos.toLocaleString("en-US")}</b></li>
        <li className={`${listRowClass} justify-between rounded-none px-4`}><span className="text-muted">HN comments</span><b>{counts.mentions.toLocaleString("en-US")}</b></li>
        <li className={`${listRowClass} justify-between rounded-none px-4`}><span className="text-muted">topics</span><b>{counts.categories}</b></li>
        <li className={`${listRowClass} justify-between rounded-none px-4`}><span className="text-muted">playlists</span><b>{counts.playlists}</b></li>
      </ul>
      <p className="mt-6 text-sm text-muted">Matcha TV is not affiliated with or endorsed by YouTube, Google, Hacker News, Y Combinator, Netflix, the makers of Grok Bot and Grok Build, or any creator shown.</p>
    </article>
  );
}
