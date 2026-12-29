import { getAny } from "@/lib/first";

/** Title and channel of any video on YouTube, for someone who pasted its link. */
export async function GET(_: Request, { params }: RouteContext<"/api/any/[vid]">) {
  const { vid } = await params;
  const found = await getAny(vid);
  if (!found) return Response.json({}, { status: 404 });
  return Response.json(found, { headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
