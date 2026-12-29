import { getSheet } from "@/lib/first";
import { parse } from "@/lib/route";

/** The videos of a topic, a series or a search. The address is the page's own, after /api/sheet. */
export async function GET(request: Request, { params }: RouteContext<"/api/sheet/[...path]">) {
  const { path } = await params;
  const route = parse(`/${path.map(encodeURIComponent).join("/")}${new URL(request.url).search}`);
  const found = route && (await getSheet(route));
  if (!found) return Response.json({}, { status: 404 });
  return Response.json(found, { headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
