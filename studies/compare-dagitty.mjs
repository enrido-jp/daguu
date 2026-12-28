// Compares minimal adjustment sets with DAGitty on random diagrams. Opens https://dagitty.net in a browser and runs its code there.
//   node studies/compare-dagitty.mjs        (BROWSER_CHANNEL=msedge to use an installed browser)
import { createRequire } from "node:module";
import { chromium } from "playwright";
const D = createRequire(import.meta.url)("../src/dagsim.js");
const rng = (s) => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const r = rng(20261228),
  cases = [];
for (let i = 0; i < 1000; i++) {
  // 4 to 9 variables; one arrow probability per diagram (0.2 to 0.9); 25% of the other variables are unmeasured
  const n = 4 + Math.floor(r() * 6),
    p = 0.2 + 0.7 * r();
  let a = Math.floor(r() * n),
    b = Math.floor(r() * n);
  while (a === b) b = Math.floor(r() * n);
  if (a > b) [a, b] = [b, a];
  const nodes = [...Array(n)].map((_, k) => {
    const id = k === a ? "x" : k === b ? "y" : "v" + k,
      role = k === a || k === b ? id : r() < 0.25 ? "u" : "m";
    return { id, name: id, role, x: k * 60, y: k * 50, base: 0.5 };
  });
  const edges = [];
  for (let s = 0; s < n; s++)
    for (let t = s + 1; t < n; t++)
      if (r() < p || (s === a && t === b)) edges.push({ a: nodes[s].id, b: nodes[t].id, w: 0.05 });
  const m = { nodes, edges };
  cases.push({
    code: D.toDagitty(m, []),
    sets: D.minimalSets(m, 99)
      .map((z) => [...z].sort().join())
      .sort(),
  });
}
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL }),
  page = await browser.newPage();
await page.goto("https://dagitty.net/dags.html");
await page.waitForFunction("typeof GraphAnalyzer === 'object' && typeof GraphParser === 'object'");
const theirs = await page.evaluate(
  (codes) =>
    codes.map((c) =>
      GraphAnalyzer.listMsasTotalEffect(GraphParser.parseGuess(c))
        .map((z) =>
          z
            .map((v) => v.id)
            .sort()
            .join(),
        )
        .sort(),
    ),
  cases.map((c) => c.code),
);
await browser.close();
const same = cases.filter((c, i) => c.sets.join("|") === theirs[i].join("|") && c.sets.length === theirs[i].length);
console.log(
  `${same.length} of ${cases.length} identical; ${cases.filter((c) => c.sets.length).length} have a valid set`,
);
if (same.length < cases.length) process.exit(1);
