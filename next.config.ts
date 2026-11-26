import type { NextConfig } from "next";

// cacheComponents is intentionally OFF: every screen is a client component that
// reads "today" and localStorage, which Cache Components prerendering forbids.
const nextConfig: NextConfig = {
  poweredByHeader: false,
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
