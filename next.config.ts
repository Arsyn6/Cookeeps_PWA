import type { NextConfig } from "next";
// next-pwa does not provide TypeScript declarations.
// @ts-expect-error -- the package is JavaScript-only.
import withPWAInit from "next-pwa";

const withPWA = withPWAInit({
  dest: "public",
  swSrc: "workers/index.js", 
  register: false,             // manual from PWARegister.tsx
  skipWaiting: true,
});

const nextConfig: NextConfig = {
  /* config options here */
};

export default withPWA(nextConfig);

