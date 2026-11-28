/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import { forgeEndpoints } from "./forge/vite-plugin";

// The site is served by Cloudflare Pages with no build step, so the build is written straight
// into /banners at the repository root, which is the URL the portfolio links to.
// A relative base keeps the same build working at any path.
export default defineConfig({
  base: "./",
  // forge.html is a dev-only tool; the build only bundles index.html.
  plugins: [forgeEndpoints("public")],
  server: { port: 5188, strictPort: true },
  build: { outDir: "../../banners", emptyOutDir: true, target: "es2023", assetsDir: "build" },
  test: { environment: "node", include: ["test/**/*.test.ts"] },
});
