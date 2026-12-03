import type { NextConfig } from "next";

const projectRoot = process.cwd();
const isolatedDistDirectory = process.env.EMBER_E2E_DIST_DIR;
const demoDistDirectory = process.env.EMBER_DEMO_DIST_DIR === ".next-demo" && process.env.NODE_ENV !== "production"
  ? process.env.EMBER_DEMO_DIST_DIR
  : undefined;

const nextConfig: NextConfig = {
  outputFileTracingRoot: projectRoot,
  turbopack: { root: projectRoot },
  ...(isolatedDistDirectory && /^\.next-e2e-[0-9a-f-]{36}$/i.test(isolatedDistDirectory)
    ? { distDir: isolatedDistDirectory }
    : demoDistDirectory ? { distDir: demoDistDirectory } : {}),
};

export default nextConfig;
