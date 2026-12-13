import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import { claudeDev } from "./tools/claude-dev.ts";

// Tauri expects a fixed port and should not have the screen cleared.
export default defineConfig({
  plugins: [react(), tailwindcss(), claudeDev()],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  clearScreen: false,
  // Packages the app only loads on demand. Listing them makes the dev server prepare them at
  // startup; otherwise it can find them on first use and reload the window mid-import.
  optimizeDeps: {
    include: ["@tauri-apps/api/core", "@tauri-apps/plugin-sql", "sql.js"],
  },
  server: {
    port: 1420,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**"] },
  },
  build: {
    target: "es2022",
  },
});
