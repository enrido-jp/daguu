// Validates problems/*.json and bundles them into src/problems.js.
//   node scripts/problems.mjs          validate and write src/problems.js
//   node scripts/problems.mjs --check  validate and fail if src/problems.js is out of date
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "src/problems.js");
const ROLES = { exposure: "x", outcome: "y", measured: "m", unmeasured: "u", selection: "s" };
const KEYS = {
  common: [
    "format",
    "kind",
    "author",
    "license",
    "fictional",
    "sources",
    "title",
    "explanation",
    "nodes",
    "edges",
    "expected",
  ],
  read: ["hint"],
  infer: ["question", "clues", "lookups", "stages"],
};

const isText = (t) => t && typeof t === "object" && ["ja", "en"].some((l) => typeof t[l] === "string" && t[l].trim());
const pick = (t, lang) => t[lang] || t[lang === "ja" ? "en" : "ja"];
const subsets = (a) => a.reduce((s, x) => s.concat(s.map((y) => [...y, x])), [[]]);
const canon = (sets) => JSON.stringify(sets.map((s) => [...s].sort().join()).sort());

// Checks that need no calculation. Returns a list of messages (empty when the file is well formed).
export function checkShape(p) {
  const e = [];
  const need = (ok, msg) => ok || e.push(msg);
  if (!p || typeof p !== "object") return ["the file must contain one JSON object"];
  need(p.format === 1, "format must be 1");
  need(["read", "infer"].includes(p.kind), 'kind must be "read" or "infer"');
  if (e.length) return e;
  const keys = [...KEYS.common, ...KEYS[p.kind]];
  for (const k of keys) need(k in p, `missing: ${k}`);
  for (const k of Object.keys(p)) need(keys.includes(k), `unknown key: ${k}`);
  if (e.length) return e;
  need(typeof p.author === "string" && p.author.trim(), "author must be a name (a handle is fine)");
  need(p.license === "CC-BY-4.0", 'license must be "CC-BY-4.0"');
  need(typeof p.fictional === "boolean", "fictional must be true or false");
  need(Array.isArray(p.sources), "sources must be a list");
  if (e.length) return e;
  for (const s of p.sources)
    need(
      s && typeof s.citation === "string" && /^https:\/\//.test(s.url || ""),
      "each source needs a citation and an https url",
    );
  need(p.fictional || p.sources.length > 0, "a problem that is not fictional needs at least one source");
  for (const k of ["title", "explanation", ...(p.kind === "read" ? ["hint"] : ["question"])])
    need(isText(p[k]), `${k} needs text in "en" or "ja"`);
  // Texts are shown inside HTML, so markup is not allowed anywhere.
  (function walk(v, at) {
    if (typeof v === "string")
      need(!/[<>`\\]/.test(v) && v.length <= 2000, `${at}: no < > \` \\ and at most 2000 characters`);
    else if (v && typeof v === "object") for (const k in v) walk(v[k], `${at}.${k}`);
  })(p, "problem");
  need(Array.isArray(p.nodes) && p.nodes.length >= 2 && p.nodes.length <= 12, "nodes: between 2 and 12 variables");
  need(Array.isArray(p.edges), "edges must be a list");
  need(
    p.expected && Array.isArray(p.expected.minimalSets),
    "expected.minimalSets must be a list ([] when no set works, [[]] when nothing should be adjusted for)",
  );
  if (e.length) return e;
  const ids = p.nodes.map((n) => n.id);
  need(new Set(ids).size === ids.length, "node ids must be unique");
  for (const n of p.nodes) {
    need(/^[a-z][a-z0-9]{0,7}$/.test(n.id || ""), `node id ${n.id}: lower-case letters and digits, at most 8`);
    need(Object.hasOwn(ROLES, n.role), `node ${n.id}: unknown role ${n.role}`);
    need(
      (n.role === "exposure") === (n.id === "x") && (n.role === "outcome") === (n.id === "y"),
      `node ${n.id}: use id "x" for the exposure and "y" for the outcome, and only for them`,
    );
    need(isText(n.name), `node ${n.id}: name needs text`);
    need(
      [n.x, n.y].every(Number.isFinite) && n.x >= 0 && n.x <= 720 && n.y >= 0 && n.y <= 480,
      `node ${n.id}: x 0-720, y 0-480`,
    );
  }
  need(ids.includes("x") && ids.includes("y"), "one exposure (x) and one outcome (y) are required");
  const seen = new Set();
  for (const d of p.edges) {
    const k = `${d.from}>${d.to}`;
    need(ids.includes(d.from) && ids.includes(d.to) && d.from !== d.to, `edge ${k}: unknown variable`);
    need(
      Number.isFinite(d.effect) && d.effect !== 0 && Math.abs(d.effect) <= 0.95,
      `edge ${k}: effect must be between -0.95 and 0.95, not 0`,
    );
    need(!seen.has(k), `edge ${k}: listed twice`);
    seen.add(k);
  }
  if (p.kind === "infer") {
    need(Array.isArray(p.stages) && p.stages.length >= 2 && p.stages.every(isText), "stages: at least two names");
    need(Array.isArray(p.clues) && p.clues.length >= 1 && p.clues.every(isText), "clues: at least one");
    need(Number.isInteger(p.lookups) && p.lookups >= 1 && p.lookups <= 9, "lookups: 1 to 9");
    if (e.length) return e;
    for (const n of p.nodes) {
      need(
        Number.isInteger(n.stage) && n.stage >= 0 && n.stage < p.stages.length,
        `node ${n.id}: stage must be an index into stages`,
      );
      need(n.base > 0 && n.base < 1, `node ${n.id}: base must be a probability`);
      need(n.role !== "selection", `node ${n.id}: "infer" problems cannot use the selection role yet`);
    }
    p.stages.forEach((_, i) =>
      need(
        p.nodes.some((n) => n.stage === i),
        `stage ${i} has no variable`,
      ),
    );
    const at = Object.fromEntries(p.nodes.map((n) => [n.id, n.stage]));
    for (const d of p.edges) need(at[d.from] < at[d.to], `edge ${d.from}>${d.to}: arrows must go to a later stage`);
    need(seen.has("x>y"), 'the arrow x>y is always drawn in "infer" problems, so it must exist');
  }
  return e;
}

// The short form used inside the pages.
export function short(p, lang) {
  const t = (v) => pick(v, lang);
  const base = {
    t: t(p.title),
    d: t(p.explanation),
    by: p.author,
    imp: !p.expected.minimalSets.length,
    e: p.edges.map((d) => `${d.from}>${d.to}:${d.effect}`),
  };
  if (p.kind === "read")
    return { ...base, h: t(p.hint), n: p.nodes.map((n) => [n.id, t(n.name), ROLES[n.role], n.x, n.y]) };
  const name = (id) => t(p.nodes.find((n) => n.id === id).name);
  return {
    ...base,
    ask: t(p.question),
    looks: p.lookups,
    tiers: p.stages.map(t),
    clue: p.clues.map(t),
    xn: name("x"),
    yn: name("y"),
    n: p.nodes.map((n) => [n.id, t(n.name), ROLES[n.role], n.x, n.y, n.stage, n.base]),
  };
}

// Checks the answer by calculation: the graph rule, the listed sets, and a full enumeration must agree.
export function checkAnswer(p, D) {
  const e = [];
  const q = short(p, "en");
  const m = D.make(
    q.n.map((n) => n.slice(0, 5)),
    q.e,
  );
  try {
    D.topo(m);
  } catch {
    return ["the arrows form a cycle"];
  }
  if (p.kind === "infer")
    m.nodes.forEach((n, i) => {
      n.base = p.nodes[i].base;
    });
  const out = D.clamped(m);
  if (out.length) return [`probabilities leave the range 0.1%-99.9% at: ${out.join(", ")}`];
  const rows = D.enumerate(m),
    truth = D.truth(m).d,
    measured = D.by(m, "m");
  const good = subsets(measured).filter((Z) => D.check(m, Z).ok);
  for (const Z of good)
    if (Math.abs(D.adjust(m, rows, Z).d - truth) > 1e-9)
      e.push(`internal error: set {${Z}} does not recover the effect; please report this`);
  const minimal = good.filter((z) => !good.some((o) => o.length < z.length && o.every((i) => z.includes(i))));
  if (canon(minimal) !== canon(p.expected.minimalSets))
    e.push(
      `expected.minimalSets is ${JSON.stringify(p.expected.minimalSets)}, but the graph gives ${JSON.stringify(minimal)}`,
    );
  const bias = Math.abs(D.adjust(m, rows, []).d - truth);
  if (bias > 0.012 && bias < 0.04)
    e.push(
      `the crude difference is off by ${(bias * 100).toFixed(1)} points. Use less than 1.2 or more than 4, so that "about the same" has a clear answer`,
    );
  return e;
}

export function readAll(dir = path.join(ROOT, "problems")) {
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => [f, fs.readFileSync(path.join(dir, f), "utf8")]);
}

