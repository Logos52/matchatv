import type { MetadataRoute } from "next";

import { to } from "@/lib/route";
import { shelf } from "@/lib/shelf";
import { SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const { sections, channels, videos } = shelf();
  const paths = [to.home, to.about, ...sections.map((section) => to.section(section.id)), ...Object.keys(channels).map(to.channel), ...Object.keys(videos).map(to.watch)];
  return paths.map((path) => ({ url: `${SITE}${path}` }));
}
