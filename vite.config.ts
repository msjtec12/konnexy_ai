import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ command }) => {
  const isVercel = process.env["VERCEL"] === "1" || process.env["NITRO_PRESET"] === "vercel";

  return {
    server: {
      port: 3000,
    },
    resolve: {
      tsconfigPaths: true,
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
    plugins: [
      tailwindcss(),
      tanstackStart({
        server: { entry: "server" },
        importProtection: {
          behavior: "error",
          client: {
            files: ["**/server/**", "**/*.server.ts"],
            specifiers: ["server-only"],
          },
        },
      }),
      ...(command === "build"
        ? [
            nitro({
              ...(isVercel ? { preset: "vercel" } : {}),
            }),
          ]
        : []),
      viteReact(),
      VitePWA({
        strategies: "generateSW",
        outDir: isVercel ? ".vercel/output/static" : ".output/public",
        filename: "sw.js",
        registerType: "autoUpdate",
        injectRegister: null,
        manifest: false,
        devOptions: { enabled: false },
        workbox: {
          navigateFallback: null,
          globDirectory: isVercel ? ".vercel/output/static" : ".output/public",
          globPatterns: ["**/*.{js,css,png,ico}"],
          globIgnores: ["**/*.html"],
          // Private pages, reports, data and auth always use the network.
          runtimeCaching: [],
        },
      }),
    ],
  };
});
