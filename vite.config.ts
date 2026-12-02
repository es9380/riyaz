import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import path from "path";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "TypeSetu — Typing Practice for Government Exams",
        short_name: "TypeSetu",
        description:
          "Daily typing practice for Delhi Police HCM, SSC CHSL, SSC CGL DEST and RRB NTPC.",
        start_url: "./",
        display: "standalone",
        background_color: "#0A1511",
        theme_color: "#0A1511",
        icons: [
          {
            src: "icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any",
          },
        ],
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        navigateFallback: null,
        globPatterns: ["**/*.{js,css,svg,woff2}"],
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === "navigate",
            handler: "NetworkFirst",
            options: {
              cacheName: "riyaz-pages",
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      "core/": path.resolve(__dirname, "src/legacy/core") + "/",
      "data/": path.resolve(__dirname, "src/legacy/data") + "/",
      "@": path.resolve(__dirname, "src"),
    },
  },
  base: "./",
});
