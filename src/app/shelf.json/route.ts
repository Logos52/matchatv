import { shelf } from "@/lib/shelf";

// The whole shelf, once per visit. It only changes when the site does.
export const dynamic = "force-static";

export const GET = () => Response.json(shelf());
