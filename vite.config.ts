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
        name: "Riyaz — Typing Practice for Government Exams",
        short_name: "Riyaz",
        description:
          "Daily typing practice for Delhi Police HCM, SSC CHSL, SSC CGL DEST and RRB NTPC.",
        start_url: "./",
        display: "standalone",
        background_color: "#0a0b17",
        theme_color: "#0a0b17",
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
