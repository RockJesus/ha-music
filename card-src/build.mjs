// esbuild 打包：lit 与源码打成单文件 ESM，不依赖 CDN
import { build } from "esbuild";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(fileURLToPath(import.meta.url));
const outfile = path.join(root, "..", "ha-music.js");

await build({
  entryPoints: [path.join(root, "src", "index.js")],
  bundle: true,
  format: "esm",
  target: ["es2020", "chrome100", "safari15"],
  outfile,
  minify: true,
  legalComments: "eof",
  logLevel: "info",
  define: {
    "process.env.NODE_ENV": '"production"',
  },
});

// 产物断言：防止源码改了、bundle 还是旧版本或旧逻辑。
import fs from "node:fs";
const { CARD_VERSION } = await import(path.join(root, "src", "const.js").replace(/\\/g, "/"));
const bundle = fs.readFileSync(outfile, "utf8");
const must = [CARD_VERSION, "#B9B4FF", ".965"];
const missing = must.filter((token) => !bundle.includes(String(token)));
if (missing.length) {
  throw new Error(`bundle 缺少关键标记: ${missing.join(", ")}`);
}
console.log("bundle verified:", outfile);
