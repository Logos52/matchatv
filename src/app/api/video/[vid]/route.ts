import { getTold } from "@/lib/extra";
import { getDetail } from "@/lib/first";

export async function GET(_: Request, { params }: RouteContext<"/api/video/[vid]">) {
  const { vid } = await params;
  const detail = await getDetail(vid);
  if (!detail) return Response.json({}, { status: 404 });
  return Response.json({ ...detail, ...(await getTold(vid)) }, { headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
