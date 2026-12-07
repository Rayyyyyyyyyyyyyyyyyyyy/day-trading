import { mkdtempSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { build } from "vite";
import { dataMiddleware } from "./dataPlugin";

const tmp: string[] = [];
afterEach(() => { tmp.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })); });

function dataDir() {
  const dir = mkdtempSync(join(tmpdir(), "data-"));
  tmp.push(dir);
  mkdirSync(join(dir, "days"));
  writeFileSync(join(dir, "index.json"), JSON.stringify([{ id: "fixture-a" }]));
  writeFileSync(join(dir, "days", "fixture-a.json"), JSON.stringify({ id: "fixture-a", ticks: [] }));
  return dir;
}

function request(handler: ReturnType<typeof dataMiddleware>, url: string) {
  return new Promise<{ status: number; body: string; next: boolean }>((done) => {
    const res = { statusCode: 0, setHeader() {}, end(b?: Buffer | string) { done({ status: res.statusCode, body: String(b ?? ""), next: false }); } };
    handler({ url } as IncomingMessage, res as unknown as ServerResponse, () => done({ status: 0, body: "", next: true }));
  });
}

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [e.name]));
}

describe("data middleware", () => {
  it("serves data files and blocks traversal", async () => {
    const h = dataMiddleware(dataDir());
    const ok = await request(h, "/data/index.json");
    expect(ok.status).toBe(200);
    expect(JSON.parse(ok.body)).toEqual([{ id: "fixture-a" }]);
    expect((await request(h, "/data/days/fixture-a.json")).status).toBe(200);
    expect((await request(h, "/data/../package.json")).status).toBe(404);
    expect((await request(h, "/data/%2e%2e/package.json")).status).toBe(404);
    expect((await request(h, "/data/missing.json")).status).toBe(404);
    expect((await request(h, "/src/ui/main.tsx")).next).toBe(true);
  });

  it("build output has no data", async () => {
    const dir = dataDir();
    const out = mkdtempSync(join(tmpdir(), "dist-"));
    tmp.push(out);
    const prev = process.env.DATA_DIR;
    process.env.DATA_DIR = dir;
    try {
      await build({ logLevel: "silent", build: { outDir: out, emptyOutDir: true } });
    } finally {
      if (prev === undefined) delete process.env.DATA_DIR; else process.env.DATA_DIR = prev;
    }
    const files = walk(out);
    expect(files).toContain("index.html");
    expect(files).not.toContain("index.json");
    expect(files).not.toContain("fixture-a.json");
  }, 60_000);
});
