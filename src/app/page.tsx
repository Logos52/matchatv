import { MatchaHome } from "@/components/matcha/home";
import { START_VIEW } from "@/lib/matcha/views";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: PageProps<"/">) {
  return <MatchaHome view={START_VIEW} search={await searchParams} />;
}
