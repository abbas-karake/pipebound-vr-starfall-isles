import { defineConfig } from "vite";

export default defineConfig({
  base: process.env.VITE_BASE_PATH || "/",
  build: {
    // Rapier's compatibility WASM bundle is intentionally kept as one lazy runtime dependency.
    chunkSizeWarningLimit: 3000,
  },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
