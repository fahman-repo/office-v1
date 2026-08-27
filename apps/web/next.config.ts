import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@office/db"],
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;
