import { execSync } from "node:child_process";
import type { NextConfig } from "next";

/* The commit this build came from, shown on the debug screen (press `). */
function commit() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execSync("git rev-parse --short HEAD").toString().trim();
  } catch {
    return "local";
  }
}

const nextConfig: NextConfig = {
  output: "export",
  // Every route becomes route/index.html, which GitHub Pages serves without guessing.
  trailingSlash: true,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BUILD: commit() },
};

export default nextConfig;
