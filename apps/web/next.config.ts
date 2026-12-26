import { existsSync } from "node:fs";
import { networkInterfaces } from "node:os";
import path from "node:path";
import type { NextConfig } from "next";

// The project root is two folders up, because all the code shares one repository.
const root = path.join(import.meta.dirname, "../..");

// Next.js only looks for .env.local in its own folder, but ours sits in the project root.
const envFile = path.join(root, ".env.local");
if (existsSync(envFile)) process.loadEnvFile(envFile);
// Built code no longer knows the folder it came from, so it is told where videos and sounds are kept.
process.env.EXPLANIMO_DATA ||= path.join(root, "data");

const nextConfig: NextConfig = {
  turbopack: { root },
  // The shared code is TypeScript, so Next.js has to build it too.
  transpilePackages: ["@explanimo/shared", "@explanimo/services", "@explanimo/motion"],
  // The development badge would cover buttons on a phone. Errors are still shown.
  devIndicators: false,
  // Lets a phone on the same Wi-Fi open the development app at this computer's address.
  allowedDevOrigins: Object.values(networkInterfaces()).flatMap((list) =>
    (list ?? []).filter((item) => item.family === "IPv4" && !item.internal).map((item) => item.address)),
};

export default nextConfig;
