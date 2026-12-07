import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { nitro } from "nitro/vite";

export default defineConfig({
  nitro: process.env["VERCEL"] ? false : true,

  plugins: process.env["VERCEL"] ? [nitro({ preset: "vercel" })] : [],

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
