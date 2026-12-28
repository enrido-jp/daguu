// Builds the English pages (*.en.html, src/en/**) from the Japanese originals. / 英語ページの自動生成
//   node i18n/build.mjs list      list texts without a translation in i18n/todo.txt
//   node i18n/build.mjs merge F   add translations (lines "number<TAB>English") to i18n/en.json
//   node i18n/build.mjs           build; stops if a translation is missing
//   node i18n/build.mjs check     fail if the built files are out of date
// Edit only the Japanese html/js. Never edit *.en.html or src/en/ by hand.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "acorn";
const HERE = path.dirname(fileURLToPath(import.meta.url)),
  ROOT = path.join(HERE, "..");
const parseAst = (src) => parse(src, { ecmaVersion: "latest", sourceType: "script" });
export const PAGES = ["plan", "quest", "board", "scales"];
export const LIBS = [
  "dagsim",
  "dagcont",
  "dagquest",
  "dagplan",
  "daggim",
  "figjump",
  "refs",
  ...PAGES.map((p) => "pages/" + p),
];
const J = /[ぁ-んァ-ヶ一-龠々〇ー〜、。「」・（）：％]/,
  INL = /^<\/?(b|small|i|em|strong|span|a|u|sub|sup|br)\b/i;
const DF = path.join(HERE, "en.json"),
  D = fs.existsSync(DF) ? JSON.parse(fs.readFileSync(DF, "utf8")) : {};
for (const l of fs.existsSync(path.join(HERE, "overrides.tsv"))
  ? fs.readFileSync(path.join(HERE, "overrides.tsv"), "utf8").split(/\r?\n/)
  : []) {
  const m = l.match(/^([^\t]+)\t(.*)$/);
  if (m) D[m[1]] = m[2];
} // ページごとの訳し分け(ファイル名|原文)
const todo = new Map();
let cur = "";
const used = new Set(),
  need = (u) => {
    used.add(u);
    if (D[cur + "|" + u] !== undefined) return D[cur + "|" + u];
    if (D[u] !== undefined) return D[u];
    if (!todo.has(u)) todo.set(u, cur);
    return null;
  };
