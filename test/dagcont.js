// dagcont.js の試験。node test/dagcont.js
const D = require("../src/dagsim.js"),
  C = require("../src/dagcont.js");
let ng = 0;
const ck = (c, m) => {
  if (!c) {
    ng++;
    console.log("NG", m);
  }
};
const f = (v) => v.toFixed(3);
for (let i = 0; i < C.stages; i++) {
  const s = C.stage(i),
    m = s.m,
    t = C.truth(m),
    S = D.minimalSets(m),
    dr = C.direction(m),
    cr = C.exact(m),
    sx = C.spread(m);
  console.log(
    `問${i + 1} ${s.t} / 本当 ${f(t * s.per)} そのまま ${f(cr * s.per)} 向き ${dr.dir} (${dr.b.toFixed(2)}) / 組 ${JSON.stringify(S)}`,
  );
  ck(s.imp === !S.length, "消せないの印 " + i);
  ck(Math.abs(dr.b) < 0.03 || Math.abs(dr.b) > 0.09, "向きがあいまい " + i);
  ck(
    m.edges.every((e) => !e.q || (e.w === 0 && !m.edges.some((k) => k.b === e.a))),
    "V字は根からだけ " + i,
  );
  for (const Z of [...D.by(m, "m").map((z) => [z]), ...(D.by(m, "m").length > 1 ? [D.by(m, "m")] : [])])
    console.log(
      `   ${Z.join("+")} (${D.check(m, Z).ok ? "正" : "誤"}) ` +
        C.KS.map((K) => `${K || "直線"}:${f(C.exact(m, Z, K) * s.per)}[残${(C.left(m, Z, K) * 100).toFixed(0)}%]`).join(
          " ",
        ),
    );
  for (const Z of S)
    if (Z.length) {
      ck(Math.min(...C.KS.map((K) => C.left(m, Z, K))) <= 0.2, "満点の合わせ方がない " + i);
      if (!m.edges.some((e) => e.q || e.g)) ck(C.left(m, Z, 0) < 0.03, "直線で消えない " + i);
    }
  for (const n of m.nodes) ck(sx[n.id].s > 0, "ばらつき");
}
{
  // 正規分布を同じ人数の5つに分けると、区画の中に残るばらつきは約10%(偏りの約90%が消える)。式で確かめる
  const phi = (z) => Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI),
    q = { 2: [0], 5: [-0.8416212, -0.2533471, 0.2533471, 0.8416212] };
  for (const K of [2, 5]) {
    const e = [0, ...q[K].map(phi), 0];
    let b = 0;
    for (let i = 0; i < K; i++) b += ((e[i] - e[i + 1]) * K) ** 2 / K;
    console.log(`${K}区画で残るばらつき ${(100 * (1 - b)).toFixed(1)}%`);
    ck(Math.abs(1 - b - { 2: 0.3634, 5: 0.1029 }[K]) < 1e-3, "区画の理論値");
  }
  const m = C.make(
      [
        ["z", "z", "m", 0, 0, 0, 1],
        ["x", "x", "x", 0, 0, 0, 20],
        ["y", "y", "y", 0, 0, 0, 1],
      ],
      [
        ["z", "x", 1],
        ["z", "y", 1],
        ["x", "y", 0],
      ],
    ),
    R = C.simulate(m, 400000, 3),
    r = C.slope(m, R, ["z"], 5);
  let w = 0;
  const g = r.cells.map(() => [0, 0, 0]);
  for (const k of R) {
    const b = C.bin(r.cuts[0], k.v[0]);
    g[b][0]++;
    g[b][1] += k.v[0];
    g[b][2] += k.v[0] ** 2;
  }
  for (const [n, s, q2] of g) w += q2 - (s * s) / n;
  ck(Math.abs(w / R.length - 0.103) < 0.004, "棚の中に残るばらつき " + w / R.length);
  ck(
    r.cells.every((c) => Math.abs(c.n - 80000) < 2),
    "同じ人数ずつ",
  );
}
{
  // 95%区間と、論文の値
  const m = C.stage(0).m,
    t = C.truth(m);
  let h = 0,
    h2 = 0;
  for (let s = 1; s <= 300; s++) {
    const R = C.simulate(m, 200, s),
      a = C.slope(m, R, ["w"], 0),
      b = C.slope(m, R, ["w"], 10);
    h += Math.abs(a.d - t) < a.ci;
    h2 += Math.abs(b.d - C.exact(m, ["w"], 10)) < b.ci;
  }
  console.log("95%区間 直線", h / 300, "10区画", h2 / 300);
  ck(h / 300 > 0.91 && h2 / 300 > 0.9, "区間");
  const p = C.stage(3);
  for (const [n, Z, v] of p.lit) console.log("  論文", n, v, "→", C.exact(p.m, Z, 0).toFixed(2));
  ck(Math.abs(C.exact(p.m, ["a"], 0) - 1.05) < 0.03 && Math.abs(C.exact(p.m, ["a", "p"], 0) + 0.91) < 0.04, "論文の値");
}
{
  // 結果が「あり・なし」の問題
  for (let i = 8; i < C.stages; i++) {
    const p = C.stage(i),
      m = p.m,
      x = C.xb(m),
      w = m.edges.find((e) => e.a === D.X(m) && e.b === D.Y(m)),
      o = C.odds(m, D.by(m, "m").slice(0, 1)),
      [a, b] = C.risks(m);
    console.log(
      `問${i + 1} 本当の割合 ${f(a)} → ${f(b)} / オッズ比 そのまま ${o.crude.toFixed(2)} 合わせた ${o.adj.toFixed(2)} 全員 ${o.all.toFixed(2)} 同じ条件 ${o.same ? o.same.toFixed(2) : "―"}`,
    );
    // 本当の値を、割合ではなく玉の「あり・なし」を数えて確かめる
    const h = m.per / 2,
      y = m.nodes.findIndex((n) => n.role === "y"),
      cnt = (g) => C.simulate(m, 200000, 77, g).reduce((s, r) => s + r.v[y], 0) / 200000;
    ck(Math.abs(cnt(x ? () => 1 : (v) => v + h) - cnt(x ? () => 0 : (v) => v - h) - (b - a)) < 0.005, "本当の差 " + i);
    // くじで決めると、そのままの差が本当の差になる
    if (x) {
      const c = { ...m, edges: m.edges.filter((e) => e.b !== D.X(m)) };
      ck(Math.abs(C.exact(c) - (b - a)) < 0.006, "くじ " + i);
    }
    if (D.minimalSets(m)[0].length && w && !m.edges.some((e) => e.q || e.g)) {
      const o2 = C.odds(m, D.minimalSets(m)[0]);
      if (i !== 13) ck(Math.abs(o2.adj / o2.same - 1) < 0.01, "回帰の係数が元の式に戻る " + i);
    }
  }
  const m = C.stage(8).m,
    t = C.truth(m),
    K = [5, 10, 0],
    hit = K.map(() => 0),
    hs = K.map((k) => C.exact(m, ["r"], k));
  for (let s = 1; s <= 300; s++) {
    const R = C.simulate(m, 600, s);
    K.forEach((k, j) => {
      const r = C.slope(m, R, ["r"], k);
      hit[j] += Math.abs(r.d - hs[j]) < r.ci;
    });
  }
  console.log("95%区間(割合の差) 5・10区画・回帰", hit.map((v) => (v / 300).toFixed(3)).join(" "));
  hit.forEach((v) => ck(v / 300 > 0.91, "割合の差の区間"));
  {
    const q = C.stage(9).m,
      tt = C.truth(q);
    let k = 0;
    for (let s = 1; s <= 300; s++) {
      const r = C.slope(q, C.simulate(q, 600, s), ["r"], 0);
      k += Math.abs(r.d - tt) < r.ci;
    }
    console.log("95%区間(量・回帰)", k / 300);
    ck(k / 300 > 0.91, "量の区間");
  }
  {
    const r = C.slope(m, C.simulate(m, 50, 4), ["r"], 10);
    console.log("50人・10区画 比べられない人", r.lost);
    ck(r.lost > 0 && Number.isFinite(r.d), "片方しかいない区画");
    for (let s = 1; s < 60; s++)
      for (const k of C.KS) {
        const r = C.slope(m, C.simulate(m, 50, s), ["r"], k);
        ck(Number.isFinite(r.d) && Number.isFinite(r.ci) && Math.abs(r.d) <= 1, "少人数で計算できない " + s + " " + k);
      }
  }
}
{
  // 人によって効き方が違う問題
  const pt = (a) => a.map((v) => (v * 100).toFixed(1)).join(" "),
    ok = [];
  for (let i = 14; i < C.stages; i++) {
    const p = C.stage(i),
      m = p.m,
      a = p.ask,
      T = C.truthBy(m, a.m, a.cs),
      Z = D.minimalSets(m)[0],
      k = C.answer(p),
      u = a.s < 0 ? T : [...T].reverse(),
      h = C.xb(m) ? 1 : m.per,
      y = m.nodes.findIndex((n) => n.role === "y"),
      z = m.nodes.findIndex((n) => n.id === a.m);
    console.log(`問${i + 1} 範囲ごとの本当の差 ${pt(T.map((q) => q.d))} / 答え ${k}`);
    ok.push(k);
    ck(
      u.every((q, j) => (j < k ? q.d >= a.thr + 0.02 : q.d <= a.thr - 0.02)),
      "答えがあいまい " + i,
    );
    ck(
      m.edges.every((e) => !e.g || m.edges.some((c) => c.a === e.g.m && c.b === e.b)),
      "効き方を変える変数から結果への矢印がない " + i,
    );
    ck(Math.abs(T.reduce((s, q) => s + q.n * q.d, 0) - C.truth(m) * h) < 1e-9, "範囲の平均が全体の差にならない " + i);
    const cnt = (g) => {
        const o = T.map(() => [0, 0]);
        for (const r of C.simulate(m, 300000, 9, g)) {
          const q = o[C.bin(a.cs, r.v[z])];
          q[0]++;
          q[1] += r.v[y];
        }
        return o.map((q) => q[1] / q[0]);
      },
      A = cnt(C.xb(m) ? () => 0 : (v) => v - h / 2),
      B = cnt(C.xb(m) ? () => 1 : (v) => v + h / 2);
    T.forEach((q, j) => ck(Math.abs(B[j] - A[j] - q.d) < 0.015, "玉を数えた差 " + i + " " + j));
    if (p.N >= 20000) {
      let good = 0;
      for (let s = 1; s <= 10; s++) {
        const b = C.bandsBy(m, C.simulate(m, p.N, s), a.m, a.cs, Z),
          w = a.s < 0 ? b : [...b].reverse();
        let c = 0;
        while (c < w.length && w[c].d >= a.thr) c++;
        good += c === k;
      }
      console.log("   見積もりから正しく答えられる回数", good, "/ 10");
      ck(good >= 9, "見積もりから答えられない " + i);
    }
  }
  ck(new Set(ok).size >= 3, "答えが偏る");
  {
    const p = C.stage(18),
      a = p.ask;
    let any = 0,
      big = 0;
    for (let s = 1; s <= 200; s++) {
      any += C.bandsBy(p.m, C.simulate(p.m, 300, s), a.m, a.cs, []).some((b) => b.d >= a.thr);
      if (s <= 20) big += C.bandsBy(p.m, C.simulate(p.m, 20000, s), a.m, a.cs, []).some((b) => b.d >= a.thr);
    }
    console.log(`問19 どこかが10ポイント以上に見える 300人 ${any / 2}% / 20,000人 ${big * 5}%`);
    ck(any > 100 && big <= 1, "見かけの違い");
  }
  {
    const p = C.stage(16),
      T = C.truthBy(p.m, "a", p.ask.cs),
      or = T.map((q) => q.p[1] / (1 - q.p[1]) / (q.p[0] / (1 - q.p[0])));
    console.log("問17 範囲ごとのオッズ比", or.map((v) => v.toFixed(2)).join(" "));
    ck(Math.max(...or) / Math.min(...or) < 1.05, "倍率が同じにならない");
  }
}
console.log(ng ? "NG " + ng : "OK");
process.exit(ng ? 1 : 0);
