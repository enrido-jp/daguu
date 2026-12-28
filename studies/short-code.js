// Checks the short program printed in the Zenn article against brute force and against src/dagsim.js.
//   node studies/short-code.js <article.md>
const fs = require("fs"),
  D = require("../src/dagsim.js");
const code = [...fs.readFileSync(process.argv[2], "utf8").matchAll(/```js\n([\s\S]*?)```/g)].map((m) => m[1]);
const lib = new Function(code.slice(0, 5).join("\n") + "\nreturn { isValid, adjustmentSet };")();
const rng = (s) => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const r = rng(4),
  N = 4000;
let subsets = 0,
  wrong = 0,
  exist = 0,
  cuts = 0,
  lost = 0,
  none = 0;
for (let i = 0; i < N; i++) {
  // 4 to 8 variables in a fixed time order; each allowed arrow is drawn with one probability per diagram (0.2 to 0.9);
  // every other variable is unmeasured with probability 0.25; exposure -> outcome is always drawn
  const n = 4 + Math.floor(r() * 5),
    p = 0.2 + 0.7 * r(),
    a = Math.floor(r() * (n - 1)),
    b = a + 1 + Math.floor(r() * (n - a - 1)),
    order = [...Array(n)].map((_, k) => (k === a ? "x" : k === b ? "y" : "v" + k)),
    hidden = order.filter((v) => v[0] === "v" && r() < 0.25),
    edges = [];
  order.forEach((s, j) => order.slice(j + 1).forEach((t) => (r() < p || s + t === "xy") && edges.push(`${s}>${t}`)));
  const m = {
      nodes: order.map((id) => ({
        id,
        name: id,
        role: id === "x" || id === "y" ? id : hidden.includes(id) ? "u" : "m",
      })),
      edges: edges.map((e) => ({ a: e.split(">")[0], b: e.split(">")[1], w: 0.05 })),
    },
    ob = order.filter((v) => v[0] === "v" && !hidden.includes(v));
  let any = false;
  for (let k = 0; k < 1 << ob.length; k++) {
    const Z = ob.filter((_, j) => (k >> j) & 1),
      ok = D.check(m, Z).ok;
    subsets++;
    any ||= ok;
    if (ok !== lib.isValid(edges, Z)) wrong++;
    if (ok)
      for (const e of edges) {
        cuts++;
        if (
          !lib.isValid(
            edges.filter((q) => q !== e),
            Z,
          )
        )
          lost++;
      }
  }
  const Z = lib.adjustmentSet(order, hidden, edges);
  if ((Z !== null) !== any || (Z && !D.check(m, Z).ok)) exist++;
  if (!any) none++;
}
console.log(
  `diagrams ${N} (no valid set in ${none}), candidate sets ${subsets}: judged differently ${wrong}, existence differs ${exist}`,
);
console.log(`arrows removed ${cuts}: valid sets lost ${lost}`);
if (wrong || exist || lost) process.exit(1);
