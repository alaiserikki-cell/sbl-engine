import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // /r/{code} is served by the same function as /api/links, so registrations,
  // redirects and click counts share one in-memory store on Vercel.
  rewrites() {
    return [{ source: "/r/:code", destination: "/api/links?r=:code" }];
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
