import { defineConfig } from "vite";
export default defineConfig(({ mode }) => ({
  base: "./",
  define: { __PREVIEW__: JSON.stringify(mode === "demo") },
  build: {
    outDir: mode === "demo" ? "demo" : "dist",
    assetsInlineLimit: 1000000,
    modulePreload: false,
  },
}));
