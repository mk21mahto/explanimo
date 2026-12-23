import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

// The project root is two folders up, because all the code shares one repository.
const root = path.join(import.meta.dirname, "../..");

// Next.js only looks for .env.local in its own folder, but ours sits in the project root.
const envFile = path.join(root, ".env.local");
if (existsSync(envFile)) process.loadEnvFile(envFile);

const nextConfig: NextConfig = {
  turbopack: { root },
  // Keeps the development badge away from the account mark.
  devIndicators: { position: "bottom-right" },
};

export default nextConfig;
