import type { NextConfig } from "next";

// What a page may load. Pictures come from YouTube, and so does the player, in a frame of its own.
const policy = [
  "default-src 'self'",
  // Next.js puts small scripts in the page itself.
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://i.ytimg.com https://yt3.ggpht.com https://yt3.googleusercontent.com",
  "frame-src https://www.youtube-nocookie.com",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The server reads these from disk, so a host that ships only what the code imports has to be told.
  outputFileTracingIncludes: {
    "/*": ["./channel-list/channels.md", "./data/matcha/*.json", "./data/matcha/moments/*.json", "./data/matcha/notes/*.md", "./data/catalog/index.json", "./data/catalog/taxonomy.json", "./data/catalog/playlists.json", "./data/catalog/shards/*.json"],
  },
  async headers() {
    if (process.env.NODE_ENV !== "production") return [];
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: policy },
          { key: "X-Content-Type-Options", value: "nosniff" },
          // YouTube's player asks which site it is on. Without this it shows an error.
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
