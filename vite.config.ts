import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: {
      ignored: ["**/OneUEH.App/bin/**", "**/OneUEH.App/obj/**", "**/OneUEH.Core/bin/**", "**/OneUEH.Core/obj/**", "**/OneUEH.Tests/bin/**", "**/OneUEH.Tests/obj/**"],
    },
  },
  build: {
    target: ["es2021", "chrome105"],
    minify: "esbuild",
    sourcemap: false,
  },
});
