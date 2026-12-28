// 連続変数のDAGの核(scales.html 用)。値 = 平均 + Σ 強さ×(親の値 − 親の平均) + ばらつき(正規分布)。図の判定は dagsim.js を使う
// あり・なしの変数(b2)は、落ちた位置が0より右なら「あり」。位置 = log(割合/(1−割合)) + Σ 強さ×(…) + ロジスティック分布のばらつき。これはロジスティック回帰と同じ式
// 矢印の q は「平均から離れるほど」効く強さ(V字)。根の変数から出る矢印だけに付ける。数は教材用の作りもの(塩分の例だけは論文の式)
// 矢印の g は効き方の違い(交互作用) { m: 効き方を変える変数, k: 強さ, c: 境目, s: 1なら境目より上・−1なら下 }。強さに k×(境目からの離れ) を足す
(function (root, f) {
  if (typeof module === "object") module.exports = f(require("./dagsim.js"));
  else root.DagCont = f(root.DagSim);
})(this, function (D) {
  const EV = Math.sqrt(2 / Math.PI); // 標準正規分布の |z| の平均
  // nodes: [id, 名前, 役割, x, y, 平均, ばらつき, 単位] / edges: [元, 先, 強さ, V字の強さ]
  const lg = (p) => Math.log(p / (1 - p)),
    ex = (v) => 1 / (1 + Math.exp(-v));
  const make = (N, E, per = 1) => ({
    per,
    nodes: N.map(([id, name, role, x, y, mean, sd, unit]) => ({
      id,
      name,
      role,
      x,
      y,
      mean,
      sd: sd === "b" ? 0 : sd,
      unit: unit || "",
      b2: sd === "b",
      base: 0.5,
    })),
    edges: E.map(([a, b, w, q, g]) => ({ a, b, w, q: q || 0, g: g || null })),
  });
  const plan = (m) => {
    const I = Object.fromEntries(m.nodes.map((n, i) => [n.id, i]));
    return {
      I,
      o: D.topo(m).map((i) => I[i]),
      pa: m.nodes.map((n) =>
        m.edges.filter((e) => e.b === n.id).map((e) => [I[e.a], e.w, e.q, e.g && { ...e.g, i: I[e.g.m] }]),
      ),
    };
  };
  const extra = (g, v) => g.k * Math.max(0, g.s * (v - g.c));
  // 親の値から決まる、玉を落とす位置(漏斗の位置)
  const mu = (m, P, i, v) => {
    let s = m.nodes[i].b2 ? lg(m.nodes[i].mean) : m.nodes[i].mean;
    for (const [a, w, q, g] of P.pa[i]) {
      const d = v[a] - (m.nodes[a].ctr ?? m.nodes[a].mean);
      if (g) s += extra(g, v[g.i]) * (m.nodes[a].b2 ? v[a] : d);
      s += w * d + (q ? q * (Math.abs(d / m.nodes[a].sd) - EV) : 0);
    }
    return s;
  };
  // f: 漏斗の位置, l: 落ちた位置, v: 記録される値。force を渡すと、薬の値だけを置き換えて流す(乱数の使い方は同じ)
  function simulate(m, N, seed = 1, force = null) {
    const P = plan(m),
      r = D.rng(seed),
      z = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()),
      rows = [],
      x = P.I[D.X(m)],
      any = m.nodes.some((n) => n.b2);
    for (let k = 0; k < N; k++) {
      const v = new Array(m.nodes.length).fill(0),
        f = [...v],
        l = any ? [...v] : v;
      for (const i of P.o) {
        f[i] = mu(m, P, i, v);
        if (m.nodes[i].b2) {
          l[i] = f[i] + lg(Math.min(1 - 1e-12, Math.max(1e-12, r())));
          v[i] = l[i] > 0 ? 1 : 0;
        } else l[i] = v[i] = f[i] + m.nodes[i].sd * z();
        if (force && i === x) v[i] = force(v[i]);
      }
      rows.push({ v, f, l });
    }
    return rows;
  }
  const NX = 60000,
    SEED = 20261223,
    yb = (m) => m.nodes.find((n) => n.role === "y").b2,
    xb = (m) => m.nodes.find((n) => n.role === "x").b2;
  const key = (m) =>
      JSON.stringify([
        m.per,
        m.nodes.map((n) => [n.id, n.mean, n.sd, n.b2, n.ctr]),
        m.edges.map((e) => [e.a, e.b, e.w, e.q, e.g]),
      ]),
    tm = new Map();
  // 薬の値を全員分そろえて置き換えたときの、「あり」の割合
  const risk = (m, force, N = NX) => {
    const y = m.nodes.findIndex((n) => n.role === "y");
    return simulate(m, N, SEED, force).reduce((a, r) => a + ex(r.f[y]), 0) / N;
  };
  // 本当の割合2つ [使わない(少ない), 使う(多い)]。量のときは、一人ひとりの量を per/2 ずつ前後にずらす
  function risks(m) {
    const k = key(m);
    if (!tm.has(k)) {
      if (tm.size > 40) tm.clear();
      const h = m.per / 2;
      tm.set(k, xb(m) ? [risk(m, () => 0), risk(m, () => 1)] : [risk(m, (v) => v - h), risk(m, (v) => v + h)]);
    }
    return tm.get(k);
  }
  // 薬の量を1増やしたときの本当の変化 = 因果の道ごとの強さの積の合計
  function truth(m) {
    if (yb(m)) {
      const [a, b] = risks(m);
      return (b - a) / (xb(m) ? 1 : m.per);
    }
    const x = D.X(m),
      t = { [x]: 1 };
    for (const i of D.topo(m))
      if (i !== x) t[i] = m.edges.filter((e) => e.b === i).reduce((a, e) => a + (t[e.a] || 0) * e.w, 0);
    return t[D.Y(m)];
  }
  const cuts = (a, K) => {
    const s = [...a].sort((p, q) => p - q);
    return Array.from({ length: K - 1 }, (_, i) => s[Math.floor(((i + 1) * s.length) / K)]);
  };
  const bin = (c, v) => {
    let k = 0;
    while (k < c.length && v >= c[k]) k++;
    return k;
  };
  // ロジスティック回帰(ニュートン法)。値は平均0・ばらつき1にそろえてから解く。人数が少なく分かれきるときのために、ごく弱い引き戻しを入れる
  function fit(rows, ks, yi) {
    const col = (r, i) => (typeof i === "function" ? i(r) : r.v[i]),
      n = rows.length,
      p = ks.length + 1,
      M = ks.map((i) => rows.reduce((a, r) => a + col(r, i), 0) / n),
      S = ks.map((i, j) => Math.sqrt(rows.reduce((a, r) => a + (col(r, i) - M[j]) ** 2, 0) / n) || 1),
      U = rows.map((r) => [1, ...ks.map((i, j) => (col(r, i) - M[j]) / S[j])]),
      b = new Array(p).fill(0);
    let V;
    for (let it = 0; it < 30; it++) {
      const A = Array.from({ length: p }, (_, i) =>
          Array.from({ length: 2 * p }, (_, j) => (j === p + i ? 1 : i === j && i ? 0.01 : 0)),
        ),
        g = b.map((v, i) => (i ? -0.01 * v : 0));
      U.forEach((u, k) => {
        let e = 0;
        for (let i = 0; i < p; i++) e += b[i] * u[i];
        const q = ex(e),
          w = Math.max(1e-9, q * (1 - q)),
          d = rows[k].v[yi] - q;
        for (let i = 0; i < p; i++) {
          g[i] += d * u[i];
          for (let j = 0; j < p; j++) A[i][j] += w * u[i] * u[j];
        }
      });
      for (let i = 0; i < p; i++) {
        const q = A[i][i];
        for (let j = 0; j < 2 * p; j++) A[i][j] /= q;
        for (let k = 0; k < p; k++)
          if (k !== i) {
            const f = A[k][i];
            for (let j = 0; j < 2 * p; j++) A[k][j] -= f * A[i][j];
          }
      }
      V = A.map((r) => r.slice(p));
      let mx = 0;
      for (let i = 0; i < p; i++) {
        const d = Math.max(
          -2,
          Math.min(
            2,
            V[i].reduce((a, v, j) => a + v * g[j], 0),
          ),
        );
        b[i] += d;
        mx = Math.max(mx, Math.abs(d));
      }
      if (mx < 1e-8) break;
    }
    return { b, V, U, M, S };
  }
  // 結果が「あり・なし」のとき。割合の差(量なら1あたり)を返す。K=0 はロジスティック回帰で全員の割合を2通り予測し、その差をとる(標準化)
  function slope2(m, rows, Z, K) {
    const P = plan(m),
      xi = P.I[D.X(m)],
      yi = P.I[D.Y(m)],
      zi = Z.map((z) => P.I[z]),
      n = rows.length,
      two = xb(m),
      mean = (i) => rows.reduce((a, r) => a + r.v[i], 0) / n,
      base = { n, K, lost: 0, mx: mean(xi), my: mean(yi) };
    if (zi.length && !K) {
      const F = fit(rows, [xi, ...zi], yi),
        g = new Array(F.b.length).fill(0),
        h = two ? 1 : m.per;
      let d = 0;
      for (const u of F.U) {
        let r = 0;
        F.b.forEach((v, i) => {
          if (i !== 1) r += v * u[i];
        });
        const c = two ? [(0 - F.M[0]) / F.S[0], (1 - F.M[0]) / F.S[0]] : [u[1] - h / 2 / F.S[0], u[1] + h / 2 / F.S[0]],
          q = c.map((v) => ex(r + F.b[1] * v)),
          w = q.map((v) => v * (1 - v));
        d += q[1] - q[0];
        for (let i = 0; i < g.length; i++) g[i] += i === 1 ? w[1] * c[1] - w[0] * c[0] : (w[1] - w[0]) * u[i];
      }
      let v = 0;
      g.forEach((a, i) => g.forEach((b, j) => (v += a * b * F.V[i][j])));
      return {
        ...base,
        d: d / n / h,
        ci: (1.96 * Math.sqrt(Math.max(0, v))) / n / h,
        cells: [],
        or: Math.exp((F.b[1] / F.S[0]) * h),
      };
    }
    if (!two) return null;
    const cs = zi.map((i) =>
        m.nodes[i].b2
          ? [0.5]
          : cuts(
              rows.map((r) => r.v[i]),
              K,
            ),
      ),
      g = new Map();
    for (const r of rows) {
      const k = zi.map((i, j) => bin(cs[j], r.v[i])).join("-");
      let q = g.get(k);
      if (!q) g.set(k, (q = { k, c: [0, 0], s: [0, 0], z: [zi.map(() => 0), zi.map(() => 0)] }));
      const t = r.v[xi];
      q.c[t]++;
      q.s[t] += r.v[yi];
      zi.forEach((i, j) => (q.z[t][j] += r.v[i]));
    }
    const L = [...g.values()].sort((a, b) => a.k.localeCompare(b.k, "en", { numeric: true }));
    let N = 0,
      d = 0,
      v = 0;
    for (const q of L) {
      q.n = q.c[0] + q.c[1];
      q.p = q.s.map((s, t) => s / q.c[t]);
      q.z = q.z.map((a, t) => a.map((s) => s / q.c[t]));
      q.d = q.p[1] - q.p[0];
      if (!q.c[0] || !q.c[1]) {
        base.lost += q.n;
        continue;
      }
      N += q.n;
      d += q.n * q.d;
      for (const t of [0, 1]) {
        const e = (q.s[t] + 0.5) / (q.c[t] + 1);
        v += (q.n ** 2 * e * (1 - e)) / q.c[t];
      }
    }
    const o = { ...base, d: N ? d / N : NaN, ci: N ? (1.96 * Math.sqrt(v)) / N : NaN, cells: L, cuts: cs };
    if (!zi.length) {
      const p = L[0].p;
      o.or = p[1] / (1 - p[1]) / (p[0] / (1 - p[0]));
    }
    return o;
  }
  // 効き方の違い。変数 mod の範囲(cs は境目の並び)ごとの、本当の割合 [少ない・使わない, 多い・使う] と人数
  const bm = new Map();
  function truthBy(m, mod, cs) {
    const k = key(m) + mod;
    if (!bm.has(k)) {
      if (bm.size > 6) bm.clear();
      const h = m.per / 2,
        t = xb(m),
        y = m.nodes.findIndex((n) => n.role === "y"),
        z = m.nodes.findIndex((n) => n.id === mod),
        A = simulate(m, NX, SEED, t ? () => 0 : (v) => v - h),
        B = simulate(m, NX, SEED, t ? () => 1 : (v) => v + h);
      bm.set(
        k,
        A.map((r, i) => [r.v[z], ex(r.f[y]), ex(B[i].f[y])]),
      );
    }
    const o = Array.from({ length: cs.length + 1 }, () => ({ n: 0, p: [0, 0], v: 0 }));
    for (const [v, a, b] of bm.get(k)) {
      const q = o[bin(cs, v)];
      q.n++;
      q.v += v;
      q.p[0] += a;
      q.p[1] += b;
    }
    return o.map((q) => ({ n: q.n / NX, v: q.v / q.n, p: q.p.map((a) => a / q.n), d: (q.p[1] - q.p[0]) / q.n }));
  }
  // 流した玉から、範囲ごとの差を求める。Z があれば、範囲の中で回帰して合わせる
  const scale = (m) => (xb(m) ? 1 : m.per);
  function bandsBy(m, rows, mod, cs, Z) {
    const z = m.nodes.findIndex((n) => n.id === mod),
      x = m.nodes.findIndex((n) => n.role === "x"),
      g = Array.from({ length: cs.length + 1 }, () => []);
    for (const r of rows) g[bin(cs, r.v[z])].push(r);
    return g.map((a) => {
      const u = a.reduce((p, r) => p + r.v[x], 0),
        o = { n: a.length, d: NaN, ci: NaN };
      if (a.length < 8 || (xb(m) && (u < 3 || a.length - u < 3))) return o;
      const r = xb(m) || Z.length ? slope(m, a, Z, 0) : slope(m, a);
      return { ...o, d: r.d * scale(m), ci: r.ci * scale(m) };
    });
  }
  // 全員をまとめた回帰の式が予測する、範囲ごとの差。prod なら、薬と mod の掛け算の項も入れる
  function predBy(m, rows, mod, cs, Z, prod) {
    const P = plan(m),
      xi = P.I[D.X(m)],
      zi = [...new Set([mod, ...Z])].map((i) => P.I[i]),
      mi = P.I[mod],
      ks = [xi, ...zi],
      y = P.I[D.Y(m)];
    if (prod) ks.push((r) => (r.v[xi] - m.nodes[xi].mean) * (r.v[mi] - m.nodes[mi].mean));
    const F = fit(rows, ks, y),
      b = F.b.slice(1).map((v, j) => v / F.S[j]),
      b0 = F.b[0] - b.reduce((a, v, j) => a + v * F.M[j], 0),
      h = m.per / 2,
      o = Array.from({ length: cs.length + 1 }, () => [0, 0]),
      at = (r, x) => {
        let e = b0 + b[0] * x;
        zi.forEach((i, j) => (e += b[1 + j] * r.v[i]));
        if (prod) e += b[b.length - 1] * (x - m.nodes[xi].mean) * (r.v[mi] - m.nodes[mi].mean);
        return ex(e);
      };
    for (const r of rows) {
      const q = o[bin(cs, r.v[mi])],
        x = r.v[xi];
      q[0]++;
      q[1] += xb(m) ? at(r, 1) - at(r, 0) : at(r, x + h) - at(r, x - h);
    }
    return o.map(([n, d]) => (n ? d / n : NaN));
  }
  // 気をつける範囲の答え: 本当の差が thr 以上の範囲の数(ask.s = −1 なら低い方から、1なら高い方から)
  function answer(p, m = p.m) {
    const a = p.ask,
      t = truthBy(m, a.m, a.cs),
      u = a.s < 0 ? t : [...t].reverse();
    let k = 0;
    while (k < u.length && u[k].d >= a.thr) k++;
    return k;
  }
  // 傾きを求める。K: 棚の仕切りで分ける区画の数(同じ人数ずつ)。0 なら直線で合わせる(重回帰)。Z が空なら、そのままの傾き
  function slope(m, rows, Z = [], K = 0) {
    if (yb(m)) {
      const r = slope2(m, rows, Z, K);
      if (r) return r;
    } // 量(連続値)を区画に分けるときだけ、下の式で割合の傾きを求める
    const P = plan(m),
      xi = P.I[D.X(m)],
      yi = P.I[D.Y(m)],
      zi = Z.map((z) => P.I[z]),
      n = rows.length;
    if (zi.length && !K) {
      // 正規方程式を解く
      const ks = [xi, ...zi],
        p = ks.length,
        M = [...ks, yi].map((i) => rows.reduce((a, r) => a + r.v[i], 0) / n),
        A = Array.from({ length: p }, () => new Array(p + 1).fill(0)),
        B = Array.from({ length: p }, (_, i) => Array.from({ length: p }, (_, j) => +(i === j)));
      let yy = 0;
      for (const r of rows) {
        const d = ks.map((i, j) => r.v[i] - M[j]),
          y = r.v[yi] - M[p];
        yy += y * y;
        for (let i = 0; i < p; i++) {
          for (let j = 0; j < p; j++) A[i][j] += d[i] * d[j];
          A[i][p] += d[i] * y;
        }
      }
      const b0 = A.map((r) => r[p]);
      for (let i = 0; i < p; i++) {
        const q = A[i][i];
        for (let j = 0; j <= p; j++) A[i][j] /= q;
        for (let j = 0; j < p; j++) B[i][j] /= q;
        for (let k = 0; k < p; k++)
          if (k !== i) {
            const f = A[k][i];
            for (let j = 0; j <= p; j++) A[k][j] -= f * A[i][j];
            for (let j = 0; j < p; j++) B[k][j] -= f * B[i][j];
          }
      }
      const b = A.map((r) => r[p]),
        rss = yy - b.reduce((a, v, i) => a + v * b0[i], 0);
      return {
        d: b[0],
        ci: 1.96 * Math.sqrt((Math.max(0, rss) / Math.max(1, n - p - 1)) * B[0][0]),
        cells: [],
        K: 0,
        n,
        mx: M[0],
        my: M[p],
      };
    }
    const cs = zi.map((i) =>
        cuts(
          rows.map((r) => r.v[i]),
          K,
        ),
      ),
      g = new Map();
    for (const r of rows) {
      const k = zi.map((i, j) => bin(cs[j], r.v[i])).join("-");
      let q = g.get(k);
      if (!q) g.set(k, (q = { k, n: 0, x: 0, y: 0, xx: 0, xy: 0, yy: 0, lo: Infinity, hi: -Infinity }));
      const x = r.v[xi],
        y = r.v[yi];
      q.n++;
      const dx = x - q.x,
        dy = y - q.y;
      q.x += dx / q.n;
      q.y += dy / q.n;
      q.xx += dx * (x - q.x);
      q.xy += dx * (y - q.y);
      q.yy += dy * (y - q.y);
      q.lo = Math.min(q.lo, x);
      q.hi = Math.max(q.hi, x);
    }
    const L = [...g.values()].sort((a, b) => a.k.localeCompare(b.k, "en", { numeric: true }));
    let xx = 0,
      xy = 0,
      yy = 0,
      mx = 0,
      my = 0,
      lost = 0;
    for (const q of L) {
      q.d = q.xx > 0 ? q.xy / q.xx : NaN;
      if (q.n < 2) lost += q.n;
      xx += q.xx;
      xy += q.xy;
      yy += q.yy;
      mx += (q.x * q.n) / n;
      my += (q.y * q.n) / n;
    }
    const d = xy / xx;
    return {
      d,
      ci: 1.96 * Math.sqrt(Math.max(0, yy - d * xy) / Math.max(1, n - L.length - 1) / xx),
      cells: L,
      cuts: cs,
      K,
      n,
      lost,
      mx,
      my,
    };
  }
  // 玉を無限に流したときの近似(6万個を流して求める)。同じ問いは覚えておく
  const big = new Map(),
    memo = new Map();
  function rowsX(m) {
    const k = key(m);
    if (!big.has(k)) {
      if (big.size > 6) {
        big.clear();
        memo.clear();
      }
      const R = simulate(m, NX, SEED),
        y = m.nodes.findIndex((n) => n.role === "y");
      if (yb(m) && !m.edges.some((e) => e.a === m.nodes[y].id)) for (const r of R) r.v[y] = ex(r.f[y]);
      big.set(k, R);
    }
    return big.get(k);
  } // あり・なしは、くじの結果ではなく割合そのものを使い、ばらつきを減らす
  const full = (m, Z, K) => {
    const R = rowsX(m),
      s = key(m) + "|" + [...Z].sort() + "|" + (Z.length ? K : "");
    if (!memo.has(s)) {
      const { d, or } = slope(m, R, Z, K);
      memo.set(s, { d, or });
    }
    return memo.get(s);
  };
  const exact = (m, Z = [], K = 0) => full(m, Z, K).d;
  // オッズ比。crude: そのまま, adj: Zで合わせた, all: 全員で比べた本当の値, same: 同じ条件の人どうしの本当の値(途中の変数があるときは出さない)
  function odds(m, Z) {
    const [a, b] = risks(m),
      x = D.X(m),
      y = D.Y(m),
      h = xb(m) ? 1 : m.per,
      w = m.edges.filter((e) => e.a === x);
    return {
      crude: xb(m)
        ? full(m, [], 0).or
        : Math.exp(
            (({ b, S }) => (b[1] / S[0]) * h)(
              fit(
                rowsX(m),
                [m.nodes.findIndex((n) => n.id === x)],
                m.nodes.findIndex((n) => n.id === y),
              ),
            ),
          ),
      adj: Z.length ? full(m, Z, 0).or : null,
      all: b / (1 - b) / (a / (1 - a)),
      same: w.length === 1 && w[0].b === y && !w[0].g ? Math.exp(w[0].w * h) : null,
    };
  }
  // 全体のばらつき(目盛りの幅を決める)
  function spread(m) {
    const R = simulate(m, 4000, 5);
    return Object.fromEntries(
      m.nodes.map((n, i) => {
        const a = R.map((r) => r.v[i]),
          u = a.reduce((p, q) => p + q, 0) / a.length;
        if (n.b2)
          return [
            n.id,
            {
              m: u,
              s: Math.sqrt(u * (1 - u)) || 0.01,
              l: Math.sqrt(R.reduce((p, r) => p + r.l[i] ** 2, 0) / R.length),
            },
          ];
        return [n.id, { m: n.mean, s: Math.sqrt(a.reduce((p, q) => p + (q - u) ** 2, 0) / a.length) }];
      }),
    );
  }
  // 観察の傾きは、本当より大きい(1)・ほぼ同じ(0)・小さい(-1)か。薬と結果のばらつきでそろえて比べる
  function direction(m) {
    const s = spread(m),
      b = ((exact(m) - truth(m)) * s[D.X(m)].s) / s[D.Y(m)].s;
    return { b, dir: b > 0.06 ? 1 : b < -0.06 ? -1 : 0 };
  }
  // 仕切りで合わせたあとに残る偏りの割合(そのままの偏りを1とする)
  const left = (m, Z, K) => {
    const t = truth(m),
      a = exact(m) - t;
    return direction(m).dir ? Math.abs((exact(m, Z, K) - t) / a) : 0;
  };

  const Q = [
    {
      t: "体重に合わせて量を決める",
      per: 100,
      n: [
        ["w", "体重", "m", 360, 65, 60, 10, "kg"],
        ["x", "薬の量", "x", 170, 245, 300, 40, "mg"],
        ["y", "血中濃度", "y", 520, 390, 20, 2, "mg/L"],
      ],
      e: [
        ["w", "x", 5],
        ["w", "y", -0.25],
        ["x", "y", 0.04],
      ],
      h: "体重の重い人は量が多く、同じ量でも濃度は低めです。",
      d: "体重が、薬の量と血中濃度の両方に効いています(交絡)。重い人ほど量を多くしたので、そのまま見ると、量を増やしても濃度がほとんど上がらないように見えます。体重で合わせると、本当の傾きが現れます。",
    },
    {
      t: "二つに分けるだけでは足りない",
      rf: "royston",
      per: 10,
      n: [
        ["a", "年齢", "m", 360, 65, 65, 10, "歳"],
        ["x", "薬の量", "x", 170, 245, 20, 4, "mg"],
        ["y", "血圧", "y", 520, 390, 140, 6, "mmHg"],
      ],
      e: [
        ["a", "x", 0.6],
        ["a", "y", 1],
        ["x", "y", -0.5],
      ],
      h: "同じ「高齢」の区画の中にも、66歳と90歳がいます。仕切りを増やして比べてください。",
      d: "高齢の人ほど血圧が高く、薬の量も多い、という強い交絡です。年齢を「高い・低い」の2つに分けても、区画の中に年齢の差が残るので、薬が血圧を上げるように見えたままです(残った交絡)。細かく分けるか、目盛りどおりに合わせると、血圧を下げる働きが見えます。",
    },
    {
      t: "途中の目盛り",
      per: 10,
      n: [
        ["a", "年齢", "m", 560, 95, 65, 10, "歳"],
        ["x", "薬の量", "x", 190, 80, 100, 20, "mg"],
        ["m", "血中濃度", "m", 200, 270, 10, 2, "mg/L"],
        ["y", "血圧の低下", "y", 520, 390, 15, 4, "mmHg"],
      ],
      e: [
        ["a", "x", -1.5],
        ["x", "m", 0.1],
        ["m", "y", 1.5],
        ["a", "y", 0.3],
      ],
      h: "血中濃度は、薬が効く途中にあります。",
      d: "血中濃度は、薬が効く途中の変数(媒介)です。同じ濃度の人どうしで比べると、量の働きが消えて見えます。合わせるのは年齢だけです。",
    },
    {
      t: "論文の例 塩分・血圧・蛋白尿",
      per: 1,
      n: [
        ["a", "年齢", "m", 550, 65, 65, 5, "歳"],
        ["x", "塩分", "x", 190, 90, 65 / 18, 1, "g/日"],
        ["y", "血圧", "y", 540, 245, (1.05 * 65) / 18 + 130, 1, "mmHg"],
        ["p", "蛋白尿", "m", 260, 390, 2 * ((1.05 * 65) / 18 + 130) + (2.8 * 65) / 18, 1, ""],
      ],
      e: [
        ["a", "x", 1 / 18],
        ["a", "y", 2],
        ["x", "y", 1.05],
        ["x", "p", 2.8],
        ["y", "p", 2],
      ],
      h: "蛋白尿には、塩分と血圧の両方から矢印が入っています。",
      d: "年齢だけで合わせると、論文が式に入れた本当の値1.05が戻ります。蛋白尿は合流点で、合わせると傾きがマイナスになり、塩分が血圧を下げるように見えます。変数を多く入れるほどよい、とは言えない例です。",
      src: [["luque", "取ったもの: DAG(図3)、データを作る式(Box 3)、血圧に対する塩分の傾き(表2)"]],
      lit: [
        ["そのままの傾き", [], 3.96],
        ["年齢で合わせた傾き", ["a"], 1.04],
        ["年齢と蛋白尿で合わせた傾き", ["a", "p"], -0.9],
      ],
      nt: "論文の値は1,000人を1回作った結果で、この図の値は同じ式で6万人を流した結果です。そのままの傾きの違いは、1,000人を1回だけ作ったときのばらつきの範囲です。",
    },
    {
      t: "棚を二段にする",
      per: 100,
      n: [
        ["r", "腎機能", "m", 200, 60, 80, 20, "mL/分"],
        ["w", "体重", "m", 540, 75, 60, 10, "kg"],
        ["x", "薬の量", "x", 170, 260, 500, 40, "mg"],
        ["y", "血中濃度", "y", 520, 390, 30, 3, "mg/L"],
      ],
      e: [
        ["r", "x", 3],
        ["w", "x", 5],
        ["r", "y", -0.15],
        ["w", "y", -0.2],
        ["x", "y", 0.04],
      ],
      h: "裏の道は2本あります。両方の棚で分けると、区画の数は掛け算で増えます。",
      d: "腎機能と体重が、別々の裏の道を作ります。両方で合わせる必要があります。棚の仕切りが5つずつなら25区画、10ずつなら100区画になり、玉が少ないと1区画に数個しか入らず、結果がばらつきます。",
    },
    {
      t: "両はしだけが違う",
      per: 10,
      n: [
        ["b", "体格の指数", "m", 360, 65, 23, 3.5, ""],
        ["x", "薬の量", "x", 170, 245, 100, 12, "mg"],
        ["y", "副作用の点数", "y", 520, 390, 30, 4, "点"],
      ],
      e: [
        ["b", "x", 0, -18],
        ["b", "y", 0, 6],
        ["x", "y", 0.1],
      ],
      h: "やせた人と太った人の両方で、量が少なく、点数が高くなっています。直線はこの形を表せますか。",
      d: "体格が両はしに寄るほど量を減らし、両はしほど副作用が多い、V字の交絡です。直線で合わせる方法は、右上がりか右下がりの関係しか消せないので、偏りがそのまま残ります。棚で細かく分ける方法は、形を決めつけないので消せます。",
    },
    {
      t: "Mの字の罠",
      per: 10,
      n: [
        ["a", "家族歴", "u", 150, 60, 50, 10, "点"],
        ["b", "生活習慣", "u", 570, 60, 50, 10, "点"],
        ["k", "検査の点数", "m", 360, 165, 50, 4, "点"],
        ["x", "薬の量", "x", 160, 290, 100, 8, "mg"],
        ["y", "回復の点数", "y", 540, 400, 50, 5, "点"],
      ],
      e: [
        ["a", "x", 1.6],
        ["a", "k", 1],
        ["b", "k", 1],
        ["b", "y", 1],
        ["x", "y", 0.2],
      ],
      h: "検査の点数は、薬より前に決まりますが、2本の矢印がぶつかる所です。",
      d: "検査の点数は合流点です。何もしなければ道は閉じています。合わせると道が開き、傾きがずれます(Mバイアス)。細かく分けるほど、かえって偏りは大きくなります。",
    },
    {
      t: "目盛りの粗い物差し",
      per: 10,
      imp: true,
      n: [
        ["u", "真の腎機能", "u", 360, 60, 80, 20, "mL/分"],
        ["k", "検査値", "m", 580, 190, 80, 15, "mL/分"],
        ["x", "薬の量", "x", 160, 245, 100, 15, "mg"],
        ["y", "回復の点数", "y", 500, 390, 50, 5, "点"],
      ],
      e: [
        ["u", "k", 1],
        ["u", "x", 1],
        ["u", "y", 0.5],
        ["x", "y", 0.1],
      ],
      h: "医師は、検査値ではなく真の状態に近いものを見て量を決めています。検査値には誤差があります。",
      d: "検査値は、真の腎機能に誤差が乗った物差しです。検査値で合わせると偏りは減りますが、なくなりません(測定の誤差による残った交絡)。もし医師が検査値だけを見て量を決めていたなら、検査値で合わせれば足ります。どちらかは、データではなく、量の決め方を知る人に聞かないと分かりません。",
    },
    // ここから、結果が「あり・なし」(b)。平均の欄は、ふつうの人での割合
    {
      t: "腎機能を見て薬を選ぶ",
      per: 1,
      n: [
        ["r", "腎機能", "m", 360, 65, 70, 20, "mL/分"],
        ["x", "薬Aを使う", "x", 170, 245, 0.5, "b"],
        ["y", "副作用", "y", 520, 390, 0.12, "b"],
      ],
      e: [
        ["r", "x", 0.05],
        ["r", "y", -0.05],
        ["x", "y", 0.8],
      ],
      h: "腎機能の低い人は副作用が出やすく、薬Aを避けられています。",
      d: "腎機能の低い人には薬Aを避けていたので、薬Aの人には、もともと副作用の出にくい人が集まりました(交絡)。そのまま比べると薬Aは安全に見えますが、腎機能で合わせると、副作用を増やしていたことが分かります。",
    },
    {
      t: "腎機能に合わせて減らした量",
      per: 100,
      n: [
        ["r", "腎機能", "m", 360, 65, 70, 20, "mL/分"],
        ["x", "薬の量", "x", 170, 245, 300, 50, "mg"],
        ["y", "副作用", "y", 520, 390, 0.15, "b"],
      ],
      e: [
        ["r", "x", 3],
        ["r", "y", -0.05],
        ["x", "y", 0.008],
      ],
      h: "腎機能の低い人ほど量を減らしていますが、それでも副作用は多めです。",
      d: "腎機能の低い人ほど量が少なく、副作用は多い、という交絡です。そのまま見ると、量が多いほど副作用が少ないように見えます。腎機能で合わせると、量が多いほど副作用が増える、本当の関係が現れます。",
    },
    {
      t: "途中の血中濃度",
      per: 1,
      n: [
        ["r", "腎機能", "m", 540, 85, 70, 20, "mL/分"],
        ["x", "薬Bを使う", "x", 180, 100, 0.5, "b"],
        ["m", "血中濃度", "m", 300, 260, 10, 2, "mg/L"],
        ["y", "副作用", "y", 520, 390, 0.15, "b"],
      ],
      e: [
        ["r", "x", -0.05],
        ["x", "m", 2.5],
        ["r", "m", -0.11],
        ["m", "y", 0.4],
      ],
      h: "血中濃度は、薬を飲んだあとに決まる値です。腎機能は、薬を選ぶ前に決まっています。",
      d: "血中濃度は、薬Bが副作用を起こす途中の変数(媒介)です。同じ濃度の人どうしで比べると、薬Bの影響が消えて見えます。腎機能の低い人に薬Bを多く使っていたので、腎機能で合わせます。",
    },
    {
      t: "低すぎても、高すぎても",
      per: 1,
      n: [
        ["k", "カリウム", "m", 360, 65, 4.2, 0.5, "mEq/L"],
        ["x", "薬Cを使う", "x", 170, 245, 0.5, "b"],
        ["y", "不整脈", "y", 520, 390, 0.15, "b"],
      ],
      e: [
        ["k", "x", 0, -1.8],
        ["k", "y", 0, 1.3],
        ["x", "y", -0.6],
      ],
      h: "カリウムの値が両はしの人には、薬Cを避けています。回帰の式は、右上がりか右下がりしか表せません。",
      d: "カリウムは低すぎても高すぎても不整脈が増え、薬Cは両はしの人に避けられています(V字の交絡)。カリウムを1本の直線の項で入れたロジスティック回帰では、偏りが消えません。細かく分けると消えます。回帰でも、曲がった形を表せる式にすれば対応できます。",
    },
    {
      t: "オッズ比の落とし穴",
      per: 1,
      orz: ["a"],
      n: [
        ["a", "年齢", "m", 540, 90, 65, 10, "歳"],
        ["x", "薬Dを使う", "x", 170, 150, 0.5, "b"],
        ["y", "副作用", "y", 480, 380, 0.25, "b"],
      ],
      e: [
        ["a", "y", 0.25],
        ["x", "y", 1.2],
      ],
      h: "年齢は副作用に強く効きますが、薬の選び方には関わっていません。",
      d: "年齢から薬へ向かう矢印がないので、年齢は交絡を起こしません。割合の差は、合わせても合わせなくても同じです。ところがオッズ比は、年齢で合わせると大きくなります。偏りが消えたためではなく、オッズ比がもともと持つ性質です(併合できない性質)。下の表で確かめてください。",
    },
    {
      t: "全部は要らない",
      per: 1,
      n: [
        ["a", "年齢", "m", 570, 70, 70, 10, "歳"],
        ["r", "腎機能", "m", 300, 85, 65, 14, "mL/分"],
        ["x", "薬Eを使う", "x", 150, 260, 0.5, "b"],
        ["y", "副作用", "y", 520, 390, 0.2, "b"],
      ],
      e: [
        ["a", "r", -1.2],
        ["a", "y", 0.05],
        ["r", "x", -0.06],
        ["r", "y", -0.05],
        ["x", "y", -0.7],
      ],
      h: "年齢から薬へ行く道は、どの変数を通りますか。",
      d: "年齢は副作用に効きますが、薬の選び方には腎機能を通してしか関わりません。腎機能で合わせれば、裏の道は2本とも閉じます。年齢だけでは、腎機能の道が残ります。薬Eは副作用を減らしていましたが、腎機能の低い人に多く使ったので、増やすように見えていました。",
    },
    // ここから、人によって効き方が違う(交互作用)。ask: 本当の差が thr 以上になる範囲を答える
    {
      t: "腎機能の低い人だけ",
      per: 1,
      N: 20000,
      ask: { m: "r", cs: [45, 60, 75, 90], s: -1, thr: 0.1 },
      n: [
        ["r", "腎機能", "m", 400, 65, 70, 20, "mL/分"],
        ["x", "薬Fを使う", "x", 130, 215, 0.5, "b"],
        ["y", "副作用", "y", 560, 390, 0.08, "b"],
      ],
      e: [
        ["r", "x", 0.05],
        ["r", "y", -0.02],
        ["x", "y", 0.15, 0, { m: "r", k: 0.05, c: 70, s: -1 }],
      ],
      h: "全員の平均の差は小さめです。範囲ごとの差を見比べてください。",
      d: "薬Fは、腎機能の低い人でだけ副作用を大きく増やします。全員をならした差だけを見ると、低い人の危険も、高い人の安全も隠れます。腎機能の低い人には避けられていたので、合わせずに比べると、さらに安全に見えていました。",
    },
    {
      t: "いっしょに飲むと",
      per: 1,
      N: 20000,
      ask: { m: "b", cs: [0.5], s: 1, thr: 0.1 },
      n: [
        ["a", "年齢", "m", 580, 65, 70, 10, "歳"],
        ["b", "併用薬", "m", 340, 90, 0.4, "b"],
        ["x", "薬Gを使う", "x", 130, 235, 0.55, "b"],
        ["y", "出血", "y", 540, 390, 0.08, "b"],
      ],
      e: [
        ["a", "b", 0.06],
        ["a", "y", 0.04],
        ["b", "x", -1.9],
        ["b", "y", 0.3],
        ["x", "y", 0.15, 0, { m: "b", k: 1.5, c: 0, s: 1 }],
      ],
      h: "併用薬のある人には、薬Gがあまり使われていません。",
      d: "薬Gは、1剤だけならほとんど出血を増やしませんが、併用薬といっしょだと大きく増やします(相互作用)。併用を避けていたので、薬Gを使った人の多くは併用のない人です。そのまま比べると、併用したときの危険が見えません。",
    },
    {
      t: "倍率は同じでも",
      per: 1,
      N: 20000,
      ask: { m: "a", cs: [50, 60, 70, 80], s: 1, thr: 0.1 },
      n: [
        ["a", "年齢", "m", 400, 65, 65, 10, "歳"],
        ["x", "薬Hを使う", "x", 130, 215, 0.5, "b"],
        ["y", "副作用", "y", 560, 390, 0.08, "b"],
      ],
      e: [
        ["a", "x", -0.08],
        ["a", "y", 0.09],
        ["x", "y", 0.95],
      ],
      h: "滑車は付いていません。それでも、もとの割合が高い人では、差はどうなりますか。",
      d: "この薬は、どの年齢でもオッズを同じ倍率で増やします。掛け算の項はいりません。それでも、もとの副作用が多い高齢の人では、割合の差が大きくなります。効き方の違いが「ある」か「ない」かは、差で見るか、比で見るかで変わります。何人に余分な副作用が出るかを考えるときは、差が役に立ちます。",
    },
    {
      t: "平均では差がない",
      per: 1,
      N: 20000,
      ask: { m: "p", cs: [105, 120, 135, 150], s: -1, thr: 0 },
      n: [
        ["p", "血圧", "m", 470, 70, 135, 16, "mmHg"],
        ["x", "薬Iを使う", "x", 130, 190, 0.5, "b"],
        ["y", "入院", "y", 500, 390, 0.25, "b"],
      ],
      e: [
        ["p", "y", 0.02],
        ["x", "y", -0.9, 0, { m: "p", k: 0.055, c: 150, s: -1 }],
      ],
      h: "全体の差がほぼ0でも、全員に効かないとは限りません。",
      d: "薬Iは、血圧の高い人では入院を減らし、低い人では増やします。逆向きの働きが打ち消し合い、全体の差はほぼ0になりました。薬は血圧と関係なく使われていて交絡はないので、そのままの差は正しい値です。それでも、平均だけでは、だれに使うとよいかは分かりません。",
    },
    {
      t: "見かけの違い",
      per: 1,
      N: 300,
      ask: { m: "w", cs: [45, 55, 65, 75], s: -1, thr: 0.1 },
      n: [
        ["w", "体重", "m", 330, 65, 60, 12, "kg"],
        ["x", "薬Jを使う", "x", 130, 235, 0.5, "b"],
        ["y", "副作用", "y", 560, 390, 0.15, "b"],
      ],
      e: [
        ["w", "x", 0.03],
        ["x", "y", 0.3],
      ],
      h: "300人を5つに分けると、1つの範囲は数十人です。人数を増やして、もう一度流してください。",
      d: "体重による効き方の違いはありません。300人を細かく分けると、偶然のばらつきだけで、ある範囲の差が大きく見えます。範囲を多く調べるほど、どこかが外れやすくなります。人数を増やすと、差はどの範囲でもそろいます。",
    },
    {
      t: "量の増やし方",
      per: 100,
      N: 20000,
      ask: { m: "r", cs: [45, 60, 75, 90], s: -1, thr: 0.1 },
      n: [
        ["r", "腎機能", "m", 400, 65, 70, 20, "mL/分"],
        ["x", "薬の量", "x", 130, 215, 300, 60, "mg"],
        ["y", "副作用", "y", 560, 390, 0.15, "b"],
      ],
      e: [
        ["r", "x", 2.5],
        ["r", "y", -0.03],
        ["x", "y", 0.003, 0, { m: "r", k: 0.0003, c: 75, s: -1 }],
      ],
      h: "同じ100 mgでも、腎機能の低い人では重みが違います。",
      d: "腎機能の低い人では、同じ100 mgの増量で副作用が大きく増えます。腎機能の高い人では、あまり増えません。低い人の量が少なめに決められていたので、そのまま見ると、増量の影響は小さく見えていました。",
    },
  ];
  const stage = (i) => {
    const q = Q[i];
    return { ...q, m: make(q.n, q.e, q.per), imp: !!q.imp };
  };
  return {
    make,
    extra,
    truthBy,
    bandsBy,
    predBy,
    answer,
    risk,
    risks,
    odds,
    fit,
    ex,
    yb,
    xb,
    simulate,
    truth,
    slope,
    exact,
    spread,
    direction,
    left,
    stage,
    stages: Q.length,
    KS: [2, 3, 5, 10, 0],
    EV,
    cuts,
    bin,
  };
});
