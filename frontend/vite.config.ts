import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { viteSingleFile } from "vite-plugin-singlefile";

const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

// Mode « single » : toute l'application dans un seul fichier HTML (démo à partager).
export default defineConfig(({ mode }) => ({
  base: "./",
  define: { __VERSION__: JSON.stringify(version) },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: { host: "127.0.0.1", port: 5173, strictPort: true, proxy: { "/api": "http://127.0.0.1:8765" } },
  plugins: [
    react(),
    tailwindcss(),
    mode === "single"
      ? viteSingleFile()
      : VitePWA({
          registerType: "autoUpdate",
          injectRegister: "script-defer",
          workbox: { navigateFallbackDenylist: [/^\/api/], globPatterns: ["**/*.{js,css,html,svg,png,woff2}"] },
          manifest: {
            name: "Manager Hub",
            short_name: "Manager Hub",
            description: "L'organisation quotidienne d'un manager de proximité.",
            lang: "fr",
            display: "standalone",
            background_color: "#ffffff",
            theme_color: "#1b3fd6",
            icons: [
              { src: "icon-192.png", sizes: "192x192", type: "image/png" },
              { src: "icon-512.png", sizes: "512x512", type: "image/png" },
              { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
            ],
          },
        }),
  ],
}));
