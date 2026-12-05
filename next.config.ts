import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // These were pages of their own in HTube. They are views of the home now. Old links and bookmarks
  // land on the view that took their place; the query (a filter, a tab) is passed along.
  async redirects() {
    return [
      { source: "/browse", destination: "/v/feed", permanent: false },
      { source: "/trending", destination: "/v/trending", permanent: false },
      { source: "/subscriptions", destination: "/v/subscriptions", permanent: false },
      { source: "/categories", destination: "/v/topics", permanent: false },
      { source: "/playlists", destination: "/v/playlists", permanent: false },
      // What YouTube calls a channel is a creator here. A network is the thing that works like a TV channel.
      { source: "/channel/:slug", destination: "/creator/:slug", permanent: false },
    ];
  },
};

export default nextConfig;
