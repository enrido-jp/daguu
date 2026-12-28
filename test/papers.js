// 論文の数値とDAGの核(dagsim.js)の突き合わせ。node test/papers.js。出典は src/refs.js
const D = require("../src/dagsim.js"),
  pc = (v) => (v * 100).toFixed(1);
let ng = 0;
const far = [];
const ck = (ok, m) => {
  console.log(ok ? "  合う  " : "  合わない", m);
  if (!ok) ng++;
}; // 図の答えと、論文の計算の再現。崩れたら失敗
// 数値の近さ: 1ポイント以内、かつ論文の値の25%以内を「合う」とする。合わないものは模型の限界として記録し、失敗にはしない
const nr = (sim, lit, m) => {
  const ok = Math.abs(sim - lit) <= 0.01 && Math.abs(sim - lit) <= Math.abs(lit) * 0.25;
  console.log(ok ? "  近い  " : "  ずれる", m, pc(lit), "→", pc(sim));
  if (!ok) far.push(m);
};
const node = (id, role, base) => ({ id, name: id, role, x: 0, y: 0, base }),
  edge = (a, b, w) => ({ a, b, w });
// 足し算の模型を、人数の重みつき最小二乗で当てはめる。rows: [説明変数..., 人数, 割合]
function fit(rows) {
  const k = rows[0].length - 1,
    A = Array.from({ length: k }, () => new Array(k + 1).fill(0));
  for (const r of rows) {
    const x = [1, ...r.slice(0, -2)],
      n = r.at(-2),
      p = r.at(-1);
    for (let i = 0; i < k; i++) {
      for (let j = 0; j < k; j++) A[i][j] += n * x[i] * x[j];
      A[i][k] += n * x[i] * p;
    }
  }
  for (let i = 0; i < k; i++) {
    const p = A[i][i];
    for (let j = i; j <= k; j++) A[i][j] /= p;
    for (let q = 0; q < k; q++)
      if (q !== i) {
        const f = A[q][i];
        for (let j = i; j <= k; j++) A[q][j] -= f * A[i][j];
      }
  }
  return A.map((r) => r[k]);
}
const show = (m, Z) => {
  const E = D.exactRows(m);
  return {
    ob: D.adjust(m, E).d,
    aj: D.adjust(m, E, Z).d,
    tr: D.exactTruth(m).d,
    sets: JSON.stringify(D.minimalSets(m)),
  };
};
const strat = (n) => {
  // n: [層][x] = [起きた数, 人数] → 観察の差、層ごとの差、層の人数で重みづけした差
  const N = n.flat().reduce((a, c) => a + c[1], 0),
    s = (x) => n.reduce((a, q) => [a[0] + q[x][0], a[1] + q[x][1]], [0, 0]),
    r = (c) => c[0] / c[1],
    ds = n.map((q) => r(q[1]) - r(q[0]));
  return { ob: r(s(1)) - r(s(0)), ds, st: n.reduce((a, q, i) => a + ((q[0][1] + q[1][1]) / N) * ds[i], 0), N };
};
function confounder(t, n, role) {
  // z → x, z → y, x → y
  const s = strat(n),
    [z0, z1] = n,
    nz = (q) => q[0][1] + q[1][1],
    b = fit(n.flatMap((q, z) => q.map((c, x) => [z, x, c[1], c[0] / c[1]])));
  const m = {
      nodes: [node("z", "m", nz(z1) / s.N), node("x", "x", z0[1][1] / nz(z0)), node("y", "y", b[0])],
      edges: [edge("z", "x", z1[1][1] / nz(z1) - z0[1][1] / nz(z0)), edge("z", "y", b[1]), edge("x", "y", b[2])],
    },
    r = show(m, ["z"]);
  console.log(
    `\n■ ${t}\n  論文: 観察 ${pc(s.ob)} / 層ごと ${s.ds.map(pc).join("・")} / 層で合わせた ${pc(s.st)}\n  模型: 観察 ${pc(r.ob)} / 合わせた ${pc(r.aj)} / 本当 ${pc(r.tr)} / 最小の組 ${r.sets} / 矢印 z>x ${pc(m.edges[0].w)} z>y ${pc(b[1])} x>y ${pc(b[2])} 基本 ${pc(b[0])}`,
  );
  return { s, r, m };
}
// 1 腎結石(Charig 1986 の数。DAGは Brulé 2018)。x=1 開腹手術、z=1 大きい結石
let q = confounder("腎結石", [
  [
    [234, 270],
    [81, 87],
  ],
  [
    [55, 80],
    [192, 263],
  ],
]);
ck(Math.abs(q.s.st - (0.8325462 - 0.778875)) < 1e-3, `論文の do の差 +5.4 を表から再計算 ${pc(q.s.st)}`);
ck(q.r.sets === '[["z"]]', "合わせる変数は結石の大きさ");
nr(q.r.ob, q.s.ob, "腎結石 観察の差");
nr(q.r.tr, q.s.st, "腎結石 本当の差");
// 2 予防的抗菌薬と尿路感染(Reintjes。論文にDAGなし)。z=1 感染の多い病院
q = confounder("予防的抗菌薬", [
  [
    [5, 720],
    [20, 1113],
  ],
  [
    [99, 1520],
    [22, 166],
  ],
]);
nr(q.r.ob, q.s.ob, "抗菌薬 観察の差");
nr(q.r.tr, q.s.st, "抗菌薬 合わせた差");
ck(q.r.ob < 0 && q.r.tr > 0, "合わせると符号が入れ替わる");
// 3 葉酸と神経管閉鎖不全(Hernán 2002)。x=1 葉酸、y=1 児の異常、k=1 死産・人工妊娠中絶。症例対照なのでオッズ比で比べる
{
  const c = { 11: [19, 24], "01": [100, 94], 10: [8, 231], "00": [46, 658] },
    N = 1180,
    sum = (k) => c[k][0] + c[k][1]; // キーは x,y / 値は [k=1, k=0]
  const or = (a, b, d, e) => (a * e) / (b * d),
    cr = or(43, 239, 194, 704),
    mh = (T) =>
      T.reduce((a, [p, r, s, u]) => a + (p * u) / (p + r + s + u), 0) /
      T.reduce((a, [p, r, s, u]) => a + (r * s) / (p + r + s + u), 0);
  const px = 282 / N,
    p1 = 43 / 282,
    p0 = 194 / 898,
    b = fit(Object.entries(c).map(([k, v]) => [+k[0], +k[1], v[0] + v[1], v[0] / (v[0] + v[1])]));
  const m = {
    nodes: [node("x", "x", px), node("y", "y", p0), node("k", "m", b[0])],
    edges: [edge("x", "y", p1 - p0), edge("x", "k", b[1]), edge("y", "k", b[2])],
  };
  const T = (k) => {
      const t = [0, 0, 0, 0];
      for (const r of D.enumerate(m))
        if (k == null || r.v[2] === k) t[r.v[0] ? (r.v[1] ? 0 : 1) : r.v[1] ? 2 : 3] += r.w * N;
      return t;
    },
    o4 = (t) => or(t[0], t[1], t[2], t[3]);
  const lit = mh([
      [19, 8, 100, 46],
      [24, 231, 94, 658],
    ]),
    sim = mh([T(1), T(0)]);
  console.log(
    `\n■ 葉酸と神経管閉鎖不全(オッズ比)\n  論文: そのまま 0.65 / 合わせた 0.80(ロジスティック) / 表からの再計算 ${cr.toFixed(2)}・${lit.toFixed(2)}(MH) 層ごと ${or(19, 8, 100, 46).toFixed(2)}・${or(24, 231, 94, 658).toFixed(2)}\n  模型: そのまま ${o4(T()).toFixed(2)} / 合わせた ${sim.toFixed(2)} 層ごと ${o4(T(1)).toFixed(2)}・${o4(T(0)).toFixed(2)} / 最小の組 ${JSON.stringify(D.minimalSets(m))} / 矢印 x>y ${pc(p1 - p0)} x>k ${pc(b[1])} y>k ${pc(b[2])} 基本 ${pc(b[0])}`,
  );
  ck(JSON.stringify(D.minimalSets(m)) === "[[]]" && !D.check(m, ["k"]).ok, "何も合わせない。死産・中絶は禁じ手");
  ck(Math.abs(sim - 0.8) < 0.05 && Math.abs(o4(T()) - 0.65) < 0.02, "合わせるとオッズ比が1へ寄る");
}
// 4 COVID-19 の致命率 中国→イタリア(von Kügelgen 2021)。x=1 イタリア、a=1 高齢
{
  const it = [
      [0, 43],
      [0, 85],
      [0, 296],
      [0, 470],
      [1, 891],
      [3, 1453],
      [37, 1471],
      [114, 1785],
      [202, 1532],
    ],
    cn = [
      [0, 416],
      [1, 549],
      [7, 3619],
      [18, 7600],
      [38, 8571],
      [130, 10008],
      [309, 8583],
      [312, 3918],
      [208, 1408],
    ];
  const eff = (I, C) => {
      const n = (T) => T.reduce((a, r) => a + r[1], 0),
        f = (R, W) => R.reduce((a, r, i) => a + (r[0] / r[1]) * (W[i][1] / n(W)), 0);
      return { t: f(I, I) - f(C, C), nd: f(I, C) - f(C, C), ni: f(C, I) - f(C, C) };
    },
    e = eff(it, cn);
  console.log(
    `\n■ COVID-19 致命率\n  論文: 全体 +2.2 / 直接 −0.8 / 間接 +3.3\n  9階級の表から再計算: 全体 ${pc(e.t)} 直接 ${pc(e.nd)} 間接 ${pc(e.ni)}`,
  );
  ck(
    Math.abs(e.t - 0.022) < 1e-3 && Math.abs(e.nd + 0.008) < 1e-3 && Math.abs(e.ni - 0.033) < 1e-3,
    "論文の3つの値を再現",
  );
  for (const cut of [6, 7]) {
    const g = (T) => [T.slice(0, cut), T.slice(cut)].map((q) => q.reduce((a, r) => [a[0] + r[0], a[1] + r[1]], [0, 0])),
      I = g(it),
      C = g(cn),
      h = eff(I, C),
      nI = I[0][1] + I[1][1],
      nC = C[0][1] + C[1][1],
      aI = I[1][1] / nI,
      aC = C[1][1] / nC;
    const b = fit([
      [0, 0, C[0][1], C[0][0] / C[0][1]],
      [0, 1, C[1][1], C[1][0] / C[1][1]],
      [1, 0, I[0][1], I[0][0] / I[0][1]],
      [1, 1, I[1][1], I[1][0] / I[1][1]],
    ]);
    const m = {
        nodes: [node("x", "x", nI / (nI + nC)), node("a", "m", aC), node("y", "y", b[0])],
        edges: [edge("x", "a", aI - aC), edge("x", "y", b[1]), edge("a", "y", b[2])],
      },
      r = show(m, ["a"]);
    console.log(
      `  ${cut}0歳で2つに分ける: 表 全体 ${pc(h.t)} 直接 ${pc(h.nd)} 間接 ${pc(h.ni)}(若い方の致命率 中国 ${pc(C[0][0] / C[0][1])} イタリア ${pc(I[0][0] / I[0][1])})\n  模型(0.1%で頭打ちあり): 観察=本当 ${pc(r.tr)} 年齢で合わせた ${pc(r.aj)} 最小の組 ${r.sets} / 足し算だけなら 直接 ${pc(b[1])} 間接 ${pc((aI - aC) * b[2])} 基本 ${pc(b[0])}`,
    );
    if (cut === 7) {
      ck(r.sets === "[[]]" && !D.check(m, ["a"]).ok, "国の全体の影響には年齢を合わせない");
      nr(r.tr, 0.022, "致命率 全体の影響");
      nr(r.aj, -0.008, "致命率 直接の影響");
      ck(Math.sign(r.aj) < 0 && r.tr > 0, "符号が入れ替わる(シンプソンのパラドックス)");
    }
  }
}
// 5 肥満のパラドックス(Banack & Kaufman 2014 の仮想データ)。x 肥満、k 心血管病、u 測っていない原因、y 死亡
{
  const tg = [65 / 600, 130 / 750, 70 / 535, 155 / 615, 30 / 65, 45 / 130],
    wt = [600, 750, 535, 615, 65, 130];
  const cell = (p) => {
    const [u, c0, cx, cu, y0, yx, yk, yu] = p,
      o = [];
    const pk = (x, U) => c0 + cx * x + cu * U,
      py = (x, k, U) => y0 + yx * x + yk * k + yu * U;
    for (const x of [0, 1]) o.push((1 - u) * pk(x, 0) + u * pk(x, 1));
    for (const k of [0, 1])
      for (const x of [0, 1]) {
        const w = [0, 1].map((U) => (U ? u : 1 - u) * (k ? pk(x, U) : 1 - pk(x, U)));
        o.push((w[0] * py(x, k, 0) + w[1] * py(x, k, 1)) / (w[0] + w[1]));
      }
    return o;
  };
  const f3 = (c) =>
    `病気なし ${pc(c[3] - c[2])}(比 ${(c[3] / c[2]).toFixed(2)}) 病気あり ${pc(c[5] - c[4])}(比 ${(c[5] / c[4]).toFixed(2)})`;
  console.log(
    `\n■ 肥満のパラドックス(仮想データ)\n  論文: 全体 ${pc(200 / 750 - 100 / 600)}(比 1.60。論文の印刷は 1.63) ${f3(tg)}`,
  );
  // 6つの割合に合うように探した組(差分進化法。割合は0.1〜99.9%、矢印は0以上)。8つの値を6つの割合に合わせるので、答えは1つに決まらない(同じ近さの組が、yu 48〜64 の範囲で見つかった)
  const wi = { p: [0.128, 0.021, 0.117, 0.374, 0.101, 0.092, 0, 0.478] },
    b0 = fit([
      [0, 0, wt[2], tg[2]],
      [1, 0, wt[3], tg[3]],
      [0, 1, wt[4], tg[4]],
      [1, 1, wt[5], tg[5]],
    ]);
  console.log(`  測っていない原因なし: どちらの層も ${pc(b0[1])}`);
  console.log("  測っていない原因あり:", f3(cell(wi.p)), " u,c0,cx,cu,y0,yx,yk,yu =", wi.p.map(pc).join(" "));
  const [u, c0, cx, cu, y0, yx, yk, yu] = wi.p,
    m = {
      nodes: [node("x", "x", 750 / 1350), node("u", "u", u), node("k", "m", c0), node("y", "y", y0)],
      edges: [edge("x", "k", cx), edge("u", "k", cu), edge("x", "y", yx), edge("k", "y", yk), edge("u", "y", yu)],
    },
    r = show(m, ["k"]),
    g = D.adjust(m, D.exactRows(m), ["k"]).strata.map((s) => s.d);
  const ms = { nodes: m.nodes.map((n) => ({ ...n, role: n.id === "k" ? "s" : n.role })), edges: m.edges },
    rs = show(ms, []);
  console.log(
    `  核で計算: 全体 ${pc(r.ob)} 本当 ${pc(r.tr)} うち直接 ${pc(yx)} 層ごと ${g.map(pc).join("・")} 病気の人だけの記録 ${pc(rs.ob)} 最小の組 ${r.sets}、病気の人だけなら ${rs.sets}`,
  );
  ck(r.sets === "[[]]" && rs.sets === "[]", "全体の影響には何も合わせない。病気の人だけを見ると消せない");
  ck(rs.ob < 0 && yx > 0, "直接の害があっても、病気の人では守るように見える");
  nr(r.ob, 0.1, "肥満 全体の差");
  nr(rs.ob, tg[5] - tg[4], "肥満 病気の人の差");
}
// 6 塩分・血圧・蛋白尿(Luque-Fernandez 2019)。論文の式で連続値を作り、2値にして比べる
{
  const R = D.rng(11),
    z = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(2 * Math.PI * R()),
    n = 200000,
    L = Array.from({ length: n }, () => {
      const a = 65 + 5 * z(),
        s = a / 18 + z(),
        b = 1.05 * s + 2 * a + z(),
        p = 2 * b + 2.8 * s + z();
      return { a, s, b, p };
    });
  const ols = (ks) => {
    const mu = Object.fromEntries("asbp".split("").map((k) => [k, L.reduce((t, r) => t + r[k], 0) / n])),
      K = ks.length,
      A = ks.map((i) => [
        ...ks.map((j) => L.reduce((t, r) => t + (r[i] - mu[i]) * (r[j] - mu[j]), 0)),
        L.reduce((t, r) => t + (r[i] - mu[i]) * (r.b - mu.b), 0),
      ]);
    for (let i = 0; i < K; i++) {
      const p = A[i][i];
      for (let j = 0; j <= K; j++) A[i][j] /= p;
      for (let q = 0; q < K; q++)
        if (q !== i) {
          const f = A[q][i];
          for (let j = 0; j <= K; j++) A[q][j] -= f * A[i][j];
        }
    }
    return A[0][K];
  };
  const c = [ols(["s"]), ols(["s", "a"]), ols(["s", "a", "p"])];
  console.log(
    `\n■ 塩分・血圧・蛋白尿\n  論文(1,000人): 3.96 / 1.04 / −0.90(本当 1.05)\n  論文の式で20万人: ${c.map((v) => v.toFixed(2)).join(" / ")}`,
  );
  ck(Math.abs(c[1] - 1.05) < 0.03 && Math.abs(c[2] + 0.91) < 0.05, "論文の式の結果を再現");
  const md = Object.fromEntries("asbp".split("").map((k) => [k, L.map((r) => r[k]).sort((x, y) => x - y)[n / 2]])),
    B = L.map((r) => Object.fromEntries("asbp".split("").map((k) => [k, +(r[k] > md[k])])));
  const cnt = (ks, y) => {
    const g = {};
    for (const r of B) {
      const k = ks.map((i) => r[i]).join("");
      (g[k] ??= [0, 0])[1]++;
      g[k][0] += r[y];
    }
    return Object.entries(g).map(([k, v]) => [...k].map(Number).concat(v[1], v[0] / v[1]));
  };
  const fs = fit(cnt(["a"], "s")),
    fb = fit(cnt(["s", "a"], "b")),
    fp = fit(cnt(["s", "b"], "p"));
  const m = {
      nodes: [node("a", "m", 0.5), node("s", "x", fs[0]), node("b", "y", fb[0]), node("p", "m", fp[0])],
      edges: [
        edge("a", "s", fs[1]),
        edge("s", "b", fb[1]),
        edge("a", "b", fb[2]),
        edge("s", "p", fp[1]),
        edge("b", "p", fp[2]),
      ],
    },
    E = D.exactRows(m);
  const raw = { nodes: m.nodes, edges: m.edges },
    rw = B.map((r) => ({ v: [r.a, r.s, r.b, r.p], w: 1 })),
    P = (rows, Z) => pc(D.adjust(raw, rows, Z).d);
  console.log(
    `  中央値で2値にした20万人: ${P(rw, [])} / ${P(rw, ["a"])} / ${P(rw, ["a", "p"])}\n  模型: ${P(E, [])} / ${P(E, ["a"])} / ${P(E, ["a", "p"])} 本当 ${pc(D.exactTruth(m).d)} 最小の組 ${JSON.stringify(D.minimalSets(m))} 矢印 s>p ${pc(fp[1])} b>p ${pc(fp[2])} s>b ${pc(fb[1])}`,
  );
  ck(
    JSON.stringify(D.minimalSets(m)) === '[["a"]]' && !D.check(m, ["a", "p"]).ok,
    "年齢だけを合わせる。蛋白尿は禁じ手",
  );
  nr(D.adjust(m, E, ["a"]).d, D.adjust(raw, rw, ["a"]).d, "塩分 年齢で合わせた差");
  nr(D.adjust(m, E, ["a", "p"]).d, D.adjust(raw, rw, ["a", "p"]).d, "塩分 蛋白尿まで合わせた差");
}
// 7 ページに載せた値(board.html の「論文の例」)が、論文の値に近いか
console.log("\n■ ページの「論文の例」");
for (let i = 0; i < D.papers; i++) {
  const p = D.paper(i);
  for (const [t, Z, lit] of p.lit) {
    const m = typeof Z === "string" ? D.paper(i, Z).m : p.m,
      E = D.enumerate(m),
      z = typeof Z === "string" ? [] : Z,
      v = p.or ? D.odds(m, E, z) : D.adjust(m, E, z).d * 100;
    ck(
      p.or ? Math.abs(v - lit) < 0.02 : Math.abs(v - lit) < 3.1 && v * lit > 0,
      `${p.t} ${t} 論文 ${lit} → ${v.toFixed(2)}`,
    );
  }
  ck(!D.clamped(p.m).length, p.t + " 頭打ちなし");
}
console.log("\n数値がずれるもの:", far.join("、"));
console.log(ng ? "NG " + ng : "OK");
process.exit(ng ? 1 : 0);
