// dagsim.js の試験。node test/dagsim.js
const D = require("../src/dagsim.js");
let ng = 0;
const ck = (c, m) => {
  if (!c) {
    ng++;
    if (ng < 30) console.log("NG", m);
  }
};
const nm = (m, z) => z.map((i) => m.nodes.find((n) => n.id === i).name).join("+") || "(なし)";
const subs = (a) => a.reduce((s, x) => s.concat(s.map((y) => [...y, x])), [[]]);
let pairs = 0,
  luck = 0;
// 図から正しいと判定した組は、総当たりの計算でも本当の差と一致するか。最小の組は総当たりと同じか
function verify(m, tag) {
  ck(!D.clamped(m).length, tag + " 割合がはみ出す");
  const rows = D.enumerate(m),
    t = D.truth(m).d,
    ok = [];
  for (const Z of subs(D.by(m, "m"))) {
    const c = D.check(m, Z),
      a = D.adjust(m, rows, Z).d;
    pairs++;
    if (c.ok) {
      ok.push(Z);
      ck(Math.abs(a - t) < 1e-9, `${tag} 正しい組 ${nm(m, Z)} でずれ ${(a - t).toFixed(4)}`);
    } else if (Math.abs(a - t) < 1e-6) luck++;
    ck(
      D.dconn(m, m.edges, "x", "y", [...Z, ...D.by(m, "s")]) === D.paths(m, Z, 1e5).some((p) => p.open),
      tag + " 道の一覧とd分離の食い違い " + nm(m, Z),
    );
  }
  const key = (l) => JSON.stringify(l.map((z) => [...z].sort().join()).sort());
  const mins = ok.filter((z) => !ok.some((o) => o.length < z.length && o.every((i) => z.includes(i))));
  ck(key(mins) === key(D.minimalSets(m, 99)), tag + " 最小の組が総当たりと違う");
  return { t, rows, got: D.minimalSets(m) };
}
for (let i = 0; i < D.stages; i++) {
  const s = D.stage(i),
    r = verify(s.m, "問" + (i + 1)),
    d = D.direction(s.m);
  ck(s.imp === !r.got.length, "消せないの印 " + (i + 1));
  ck(Math.abs(d.b) < 0.012 || Math.abs(d.b) > 0.04, "向きがあいまい " + (i + 1));
  console.log(
    `問${i + 1} ${s.t} / 本当 ${r.t.toFixed(3)} 観察 ${D.adjust(s.m, r.rows).d.toFixed(3)} 向き ${d.dir} / ${r.got.map((z) => nm(s.m, z)).join(" または ") || "消せない"}`,
  );
}
for (const n of [6, 7, 9, 14, 24]) {
  // そろえる変数が7個以上の図(2026-12-26に直した誤り。以前は「消せない」と答えた)
  const c = Array.from({ length: n }, (_, i) => "c" + i),
    m = D.make(
      [...c.map((i) => [i, i, "m", 0, 0]), ["x", "薬", "x", 0, 0], ["y", "結果", "y", 0, 0]],
      [...c.flatMap((i) => [`${i}>x:0.01`, `${i}>y:0.01`]), "x>y:0.1"],
    ),
    t0 = Date.now(),
    M = D.minimalSets(m);
  ck(M.length === 1 && M[0].length === n && D.check(m, M[0]).ok, "交絡が" + n + "個");
  ck(Date.now() - t0 < 3000, "遅い " + n);
}
const cnt = {};
for (const lv of [1, 2, 3])
  for (let s = 1; s <= 60; s++) {
    const q = D.gen(s, lv),
      r = verify(q.m, `作問${lv}-${s}`),
      k = `${lv}: ${q.imp ? "不可" : r.got[0].length + "個"} 向き${D.direction(q.m).dir}`;
    cnt[k] = (cnt[k] || 0) + 1;
    ck(q.imp === !r.got.length, "作問の印");
    if (s < 5) ck(JSON.stringify(D.gen(s, lv).m) === JSON.stringify(q.m), "同じ番号で同じ問題");
  }
console.log(cnt);
{
  // 玉を流した数と厳密な数、くじ、95%区間
  const m = D.stage(0).m,
    c = D.cut(m),
    r = D.simulate(m, 20000, 3),
    t = D.truth(m).d;
  ck(Math.abs(D.adjust(m, r, ["c"]).d - t) < 0.03, "玉と厳密");
  ck(Math.abs(D.adjust(c, D.simulate(c, 20000, 3)).d - t) < 0.03, "くじ");
  ck(Math.abs(D.truth(m, r).d - t) < 0.03, "同じ人の両方");
  let h = 0;
  for (let s = 1; s <= 300; s++) {
    const a = D.adjust(m, D.simulate(m, 400, s), ["c"]);
    h += Math.abs(a.d - t) < a.ci;
  }
  console.log("95%区間が本当の差を含んだ割合", (h / 300).toFixed(3));
  ck(h / 300 > 0.9 && h / 300 < 0.985, "区間");
}
for (let i = 0; i < D.stages; i++) {
  // 書き出して読み戻す
  const m = D.stage(i).m,
    b = D.fromDagitty(D.toDagitty(m, D.by(m, "m").slice(0, 1))),
    s = (q) =>
      JSON.stringify([
        q.nodes.map((n) => n.name + n.role),
        q.edges.map((e) => q.nodes.find((n) => n.id === e.a).name + ">" + q.nodes.find((n) => n.id === e.b).name),
      ]);
  ck(s(b.m) === s(m) && b.Z.length === 1, "DAGitty往復 " + (i + 1));
}
{
  const b = D.fromDagitty(
    'dag { bb="0,0,1,1" E [exposure,pos="-1,0.5"]; D [outcome] \n A [latent]; A -> E -> D <- B; E <-> D ; age-group -> E }',
  ).m;
  ck(b.nodes.length === 6 && b.edges.length === 6, "DAGitty文 " + b.nodes.map((n) => n.name) + " " + b.edges.length);
  for (const bad of ["dag{a->b}", "dag{x [exposure] y [outcome] x->y y->x}", "dag{x [exposure] y [outcome] x -- y}"]) {
    let e = 0;
    try {
      D.fromDagitty(bad);
    } catch {
      e = 1;
    }
    ck(e, "読めない文を通した " + bad);
  }
}
console.log("調べた組", pairs, "/ 正しくない組で偶然一致", luck);
console.log(ng ? "NG " + ng : "OK");
process.exit(ng ? 1 : 0);
