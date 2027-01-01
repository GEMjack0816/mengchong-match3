import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({mode}) => ({
  plugins: [react()],
  base: "./",
  build: mode === "portable" ? {
    outDir: "dist/portable",
    assetsInlineLimit: 1024 * 1024,
    modulePreload: false,
    rolldownOptions: { output: { codeSplitting: false } },
  } : {},
}));
