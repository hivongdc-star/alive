import { defineConfig } from "electron-vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  main: { entry: "src-electron/main/index.ts" },
  preload: { input: { index: path.join(__dirname, "src-electron/preload/index.ts") } },
  renderer: {
    resolve: { alias: { "@": path.join(__dirname, "src") } },
    plugins: [react()]
  }
});
