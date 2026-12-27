import { find } from "@/lib/first";

export function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q") ?? "";
  return Response.json(find(query), { headers: { "Cache-Control": "public, max-age=300, s-maxage=86400" } });
}
