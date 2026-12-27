import type { ElectrobunConfig } from "electrobun";

// Compile the native experiment separately. Never put its entry point or
// Dawn runtime in the playable desktop package by accident.
const native = process.env.SOULS_NATIVE_TEST === "1";
export default {
  app: native
    ? { name: "SoulsGPU", identifier: "community.blacksouls.gputest", version: "0.1.0" }
    : { name: "SoulsDesktop", identifier: "community.blacksouls.desktop", version: "0.1.0" },
  build: {
    mainProcess: "bun",
    bun: { entrypoint: native ? "native/main.ts" : "main.ts" },
    ...(native && { views: { compare: { entrypoint: "native/compare.js" } } }),
    linux: {
      bundleCEF: !native, defaultRenderer: native ? "native" : "cef", bundleWGPU: false,
      // The Linux CEF defaults otherwise prevent the game creating WebGL2.
      chromiumFlags: { "disable-gpu": false, "disable-gpu-compositing": false, "enable-webgl": true },
    },
    win: { icon: "../launcher/Assets/app-icon.ico", bundleCEF: false, bundleWGPU: native, defaultRenderer: "native" },
  },
  runtime: { exitOnLastWindowClosed: true },
} satisfies ElectrobunConfig;
