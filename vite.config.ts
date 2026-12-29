import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({mode}) => ({
  plugins: [react()],
  base: "./",
  build: mode === "portable" ? {
    outDir: "dist/portable",
    modulePreload: false,
    rolldownOptions: { output: { codeSplitting: false } },
  } : {},
}));
