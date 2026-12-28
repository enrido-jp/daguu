// The problem checker must accept every problem in problems/ and reject broken ones.
import { createRequire } from "node:module";
import { checkAnswer, checkShape, readAll, short } from "../scripts/problems.mjs";

const D = createRequire(import.meta.url)("../src/dagsim.js");
let failed = 0;
const ck = (ok, msg) => {
  if (!ok) {
    failed++;
    console.log("FAIL", msg);
  }
};
const files = Object.fromEntries(readAll().map(([f, t]) => [f, JSON.parse(t)]));
for (const [f, p] of Object.entries(files)) {
  const e = checkShape(p);
  ck(!e.length, `${f}: ${e}`);
  if (!e.length) ck(!checkAnswer(p, D).length, `${f}: ${checkAnswer(p, D)}`);
  for (const lang of ["ja", "en"]) ck(!/undefined/.test(JSON.stringify(short(p, lang))), `${f}: ${lang} text`);
}

const infer = files["infer-02-collider.json"];
const read = files["read-01-severity.json"];
const edit = (p, f) => {
  const q = structuredClone(p);
  f(q);
  return q;
};
// [what is wrong, problem, part of the expected message]
const broken = [
  ["wrong answer", edit(infer, (p) => (p.expected.minimalSets = [[]])), "the graph gives"],
  ["claims no answer", edit(read, (p) => (p.expected.minimalSets = [])), "the graph gives"],
  ["markup in a text", edit(read, (p) => (p.title.en = "<img src=x>")), "no < >"],
  ["markup in a name", edit(read, (p) => (p.nodes[0].name.en = "a<b")), "no < >"],
  ["arrow back in time", edit(infer, (p) => p.edges.push({ from: "z", to: "w", effect: 0.1 })), "later stage"],
  ["cycle", edit(read, (p) => p.edges.push({ from: "y", to: "c", effect: 0.1 })), "cycle"],
  [
    "probability above 1",
    edit(infer, (p) => (p.nodes[0].base = 0.99) && p.edges.push({ from: "w", to: "z", effect: 0.9 })),
    "probabilities",
  ],
  ["real data without a source", edit(read, (p) => (p.fictional = false)), "source"],
  ["other licence", edit(read, (p) => (p.license = "CC-BY-NC-4.0")), "license"],
  ["unknown role", edit(read, (p) => (p.nodes[0].role = "confounder")), "unknown role"],
  ["unknown key", edit(read, (p) => (p.sorces = [])), "unknown key"],
  ["missing key", edit(read, (p) => delete p.hint), "missing"],
  [
    "ambiguous direction",
    edit(read, (p) => p.edges.forEach((d) => d.from === "c" && (d.effect *= 0.33))),
    "about the same",
  ],
  ["not an object", null, "one JSON object"],
];
for (const [what, p, msg] of broken) {
  const e = checkShape(p);
  const all = e.length ? e : checkAnswer(p, D);
  ck(all.join().includes(msg), `${what} should be rejected, got: ${all}`);
}
ck(!checkShape(edit(read, (p) => delete p.title.ja)).length, "one language is enough");
ck(
  short(
    edit(read, (p) => delete p.title.ja),
    "ja",
  ).t === read.title.en,
  "falls back to the other language",
);
console.log(
  failed ? `${failed} failed` : `${Object.keys(files).length} problems and ${broken.length} broken examples OK`,
);
process.exit(failed ? 1 : 0);
