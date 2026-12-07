import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";

// 只在 dev server 掛上（configureServer），build 不會碰 DATA_DIR。
export function dataMiddleware(dataDir: string) {
  const root = resolve(dataDir);
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = (req.url ?? "").split("?")[0];
    if (!url.startsWith("/data/")) return next();
    let rel: string;
    try { rel = decodeURIComponent(url.slice("/data/".length)); } catch { rel = ""; }
    const file = resolve(root, rel);
    if (!rel || !file.startsWith(root + sep)) return notFound(res);
    try {
      const body = await readFile(file);
      res.statusCode = 200;
      res.setHeader("Content-Type", file.endsWith(".json") ? "application/json" : "application/octet-stream");
      res.end(body);
    } catch {
      notFound(res);
    }
  };
}

function notFound(res: ServerResponse) {
  res.statusCode = 404;
  res.end("not found");
}

export function dataPlugin(dataDir = process.env.DATA_DIR || "data"): Plugin {
  return { name: "local-data", apply: "serve", configureServer: (server) => { server.middlewares.use(dataMiddleware(dataDir)); } };
}
