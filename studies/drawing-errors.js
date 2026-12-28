// 図の描き間違いが、合わせ方の答えと差の大きさをどれだけ狂わせるか。玉を流して気づけるか。 node studies/drawing-errors.js [矢印の強さの倍率]
const D = require("../src/dagsim.js");
const med = (a) => {
  const b = [...a].sort((x, y) => x - y);
  return b.length ? b[Math.floor(b.length / 2)] : NaN;
};
const has = (E, a, b) => E.some((e) => e.a === a && e.b === b),
  adj = (E, a, b) => has(E, a, b) || has(E, b, a);
const lat = (m) => new Set(D.by(m, "u")),
  sel = (m) => D.by(m, "s").length;
// 正規の上側確率からカイ二乗の近似(Wilson-Hilferty)
const phi = (z) => {
  const t = 1 / (1 + 0.2316419 * Math.abs(z)),
    d = 0.3989423 * Math.exp((-z * z) / 2),
    p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? p : 1 - p;
};
const chiP = (x, k) => phi((Math.cbrt(x / k) - (1 - 2 / (9 * k))) / Math.sqrt(2 / (9 * k)));
function indep(rows, a, b, Z) {
  // 層別の独立性のカイ二乗
  const g = new Map();
  for (const r of rows) {
    const k = Z.map((i) => r.v[i]).join("");
    let q = g.get(k);
    if (!q) g.set(k, (q = [0, 0, 0, 0]));
    q[r.v[a] * 2 + r.v[b]]++;
  }
  let x = 0,
    k = 0;
  for (const [p, q, r, s] of g.values()) {
    const n = p + q + r + s,
      u = (p + q) * (r + s) * (p + r) * (q + s);
    if (!u || n < 20) continue;
    x += (n * (p * s - q * r) ** 2) / u;
    k++;
  }
  return k ? chiP(x, k) : 1;
}
// 描いた図が「つながりはないはず」と言う組を、データで1つずつ試す
function claims(w) {
  const L = lat(w),
    T = D.topo(w),
    o = [];
  for (let j = 0; j < T.length; j++)
    for (let i = 0; i < j; i++) {
      const a = T[i],
        b = T[j];
      if (L.has(a) || L.has(b) || adj(w.edges, a, b)) continue;
      const Z = w.edges.filter((e) => e.b === b).map((e) => e.a);
      if (Z.some((z) => L.has(z))) continue;
      o.push([a, b, Z]);
    }
  return o;
}
const flag = (w, rows) => {
  const I = Object.fromEntries(w.nodes.map((n, i) => [n.id, i])),
    c = claims(w);
  return c.some(
    ([a, b, Z]) =>
      indep(
        rows,
        I[a],
        I[b],
        Z.map((z) => I[z]),
      ) <
      0.01 / c.length,
  );
};
const vs = (m) => {
  const o = [];
  for (const n of m.nodes) {
    const p = m.edges
      .filter((e) => e.b === n.id)
      .map((e) => e.a)
      .sort();
    p.forEach((a, i) => p.slice(i + 1).forEach((b) => adj(m.edges, a, b) || o.push(a + n.id + b)));
  }
  return o.sort().join();
};
const set = [];
for (let i = 0; i < D.stages; i++) set.push(["12問", D.stage(i).m]);
for (const lv of [1, 2, 3]) for (let s = 1; s <= 60; s++) set.push(["作問" + lv, D.gen(s, lv).m]);
const K = +(process.argv[2] || 1); // 矢印の強さの倍率
for (const [, m] of set) {
  m.edges.forEach((e) => (e.w *= K));
  m.nodes.forEach((n) => D.autoBase(m, n.id));
}
const ws = set.flatMap(([, m]) => m.edges.map((e) => Math.abs(e.w) * 100));
console.log(`倍率 ${K} 矢印の強さの中央値 ${med(ws).toFixed(0)}点`);
const R = {},
  F = { n: 0, 300: 0, 1000: 0, 3000: 0 };
let used = 0;
const nv = [],
  ne = [],
  per = [];
