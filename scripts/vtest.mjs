// Verify-command runner: `node scripts/vtest.mjs <path> "<test name>"`.
// Vitest exits 0 when -t matches no test; this exits 0 only if at least one test ran and none failed.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [path, name] = process.argv.slice(2);
const bin = "node_modules/.bin/vitest";
if (!path || !name) { console.error("usage: node scripts/vtest.mjs <path> \"<test name>\""); process.exit(2); }
if (!existsSync(bin)) { console.error(`${bin} missing: run npm ci first`); process.exit(1); }

const dir = mkdtempSync(join(tmpdir(), "vtest-"));
const out = join(dir, "report.json");
const r = spawnSync(bin, ["run", path, "-t", name, "--reporter=json", `--outputFile=${out}`], { encoding: "utf8" });
let report;
try { report = JSON.parse(readFileSync(out, "utf8")); } catch { console.error(r.stdout, r.stderr); process.exit(1); }
finally { rmSync(dir, { recursive: true, force: true }); }
const { numPassedTests: passed, numFailedTests: failed } = report;
console.log(`${path} -t "${name}": ${passed} passed, ${failed} failed`);
if (failed > 0 || passed === 0) {
  if (passed === 0 && failed === 0) console.error(`no test named like "${name}" in ${path}: write it first`);
  process.exit(1);
}
