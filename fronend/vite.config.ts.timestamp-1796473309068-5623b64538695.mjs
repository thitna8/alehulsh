// vite.config.ts
import { defineConfig, loadEnv } from "file:///home/saw/Documents/Alehulish/fronend/node_modules/vite/dist/node/index.js";
import react from "file:///home/saw/Documents/Alehulish/fronend/node_modules/@vitejs/plugin-react/dist/index.js";
import tailwindcss from "file:///home/saw/Documents/Alehulish/fronend/node_modules/@tailwindcss/vite/dist/index.mjs";
import path from "path";
import checker from "file:///home/saw/Documents/Alehulish/fronend/node_modules/vite-plugin-checker/dist/main.js";

// dala-internal-vite-clear-log-plugin.js
import fs from "fs";
function clearLogPlugin() {
  return {
    name: "clear-log-on-build",
    buildStart() {
      fs.writeFileSync("build.log", "");
    }
  };
}

// vite.config.ts
import dns from "node:dns";
var __vite_injected_original_dirname = "/home/saw/Documents/Alehulish/fronend";
dns.setDefaultResultOrder("verbatim");
var vite_config_default = defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiTarget = env.VITE_API_BASE_URL || env.VITE_API_TARGET || "http://localhost:3001";
  const apiProxy = {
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
      }
    }
  };
  return {
    plugins: [
      clearLogPlugin(),
      react(),
      tailwindcss(),
      checker({
        typescript: true
      })
    ],
    server: {
      port: 3e3,
      host: true,
      allowedHosts: true,
      proxy: apiProxy
    },
    preview: {
      port: 3e3,
      host: true,
      allowedHosts: true,
      proxy: apiProxy
    },
    resolve: {
      alias: {
        "@": path.resolve(__vite_injected_original_dirname, "./src")
      }
    },
    build: {
      chunkSizeWarningLimit: 5e3
      // Increases the limit to 5MB
    }
  };
});
export {
  vite_config_default as default
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsidml0ZS5jb25maWcudHMiLCAiZGFsYS1pbnRlcm5hbC12aXRlLWNsZWFyLWxvZy1wbHVnaW4uanMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCIvaG9tZS9zYXcvRG9jdW1lbnRzL0FsZWh1bGlzaC9mcm9uZW5kXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCIvaG9tZS9zYXcvRG9jdW1lbnRzL0FsZWh1bGlzaC9mcm9uZW5kL3ZpdGUuY29uZmlnLnRzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9ob21lL3Nhdy9Eb2N1bWVudHMvQWxlaHVsaXNoL2Zyb25lbmQvdml0ZS5jb25maWcudHNcIjtpbXBvcnQgeyBkZWZpbmVDb25maWcsIGxvYWRFbnYsIHR5cGUgUHJveHlPcHRpb25zIH0gZnJvbSBcInZpdGVcIjtcbmltcG9ydCByZWFjdCBmcm9tIFwiQHZpdGVqcy9wbHVnaW4tcmVhY3RcIjtcbmltcG9ydCB0YWlsd2luZGNzcyBmcm9tIFwiQHRhaWx3aW5kY3NzL3ZpdGVcIjtcbmltcG9ydCBwYXRoIGZyb20gXCJwYXRoXCI7XG5pbXBvcnQgY2hlY2tlciBmcm9tIFwidml0ZS1wbHVnaW4tY2hlY2tlclwiO1xuLy8gQHRzLWV4cGVjdC1lcnJvciAtIE5vIHR5cGUgZGVjbGFyYXRpb25zIGZvciBjdXN0b20gcGx1Z2luXG5pbXBvcnQgY2xlYXJMb2dQbHVnaW4gZnJvbSBcIi4vZGFsYS1pbnRlcm5hbC12aXRlLWNsZWFyLWxvZy1wbHVnaW4uanNcIjtcblxuaW1wb3J0IGRucyBmcm9tIFwibm9kZTpkbnNcIjtcblxuZG5zLnNldERlZmF1bHRSZXN1bHRPcmRlcihcInZlcmJhdGltXCIpO1xuXG4vLyBodHRwczovL3ZpdGUuZGV2L2NvbmZpZy9cbmV4cG9ydCBkZWZhdWx0IGRlZmluZUNvbmZpZygoeyBtb2RlIH0pID0+IHtcbiAgY29uc3QgZW52ID0gbG9hZEVudihtb2RlLCBwcm9jZXNzLmN3ZCgpLCBcIlwiKTtcbiAgY29uc3QgYXBpVGFyZ2V0ID0gZW52LlZJVEVfQVBJX0JBU0VfVVJMIHx8IGVudi5WSVRFX0FQSV9UQVJHRVQgfHwgXCJodHRwOi8vbG9jYWxob3N0OjMwMDFcIjtcblxuICBjb25zdCBhcGlQcm94eTogUmVjb3JkPHN0cmluZywgUHJveHlPcHRpb25zPiA9IHtcbiAgICBcIi9hcGlcIjoge1xuICAgICAgdGFyZ2V0OiBhcGlUYXJnZXQsXG4gICAgICBjaGFuZ2VPcmlnaW46IHRydWUsXG4gICAgICB3czogdHJ1ZSxcbiAgICAgIGNvbmZpZ3VyZTogKHByb3h5KSA9PiB7XG4gICAgICAgIHByb3h5Lm9uKFwicHJveHlSZXNcIiwgKHByb3h5UmVzKSA9PiB7XG4gICAgICAgICAgY29uc3QgY29udGVudFR5cGUgPSBTdHJpbmcocHJveHlSZXMuaGVhZGVyc1tcImNvbnRlbnQtdHlwZVwiXSB8fCBcIlwiKTtcbiAgICAgICAgICBpZiAoY29udGVudFR5cGUuaW5jbHVkZXMoXCJ0ZXh0L2V2ZW50LXN0cmVhbVwiKSkge1xuICAgICAgICAgICAgcHJveHlSZXMuaGVhZGVyc1tcImNhY2hlLWNvbnRyb2xcIl0gPSBcIm5vLWNhY2hlXCI7XG4gICAgICAgICAgICBwcm94eVJlcy5oZWFkZXJzW1wieC1hY2NlbC1idWZmZXJpbmdcIl0gPSBcIm5vXCI7XG4gICAgICAgICAgfVxuICAgICAgICB9KTtcbiAgICAgIH0sXG4gICAgfSxcbiAgfTtcblxuICByZXR1cm4ge1xuICAgIHBsdWdpbnM6IFtcbiAgICAgIGNsZWFyTG9nUGx1Z2luKCksXG4gICAgICByZWFjdCgpLFxuICAgICAgdGFpbHdpbmRjc3MoKSxcbiAgICAgIGNoZWNrZXIoe1xuICAgICAgICB0eXBlc2NyaXB0OiB0cnVlLFxuICAgICAgfSksXG4gICAgXSxcbiAgICBzZXJ2ZXI6IHtcbiAgICAgIHBvcnQ6IDMwMDAsXG4gICAgICBob3N0OiB0cnVlLFxuICAgICAgYWxsb3dlZEhvc3RzOiB0cnVlLFxuICAgICAgcHJveHk6IGFwaVByb3h5LFxuICAgIH0sXG4gICAgcHJldmlldzoge1xuICAgICAgcG9ydDogMzAwMCxcbiAgICAgIGhvc3Q6IHRydWUsXG4gICAgICBhbGxvd2VkSG9zdHM6IHRydWUsXG4gICAgICBwcm94eTogYXBpUHJveHksXG4gICAgfSxcbiAgICByZXNvbHZlOiB7XG4gICAgICBhbGlhczoge1xuICAgICAgICBcIkBcIjogcGF0aC5yZXNvbHZlKF9fZGlybmFtZSwgXCIuL3NyY1wiKSxcbiAgICAgIH0sXG4gICAgfSxcbiAgICBidWlsZDoge1xuICAgICAgY2h1bmtTaXplV2FybmluZ0xpbWl0OiA1MDAwLCAvLyBJbmNyZWFzZXMgdGhlIGxpbWl0IHRvIDVNQlxuICAgIH0sXG4gIH07XG59KTtcbiIsICJjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZGlybmFtZSA9IFwiL2hvbWUvc2F3L0RvY3VtZW50cy9BbGVodWxpc2gvZnJvbmVuZFwiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiL2hvbWUvc2F3L0RvY3VtZW50cy9BbGVodWxpc2gvZnJvbmVuZC9kYWxhLWludGVybmFsLXZpdGUtY2xlYXItbG9nLXBsdWdpbi5qc1wiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9pbXBvcnRfbWV0YV91cmwgPSBcImZpbGU6Ly8vaG9tZS9zYXcvRG9jdW1lbnRzL0FsZWh1bGlzaC9mcm9uZW5kL2RhbGEtaW50ZXJuYWwtdml0ZS1jbGVhci1sb2ctcGx1Z2luLmpzXCI7aW1wb3J0IGZzIGZyb20gXCJmc1wiO1xuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBjbGVhckxvZ1BsdWdpbigpIHtcbiAgcmV0dXJuIHtcbiAgICBuYW1lOiBcImNsZWFyLWxvZy1vbi1idWlsZFwiLFxuICAgIGJ1aWxkU3RhcnQoKSB7XG4gICAgICAvLyBUaGlzIHJ1bnMgb24gZXZlcnkgYnVpbGQgdHJpZ2dlciBpbiB3YXRjaCBtb2RlXG4gICAgICBmcy53cml0ZUZpbGVTeW5jKFwiYnVpbGQubG9nXCIsIFwiXCIpO1xuICAgIH0sXG4gIH07XG59XG4iXSwKICAibWFwcGluZ3MiOiAiO0FBQWlTLFNBQVMsY0FBYyxlQUFrQztBQUMxVixPQUFPLFdBQVc7QUFDbEIsT0FBTyxpQkFBaUI7QUFDeEIsT0FBTyxVQUFVO0FBQ2pCLE9BQU8sYUFBYTs7O0FDSjZULE9BQU8sUUFBUTtBQUVqVixTQUFSLGlCQUFrQztBQUN2QyxTQUFPO0FBQUEsSUFDTCxNQUFNO0FBQUEsSUFDTixhQUFhO0FBRVgsU0FBRyxjQUFjLGFBQWEsRUFBRTtBQUFBLElBQ2xDO0FBQUEsRUFDRjtBQUNGOzs7QURGQSxPQUFPLFNBQVM7QUFSaEIsSUFBTSxtQ0FBbUM7QUFVekMsSUFBSSxzQkFBc0IsVUFBVTtBQUdwQyxJQUFPLHNCQUFRLGFBQWEsQ0FBQyxFQUFFLEtBQUssTUFBTTtBQUN4QyxRQUFNLE1BQU0sUUFBUSxNQUFNLFFBQVEsSUFBSSxHQUFHLEVBQUU7QUFDM0MsUUFBTSxZQUFZLElBQUkscUJBQXFCLElBQUksbUJBQW1CO0FBRWxFLFFBQU0sV0FBeUM7QUFBQSxJQUM3QyxRQUFRO0FBQUEsTUFDTixRQUFRO0FBQUEsTUFDUixjQUFjO0FBQUEsTUFDZCxJQUFJO0FBQUEsTUFDSixXQUFXLENBQUMsVUFBVTtBQUNwQixjQUFNLEdBQUcsWUFBWSxDQUFDLGFBQWE7QUFDakMsZ0JBQU0sY0FBYyxPQUFPLFNBQVMsUUFBUSxjQUFjLEtBQUssRUFBRTtBQUNqRSxjQUFJLFlBQVksU0FBUyxtQkFBbUIsR0FBRztBQUM3QyxxQkFBUyxRQUFRLGVBQWUsSUFBSTtBQUNwQyxxQkFBUyxRQUFRLG1CQUFtQixJQUFJO0FBQUEsVUFDMUM7QUFBQSxRQUNGLENBQUM7QUFBQSxNQUNIO0FBQUEsSUFDRjtBQUFBLEVBQ0Y7QUFFQSxTQUFPO0FBQUEsSUFDTCxTQUFTO0FBQUEsTUFDUCxlQUFlO0FBQUEsTUFDZixNQUFNO0FBQUEsTUFDTixZQUFZO0FBQUEsTUFDWixRQUFRO0FBQUEsUUFDTixZQUFZO0FBQUEsTUFDZCxDQUFDO0FBQUEsSUFDSDtBQUFBLElBQ0EsUUFBUTtBQUFBLE1BQ04sTUFBTTtBQUFBLE1BQ04sTUFBTTtBQUFBLE1BQ04sY0FBYztBQUFBLE1BQ2QsT0FBTztBQUFBLElBQ1Q7QUFBQSxJQUNBLFNBQVM7QUFBQSxNQUNQLE1BQU07QUFBQSxNQUNOLE1BQU07QUFBQSxNQUNOLGNBQWM7QUFBQSxNQUNkLE9BQU87QUFBQSxJQUNUO0FBQUEsSUFDQSxTQUFTO0FBQUEsTUFDUCxPQUFPO0FBQUEsUUFDTCxLQUFLLEtBQUssUUFBUSxrQ0FBVyxPQUFPO0FBQUEsTUFDdEM7QUFBQSxJQUNGO0FBQUEsSUFDQSxPQUFPO0FBQUEsTUFDTCx1QkFBdUI7QUFBQTtBQUFBLElBQ3pCO0FBQUEsRUFDRjtBQUNGLENBQUM7IiwKICAibmFtZXMiOiBbXQp9Cg==
