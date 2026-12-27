import { getExtra } from "@/lib/extra";
import { shelf } from "@/lib/shelf";

// Lengths, channel pictures and new uploads from YouTube, asked for again every six hours.
export const dynamic = "force-static";
export const revalidate = 21600;
export const maxDuration = 60;

export const GET = async () => Response.json(await getExtra(shelf()));
