import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MatchaHome } from "@/components/matcha/home";
import { VIEWS, isView } from "@/lib/matcha/views";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/v/[view]">): Promise<Metadata> {
  const { view } = await params;
  return { title: VIEWS.find((item) => item.id === view)?.label ?? "Not found" };
}

export default async function ViewPage({ params, searchParams }: PageProps<"/v/[view]">) {
  const { view } = await params;
  if (!isView(view)) notFound();
  return <MatchaHome view={view} search={await searchParams} />;
}
