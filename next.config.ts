import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Strict Mode remounts effects in development, which would drop the Room socket
  // and close the Room, since any disconnect counts as leaving.
  reactStrictMode: false,
};

export default nextConfig;
