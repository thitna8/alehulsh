import { defineConfig, loadEnv, type ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import checker from "vite-plugin-checker";
// @ts-expect-error - No type declarations for custom plugin
import clearLogPlugin from "./dala-internal-vite-clear-log-plugin.js";

import dns from "node:dns";

dns.setDefaultResultOrder("verbatim");

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiTarget = env.VITE_API_BASE_URL || env.VITE_API_TARGET || "http://localhost:3001";

  const apiProxy: Record<string, ProxyOptions> = {
    "/api": {
      target: apiTarget,
      changeOrigin: true,
      ws: true,
      configure: (proxy) => {
        proxy.on("proxyRes", (proxyRes) => {
          const contentType = String(proxyRes.headers["content-type"] || "");
          if (contentType.includes("text/event-stream")) {
            proxyRes.headers["cache-control"] = "no-cache";
            proxyRes.headers["x-accel-buffering"] = "no";
          }
        });
      },
    },
  };

  return {
    plugins: [
      clearLogPlugin(),
      react(),
      tailwindcss(),
      checker({
        typescript: true,
      }),
    ],
    server: {
      port: 3000,
      host: true,
      allowedHosts: true,
      proxy: apiProxy,
    },
    preview: {
      port: 3000,
      host: true,
      allowedHosts: true,
      proxy: apiProxy,
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      chunkSizeWarningLimit: 5000, // Increases the limit to 5MB
    },
  };
});
