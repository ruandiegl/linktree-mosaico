import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve("src") } },
  build: {
    outDir: "dist/web",
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id))
            return "react-runtime";
          if (
            /[\\/]node_modules[\\/](@radix-ui|radix-ui|@floating-ui)[\\/]/.test(
              id,
            )
          )
            return "radix-components";
        },
      },
    },
  },
  server: {
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/.local/**",
        "**/server/**",
        "**/scripts/**",
        "**/tests/**",
        "**/prisma/**",
        "**/Plans/**",
      ],
    },
    proxy: { "/api": "http://127.0.0.1:4310" },
  },
});