export function bundle(list) {
  const of = (kind, lang) => list.filter((p) => p.kind === kind).map((p) => short(p, lang));
  const all = {
    ja: { read: of("read", "ja"), infer: of("infer", "ja") },
    en: { read: of("read", "en"), infer: of("infer", "en") },
  };
  return `// Generated by scripts/problems.mjs from problems/*.json. Do not edit.
(function (root, f) { if (typeof module === "object") module.exports = f("ja"); else root.DaguuProblems = f(document.documentElement.lang === "en" ? "en" : "ja"); })(this, function (lang) {
  return ${JSON.stringify(all, null, 1).replace(/\n/g, "\n  ")}[lang];
});
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const list = [];
  let bad = 0;
  const files = readAll();
  for (const [f, text] of files) {
    let p, e;
    if (!/^(read|infer)-\d{2}-[a-z0-9-]+\.json$/.test(f)) e = ["file name must look like read-13-short-name.json"];
    else
      try {
        p = JSON.parse(text);
        e = checkShape(p);
        if (!e.length && !f.startsWith(p.kind + "-")) e = ["the file name must start with its kind"];
      } catch (x) {
        e = [x.message];
      }
    if (e.length) {
      bad++;
      console.error(`${f}\n  - ${e.join("\n  - ")}`);
    } else list.push([f, p]);
  }
  if (!bad) {
    // dagsim.js loads src/problems.js, so make sure one exists before the calculation.
    const text = bundle(list.map((l) => l[1]));
    if (process.argv.includes("--check")) {
      if (!fs.existsSync(OUT) || fs.readFileSync(OUT, "utf8").replace(/\r\n/g, "\n") !== text) {
        bad++;
        console.error("src/problems.js is out of date. Run: npm run build");
      }
    } else fs.writeFileSync(OUT, text);
    const D = createRequire(import.meta.url)("../src/dagsim.js");
    for (const [f, p] of list) {
      const e = checkAnswer(p, D);
      if (e.length) {
        bad++;
        console.error(`${f}\n  - ${e.join("\n  - ")}`);
      }
    }
  }
  console.log(bad ? `${bad} problem(s) found` : `${files.length} problem files OK`);
  process.exit(bad ? 1 : 0);
}