// 文字列1つ(式は +番号 に置換済み)を、HTMLの区切りで分けて訳す
const X = /[-]/g;
function unit(s) {
  const lead = s.match(/^\s*/)[0],
    tail = s.slice(lead.length).match(/\s*$/)[0],
    core = s.slice(lead.length, s.length - tail.length);
  if (!J.test(core)) return s;
  const ph = [];
  let key = core.replace(/<[/a-zA-Z][^<>]*>/g, (t) => {
    ph.push(tag(t));
    return `<${ph.length}>`;
  });
  const ex = [];
  key = key.replace(X, (c) => {
    let i = ex.indexOf(c);
    if (i < 0) {
      ex.push(c);
      i = ex.length - 1;
    }
    return `{${i + 1}}`;
  });
  if (!J.test(key))
    return lead + key.replace(/<(\d+)>/g, (_, i) => ph[i - 1]).replace(/\{(\d+)\}/g, (_, i) => ex[i - 1]) + tail;
  const en = need(key);
  if (en === null) return s;
  const cnt = (r, t) => (t.match(r) || []).sort().join();
  if (cnt(/<\d+>/g, key) !== cnt(/<\d+>/g, en)) throw Error("タグの数が違う: " + key + " / " + en);
  for (const m of new Set(key.match(/\{\d+\}/g) || []))
    if (!en.includes(m.replace("{", "{-")) && !en.includes(m) && !en.includes(m.replace("}", "l}")))
      throw Error("式がない " + m + ": " + key + " / " + en);
  return (
    lead +
    en
      .replace(/\{-\d+\}/g, "")
      .replace(/<(\d+)>/g, (_, i) => ph[i - 1])
      .replace(/\{(\d+)(l?)\}/g, (_, i, l) => (l ? "" : "") + ex[i - 1]) +
    (tail || ((/。$/.test(core) && /[.?!:)]$/.test(en)) || /[:\/,]$|^Same$| (and|by)$/.test(en) ? " " : ""))
  );
}
function tag(t) {
  return t.replace(/(\s(?:title|aria-label|placeholder|alt|content|value|data-[a-z]+)=)"([^"]*)"/g, (m, a, v) =>
    J.test(v) ? `${a}"${unit(v).replace(/"/g, "&quot;")}"` : m,
  );
}
function text(s) {
  s = s.replace(/([\uE000-\uEFFF])\(([\uE000-\uEFFF])/g, "$1 ($2"); // 名前(単位) の前に空白
  if (!J.test(s)) return s;
  return s
    .split(/(<[/a-zA-Z][^<>]*>)/)
    .reduce(
      (o, p, i) => {
        if (i % 2 && !INL.test(p)) {
          o.push([1, p]);
          o.push([0, ""]);
        } else o[o.length - 1][1] += p;
        return o;
      },
      [[0, ""]],
    )
    .map(([b, p]) => {
      if (b) return tag(p);
      const m = p.match(/^((?:\s|<[^<>]*>)*)([\s\S]*?)((?:\s|<[^<>]*>)*)$/); // 両端の対になったタグは外へ
      const open = (m[1].match(/<[a-zA-Z]/g) || []).length,
        bal = (q) => {
          let d = 0;
          for (const t of q.match(/<[/a-zA-Z][^<>]*>/g) || []) {
            if (/^<br/i.test(t)) continue;
            d += t[1] === "/" ? -1 : 1;
            if (d < 0) return false;
          }
          return d === 0;
        };
      return bal(m[2]) ? m[1].replace(/<[^<>]*>/g, tag) + unit(m[2]) + m[3].replace(/<[^<>]*>/g, tag) : unit(p);
    })
    .join("");
}
function js(src) {
  const ed = [],
    bad = [];
  const esc = (s, q) =>
    s
      .replace(/\\/g, "\\\\")
      .replace(/\n/g, "\\n")
      .split(q)
      .join("\\" + q);
  const tpl = (n) => {
    // 式を文字に置き換えて全体を訳し、式の中も訳して戻す
    const ex = n.expressions.map((e) => gen(e));
    let s = "";
    n.quasis.forEach((q, i) => {
      s += q.value.raw + (i < ex.length ? String.fromCharCode(0xe000 + i) : "");
    });
    return (
      "`" +
      text(s)
        .replace(/([-])/g, (_, c) => "${String(" + ex[c.charCodeAt(0) - 0xe000] + ").toLowerCase()}")
        .replace(X, (c) => "${" + ex[c.charCodeAt(0) - 0xe000] + "}") +
      "`"
    );
  };
  const lit = (n) => {
    const q = src[n.start];
    return q + esc(text(n.value), q) + q;
  };
  function collect(n, out) {
    if (!n || typeof n !== "object") return;
    if (Array.isArray(n)) {
      n.forEach((c) => collect(c, out));
      return;
    }
    if (n.type === "TemplateLiteral") {
      out.push([n.start, n.end, tpl(n)]);
      return;
    }
    if (n.type === "Literal") {
      if (typeof n.value === "string" && J.test(n.value)) out.push([n.start, n.end, lit(n)]);
      else if (n.regex && J.test(n.regex.pattern)) {
        const t = need("/" + n.regex.pattern + "/");
        if (t) out.push([n.start, n.end, t + n.regex.flags]);
      }
      return;
    }
    if (n.type === "Identifier" && J.test(n.name)) bad.push(n.name);
    for (const k in n) if (k !== "type" && k !== "start" && k !== "end") collect(n[k], out);
  }
  const apply = (a, b, es) => {
    let o = "",
      p = a;
    for (const [s, e, t] of es.sort((x, y) => x[0] - y[0])) {
      o += src.slice(p, s) + t;
      p = e;
    }
    return o + src.slice(p, b);
  };
  const gen = (e) => {
    const es = [];
    collect(e, es);
    return apply(e.start, e.end, es);
  };
  const es = [];
  collect(parseAst(src), es);
  if (bad.length) console.log(cur, "日本語の識別子", bad.join());
  return apply(0, src.length, es);
}
function html(s, name) {
  s = s.replace(/<!--[\s\S]*?-->/g, "");
  s = s
    .split(/(<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>)/)
    .map((p, i) => {
      if (!(i % 2)) return text(p);
      if (p.startsWith("<style") || /^<script src/.test(p)) return p;
      const m = p.match(/^(<script[^>]*>)([\s\S]*)(<\/script>)$/);
      return m[1] + js(m[2]) + m[3];
    })
    .join("");
  s = s.replace('<html lang="ja">', '<html lang="en">');
  for (const l of LIBS) s = s.split(`src="src/${l}.js"`).join(`src="src/en/${l}.js"`);
  for (const p of PAGES) s = s.replace(new RegExp(`(["'\`/])${p}\\.html`, "g"), `$1${p}.en.html`);
  return s;
}
const mode = process.argv[2];
if (mode === "merge") {
  const L = JSON.parse(fs.readFileSync(path.join(HERE, "todo.json"), "utf8"));
  let k = 0;
  for (const f of process.argv.slice(3))
    for (const l of fs.readFileSync(f, "utf8").split(/\r?\n/)) {
      const m = l.match(/^(\d+)\t(.*)$/);
      if (!m) {
        if (l.trim()) console.log("読めない行", l.slice(0, 80));
        continue;
      }
      if (L[m[1]] === undefined) {
        console.log("番号なし", m[1]);
        continue;
      }
      D[L[m[1]]] = m[2].replace(/⏎/g, "\n").replace("∅", "");
      k++;
    }
  fs.writeFileSync(DF, JSON.stringify(D, null, 1));
  console.log("足した", k, "未訳", L.filter((u) => D[u] === undefined).length);
  process.exit();
}
const out = [];
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8").replace(/\r\n/g, "\n");
for (const l of LIBS) {
  cur = l + ".js";
  out.push([
    `src/en/${l}.js`,
    "// Generated by i18n/build.mjs from src/" +
      cur +
      ". Do not edit.\n" +
      js(rd("src/" + cur))
        .replaceAll('require("./', 'require("../')
        .replaceAll("board.html", "board.en.html")
        .replaceAll("scales.html", "scales.en.html")
        .replaceAll("quest.html", "quest.en.html")
        .replaceAll("plan.html", "plan.en.html"),
  ]);
}
for (const p of PAGES) {
  cur = p + ".html";
  out.push([p + ".en.html", html(rd(cur), p)]);
}
if (mode === "list" || todo.size) {
  const u = [...todo.keys()];
  fs.writeFileSync(path.join(HERE, "todo.json"), JSON.stringify(u));
  let c = "";
  const o = [];
  u.forEach((k, i) => {
    if (todo.get(k) !== c) {
      c = todo.get(k);
      o.push("## " + c);
    }
    o.push(i + "\t" + k.replace(/\n/g, "⏎"));
  });
  fs.writeFileSync(path.join(HERE, "todo.txt"), o.join("\n"));
  console.log("未訳", u.length, "文字数", u.join("").length);
  if (mode !== "list") process.exitCode = 1;
}
if (mode !== "list" && !todo.size) {
  const old = out.filter(([f, t]) => {
    const p = path.join(ROOT, f);
    return !fs.existsSync(p) || fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n") !== t;
  });
  if (mode === "check") {
    for (const [f] of old) console.error("out of date: " + f);
    console.log(old.length ? "Run: npm run build" : `${out.length} English files OK`);
    process.exitCode = old.length ? 1 : 0;
  } else {
    for (const [f, t] of old) {
      fs.mkdirSync(path.dirname(path.join(ROOT, f)), { recursive: true });
      fs.writeFileSync(path.join(ROOT, f), t);
    }
    console.log("built", out.length, "files,", old.length, "changed");
  }
  if (mode === "prune") {
    fs.writeFileSync(
      DF,
      JSON.stringify(Object.fromEntries(Object.entries(D).filter(([k]) => used.has(k))), null, 1) + "\n",
    );
    console.log("kept", used.size, "texts");
  }
}
