import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { App } from "@/components/app";
import { addressOf, sectionAt } from "@/lib/derive";
import { getFirst } from "@/lib/first";
import { LIST_NAMES, to } from "@/lib/route";
import { shelf } from "@/lib/shelf";

// One page draws every address, so moving around never reloads the player. Pages are made once and
// again after six hours, which is when new uploads are asked for.
export const revalidate = 21600;

export function generateStaticParams() {
  const paths = [to.home, to.about, to.sections, to.next, ...(["new", "later", "saved", "notes", "watched"] as const).map(to.list), ...shelf().sections.flatMap((section) => [section, ...(section.parts ?? [])]).flatMap((section) => [addressOf(section), addressOf(section, "channels")])];
  return paths.map((path) => ({ path: path.split("/").filter(Boolean) }));
}

const load = cache(async (params: Promise<{ path?: string[] }>) => {
  const { path = [] } = await params;
  return getFirst(`/${path.join("/")}`);
});

export async function generateMetadata({ params }: PageProps<"/[[...path]]">): Promise<Metadata> {
  const first = await load(params);
  if (!first) return {};
  const { route, path } = first;
  const page = (title: string, description?: string, image = "/opengraph-image"): Metadata => ({
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: "Matcha TV", title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  });
  if (route.page === "section") {
    const section = sectionAt(first.shelf.sections, route.id, route.part)!;
    return page(section.name, `${section.about}. ${section.of ? `${section.count} videos picked by hand` : `${section.channels.length} YouTube channels`}.`);
  }
  if (route.page === "channel") {
    const channel = first.shelf.channels[route.id];
    return channel ? page(channel.name, channel.about) : page("Channel");
  }
  if (route.page === "watch") {
    const video = first.shelf.videos[route.vid] ?? first.detail?.video;
    return page(video?.t ?? "Watch", video?.w ?? first.detail?.about, `https://i.ytimg.com/vi/${route.vid}/hqdefault.jpg`);
  }
  if (route.page === "about") return page("About");
  // The rest is one person's own, or the same as another page.
  if (route.page === "list") return { ...page(LIST_NAMES[route.id]), robots: { index: route.id === "new" } };
  if (route.page === "sections" || route.page === "next") return { ...page(route.page === "next" ? "Up next" : "Sections"), robots: { index: false } };
  return { alternates: { canonical: "/" } };
}

export default async function Page({ params }: PageProps<"/[[...path]]">) {
  const first = await load(params);
  if (!first) notFound();
  const { path, shelf: part, extra, detail, day } = first;
  return <App first={{ path, shelf: part, extra, detail, day }} />;
}
