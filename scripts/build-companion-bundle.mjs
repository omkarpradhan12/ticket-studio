import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const stripModuleQueryPlugin = {
  name: "strip-module-query",
  setup(build) {
    build.onResolve({ filter: /\?/ }, args => {
      const clean = args.path.split("?")[0];
      if (clean.startsWith(".") || clean.startsWith("/")) {
        return { path: path.resolve(args.resolveDir, clean) };
      }
      return undefined;
    });
  }
};

await esbuild.build({
  entryPoints: [path.join(root, "js", "companion.js")],
  outfile: path.join(root, "js", "companion.bundle.js"),
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  charset: "utf8",
  logLevel: "info",
  plugins: [stripModuleQueryPlugin]
});
