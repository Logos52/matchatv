import { otherChannel } from "@/lib/first";

export async function GET(_: Request, { params }: RouteContext<"/api/channel/[id]">) {
  const { id } = await params;
  const found = otherChannel(id);
  if (!found) return Response.json({}, { status: 404 });
  return Response.json(found, { headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
