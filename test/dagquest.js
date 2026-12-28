// dagquest.js の試験。node test/dagquest.js
const D = require("../src/dagsim.js"),
  K = require("../src/dagquest.js");
let ng = 0;
const ck = (c, m) => {
    if (!c) {
      ng++;
      console.log("NG", m);
    }
  },
  f = (v) => (v == null ? "—" : (100 * v).toFixed(1));
for (let i = 0; i < K.count; i++) {
  const p = K.problem(i),
    nm = (k) =>
      k
        .split(">")
        .map((a) => K.name(p, a))
        .join("→"),
    Z = K.conclude(p, p.truth),
    e = K.effect(p, Z),
    V = K.vital(p);
  console.log(
    `\n第${i + 1}問 ${p.t} 組${p.cand.length} 答え ${Z ? Z.map((z) => K.name(p, z)).join("+") || "合わせない" : "分からない"} / 記録 ${f(e.raw)} 合わせた ${f(e.adj)} 前の全部で ${f(e.all)} 本当 ${f(e.truth)} 向き ${K.direction(p)}`,
  );
  console.log(" 答えを変える矢印:", V.map((k) => nm(k) + (p.truth.includes(k) ? "(ある)" : "(ない)")).join(" "));
  ck(!D.clamped(p.m).length, "割合がはみ出す");
  ck(
    p.truth.every((k) => k === "x>y" || p.cand.includes(k)),
    "時間の順に反する矢印",
  );
  ck(V.length, "答えを変える矢印がない");
  ck(e.adj == null || Math.abs(e.adj - e.truth) < 1e-9, "正しい組でずれる");
  const b = Math.abs(e.truth - e.raw);
  ck(b < 0.01 || b > 0.04, "向きがあいまい");
  for (const k of p.cand)
    if (K.testable(p, k)) {
      const r = K.look(p, k);
      let h = 0;
      for (let s = 0; s < 200; s++) h += K.look(p, k, 1000, 1000 + s * 7).link;
      console.log(
        `  調べる ${nm(k)} 本当は${p.truth.includes(k) ? "ある" : "ない"} → ${r.link ? "つながりが残る" : "見えない"} ${f(r.d)}±${f(r.ci)} / 別の1,000人で残る割合 ${h / 2}%`,
      );
      if (!D.by(p.m, "u").length) ck(r.link === p.truth.includes(k), "調べた結果が本当と違う " + k);
      if (p.truth.includes(k)) ck(r.link, "ある矢印を見落とす " + k);
    }
  const T = p.truth.filter((k) => k !== "x>y"),
    dir = K.direction(p),
    plays = {
      "本当の図(調べずに)": [T, 0],
      何も消さない: [p.cand, 0],
      全部消す: [[], 0],
      "測れない変数の矢印は残し、つながりの見えない組だけ消す(全部調べた)": [
        p.cand.filter((k) => !K.testable(p, k) || K.look(p, k).link),
        p.looks,
      ],
    };
  for (const [t, [ks, u]] of Object.entries(plays)) {
    const j = K.judge(p, ks, dir, u, "u");
    console.log(
      `  ${t}: ${j.total}点 ${JSON.stringify(j.score)} ${j.Z ? j.Z.map((z) => K.name(p, z)).join("+") || "合わせない" : "分からない"}`,
    );
  }
  if (p.imp) ck(K.judge(p, T, dir, 0, "n").total === 75, "理由が違うのに満点になる");
  ck(K.judge(p, T, dir, 0, "u").total === 100, "本当の図で100点にならない");
}
console.log(ng ? `NG ${ng}` : "\nOK");
process.exit(ng ? 1 : 0);
