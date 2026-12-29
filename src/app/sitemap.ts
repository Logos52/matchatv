import type { MetadataRoute } from "next";

import { addressOf } from "@/lib/derive";
import { to } from "@/lib/route";
import { shelf } from "@/lib/shelf";
import { SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const { sections, channels, videos } = shelf();
  const paths = [to.home, to.about, ...sections.flatMap((section) => [section, ...(section.parts ?? [])]).map((section) => addressOf(section)), ...Object.keys(channels).map(to.channel), ...Object.keys(videos).map(to.watch)];
  return paths.map((path) => ({ url: `${SITE}${path}` }));
}
