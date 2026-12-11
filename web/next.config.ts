import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // The app is being opened at 127.0.0.1:3000 during local development.
  // Allow that origin for Next dev resources and server actions.
  allowedDevOrigins: ["127.0.0.1"],
  /* config options here */
  cacheComponents: true,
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
