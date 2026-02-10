import { build } from "esbuild";

await build({
  entryPoints: ["src/renderer/index.jsx"],
  bundle: true,
  outfile: "dist/renderer/bundle.js",
  format: "iife",
  platform: "browser",
  sourcemap: "inline",
  target: ["chrome120"],
  jsx: "automatic",
  logLevel: "info",
});
