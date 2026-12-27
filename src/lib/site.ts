/** The site's address: set by hand, or the one Vercel gives it. */
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/+$/, "");

export const ABOUT = "A quiet way to watch YouTube: channels sorted into sections, a line on why each video is worth your time, and notes that keep their moment.";
