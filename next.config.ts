import type { NextConfig } from "next";
import createMDX from "@next/mdx";

const nextConfig: NextConfig = {
    pageExtensions: ["js", "jsx", "md", "mdx", "ts", "tsx"],
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.md": {
        loaders: ["@mdx-js/loader"],
        as: "*.js",
      },
      "*.mdx": {
        loaders: ["@mdx-js/loader"],
        as: "*.js",
      },
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  redirects: () => [
    {
      source: '/login',
      destination: '/auth/login',
      permanent: true,
    },
    {
      source: '/auth',
      destination: '/auth/login',
      permanent: true,
    },
  ]
};

const withMDX = createMDX();

export default withMDX(nextConfig);
