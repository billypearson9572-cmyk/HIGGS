import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Product photos are uploaded to Shopify and served from its CDN.
    remotePatterns: [{ protocol: "https", hostname: "cdn.shopify.com" }],
  },
};

export default nextConfig;
