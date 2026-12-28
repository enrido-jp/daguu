// Runs every calculation test and prints a short report.  node test/run.mjs
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TESTS = ["dagsim", "dagcont", "dagquest", "dagplan", "papers", "problems"];
let failed = 0;
for (const t of TESTS) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(HERE, t + (t === "problems" ? ".mjs" : ".js"))], {
    encoding: "utf8",
  });
  const ok = r.status === 0;
  console.log(`${ok ? "ok  " : "FAIL"} ${t} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  if (!ok) {
    failed++;
    console.log(r.stdout.split("\n").slice(-40).join("\n") + r.stderr);
  }
}
process.exit(failed ? 1 : 0);