for (const [tag, m] of set) {
  if (sel(m) || !D.minimalSets(m).length) continue;
  used++;
  nv.push(m.nodes.length);
  ne.push(m.edges.length);
  const ex = D.exactRows(m),
    t = D.exactTruth(m).d,
    W = [],
    raw = Math.abs(D.adjust(m, ex, []).d - t),
    noU = !lat(m).size;
  const mk = (E) => ({ nodes: m.nodes, edges: E });
  m.edges.forEach((e, i) => {
    if (e.a === "x" && e.b === "y") return;
    const r = m.edges.filter((_, j) => j !== i);
    W.push(["矢印を忘れる", mk(r)]);
    if ((e.b !== "y" && e.a !== "x") || (e.a === "x" && e.b !== "y"))
      if (!D.cyc(mk(r), e.b, e.a)) W.push(["向きを逆にする", mk([...r, { a: e.b, b: e.a, w: e.w }])]);
  });
  const T = D.topo(m);
  T.forEach((a, i) =>
    T.slice(i + 1).forEach((b) => adj(m.edges, a, b) || W.push(["余分に足す", mk([...m.edges, { a, b, w: 0.3 }])])),
  );
  const dat = {};
  for (const n of [300, 1000, 3000]) dat[n] = D.simulate(m, n, 11);
  if (noU) {
    F.n++;
    for (const n of [300, 1000, 3000]) F[n] += flag(m, dat[n]);
  }
  const c = [0, 0];
  for (const [k, w] of W) {
    const q = (R[k] ||= {
      n: 0,
      none: 0,
      bad: 0,
      b: [],
      det: { n: 0, 300: 0, 1000: 0, 3000: 0 },
      eq: 0,
      bad_n: 0,
      bad3: 0,
      bad1: 0,
    });
    q.n++;
    if (k !== "余分に足す") c[1]++;
    const M = D.minimalSets(w);
    let bad = false;
    if (!M.length) q.none++;
    else {
      const Z = M[0];
      bad = !D.check(m, Z).ok;
      if (bad) {
        q.bad++;
        q.b.push(100 * Math.abs(D.adjust(m, ex, Z).d - t));
        if (k !== "余分に足す") c[0]++;
      }
    }
    if (noU) {
      q.det.n++;
      const f = {};
      for (const n of [300, 1000, 3000]) q.det[n] += f[n] = flag(w, dat[n]);
      if (vs(w) === vs(m) && k === "向きを逆にする") q.eq++;
      if (bad) {
        q.bad_n++;
        q.bad1 += f[1000];
        q.bad3 += f[3000];
      }
    }
  }
  per.push(c[0] / c[1]);
}
const pc = (a, b) => ((100 * a) / b).toFixed(0) + "%";
console.log(`図 ${used}枚 変数の中央値 ${med(nv)} 矢印 ${med(ne)}`);
for (const [k, q] of Object.entries(R))
  console.log(
    k,
    `n=${q.n} 合わせ方が誤り ${pc(q.bad, q.n)} 組なし ${pc(q.none, q.n)} ずれの中央値 ${med(q.b).toFixed(1)}点 10点以上 ${pc(q.b.filter((x) => x >= 10).length, q.bad)} | 気づける(測っていない変数なしの図 n=${q.det.n}) 300人 ${pc(q.det[300], q.det.n)} 1000人 ${pc(q.det[1000], q.det.n)} 3000人 ${pc(q.det[3000], q.det.n)}  答えも誤る例(${q.bad_n})のうち 1000人 ${pc(q.bad1, q.bad_n)} 3000人 ${pc(q.bad3, q.bad_n)}  原理的に区別不能 ${pc(q.eq, q.det.n)}`,
  );
console.log(
  `正しい図を疑ってしまう割合(n=${F.n}) 300 ${pc(F[300], F.n)} 1000 ${pc(F[1000], F.n)} 3000 ${pc(F[3000], F.n)}`,
);
console.log(`1枚の図で、忘れる・逆にすると答えが狂う矢印の割合の中央値 ${med(per).toFixed(2)}`);
