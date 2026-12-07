import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  nitro: process.env["VERCEL"] ? { preset: "vercel" } : true,
  tanstackStart: {
    spa: {
      enabled: true,
      prerender: {
        enabled: false,
      },
    },
    server: {
      entry: "server",
    },
  },
});
