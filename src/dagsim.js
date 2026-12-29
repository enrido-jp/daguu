// DAGの核(専門家向け)。変数はすべて 0/1。割合 = 基本 + Σ(親が1なら矢印の強さ)。教材用の模型で、数値は推定値ではない
// 役割: x 薬(曝露) / y 結果 / m 測った変数 / u 測っていない変数 / s 記録に残る条件(1の人だけが記録に残る)
(function (root, f) {
  if (typeof module === "object") module.exports = f(require("./problems.js"));
  else root.DagSim = f(root.DaguuProblems);
})(this, function (P) {
  const LO = 0.001,
    HI = 0.999, // 割合の下限と上限(まれな出来事も扱えるように0.1%まで)
    clamp = (p) => Math.min(HI, Math.max(LO, p));
  const rng = (seed) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const idx = (m) => Object.fromEntries(m.nodes.map((n, i) => [n.id, i]));
  const by = (m, r) => m.nodes.filter((n) => n.role === r).map((n) => n.id);
  const X = (m) => by(m, "x")[0],
    Y = (m) => by(m, "y")[0];
  // 短い書き方から作る。nodes: [id, 名前, 役割, x, y] / edges: "a>b:強さ"
  /**
   * Build a diagram. nodes: [id, name, role, x, y]; edges: "from>to:effect".
   * Roles: x exposure, y outcome, m measured, u unmeasured, s selection (only people with 1 are recorded).
   * @returns {{nodes: object[], edges: {a: string, b: string, w: number}[]}}
   */
  function make(nodes, edges) {
    const m = {
      nodes: nodes.map(([id, name, role, x, y]) => ({ id, name, role, x, y, base: 0.5 })),
      edges: edges.map((s) => {
        const [ab, w] = s.split(":"),
          [a, b] = ab.split(">");
        return { a, b, w: +(w ?? 0.3) };
      }),
    };
    m.nodes.forEach((n) => autoBase(m, n.id));
    return m;
  }
  // 割合が 0〜1 をはみ出さないように、基本の割合を真ん中に寄せる
  function autoBase(m, id) {
    const n = m.nodes.find((k) => k.id === id),
      s = m.edges.filter((e) => e.b === id).reduce((a, e) => a + e.w, 0);
    n.base = Math.round((0.5 - s / 2) * 1000) / 1000;
  }
  const clamped = (m) =>
    m.nodes
      .filter((n) => {
        let lo = n.base,
          hi = n.base;
        for (const e of m.edges)
          if (e.b === n.id) {
            if (e.w > 0) hi += e.w;
            else lo += e.w;
          }
        return lo < LO - 1e-9 || hi > HI + 1e-9;
      })
      .map((n) => n.id);
  function reach(E, start, fwd) {
    const out = new Set(),
      st = [...start];
    while (st.length) {
      const c = st.pop();
      for (const e of E) {
        const [p, q] = fwd ? [e.a, e.b] : [e.b, e.a];
        if (p === c && !out.has(q)) {
          out.add(q);
          st.push(q);
        }
      }
    }
    return out;
  }
  const desc = (m, a, E = m.edges) => reach(E, [].concat(a), true),
    anc = (m, a, E = m.edges) => reach(E, [].concat(a), false);
  const cyc = (m, a, b) => a === b || desc(m, b).has(a); // a → b を足すと輪になるか
  function topo(m) {
    const left = new Set(m.nodes.map((n) => n.id)),
      out = [];
    while (left.size) {
      const k = [...left].find((i) => !m.edges.some((e) => e.b === i && left.has(e.a)));
      if (k == null) throw new Error("輪があります");
      left.delete(k);
      out.push(k);
    }
    return out;
  }
  function ranks(m) {
    const r = {};
    for (const i of topo(m)) r[i] = Math.max(-1, ...m.edges.filter((e) => e.b === i).map((e) => r[e.a])) + 1;
    return r;
  }
  // くじで配る: 薬に入る矢印を消す
  const cut = (m) => {
    const c = { nodes: m.nodes.map((n) => ({ ...n })), edges: m.edges.filter((e) => e.b !== X(m)) };
    autoBase(c, X(m));
    return c;
  };
  // d分離: a から b へ、C で条件づけたとき開いた道があるか(向きつきの到達)
  /** Is there an open path between a and b, using arrows E and conditioning on the set C? (d-connection) */
  function dconn(m, E, a, b, C) {
    C = new Set(C);
    const aC = new Set([...C, ...anc(m, [...C], E)]),
      seen = new Set(),
      st = [[a, "up"]];
    while (st.length) {
      const [n, d] = st.pop(),
        k = n + "|" + d;
      if (seen.has(k)) continue;
      seen.add(k);
      if (n === b) return true;
      if (d === "up") {
        if (!C.has(n))
          for (const e of E) {
            if (e.b === n) st.push([e.a, "up"]);
            if (e.a === n) st.push([e.b, "down"]);
          }
      } else {
        if (!C.has(n)) for (const e of E) if (e.a === n) st.push([e.b, "down"]);
        if (aC.has(n)) for (const e of E) if (e.b === n) st.push([e.a, "up"]);
      }
    }
    return false;
  }
  // 薬から結果への因果の道の上にある変数
  const causalNodes = (m) => {
    const x = X(m),
      y = Y(m);
    return new Set([...desc(m, x)].filter((i) => i === y || desc(m, i).has(y)));
  };
  // 合わせてはいけない変数: 因果の道の上と、その先
  /** Variables that must not be adjusted for: those on a causal path from exposure to outcome, and their descendants. */
  function forbidden(m) {
    const on = [...causalNodes(m)];
    return new Set([...on, ...desc(m, on)]);
  }
  // 調整の基準(総合効果): 禁じ手を含まず、因果でない道がすべて閉じる。記録に残る条件はいつも条件づけられている
  /**
   * Does adjusting for Z identify the total effect? Uses the adjustment criterion; selection nodes are always conditioned on.
   * @returns {{ok: boolean, bad: string[], badS: string[], open: boolean}}
   */
  function check(m, Z) {
    const f = forbidden(m),
      S = by(m, "s"),
      bad = Z.filter((z) => f.has(z)),
      badS = S.filter((s) => f.has(s)),
      cn = causalNodes(m),
      x = X(m);
    const E = m.edges.filter((e) => !(e.a === x && cn.has(e.b))),
      open = dconn(m, E, x, Y(m), [...Z, ...S]);
    return { ok: !bad.length && !badS.length && !open, bad, badS, open };
  }
  const measured = (m) => by(m, "m");
  // 最小の組を1つ、速く求める。候補を全部そろえて正しければ、1つずつ外していく。null はどの組でもだめ
  /** One minimal adjustment set, or null when no set of measured variables works. Fast even for large diagrams. */
  function oneSet(m) {
    const f = forbidden(m),
      A = anc(m, [X(m), Y(m), ...by(m, "s")]);
    let Z = measured(m).filter((i) => !f.has(i) && A.has(i));
    if (!check(m, Z).ok) return null;
    for (const z of [...Z]) {
      const t = Z.filter((i) => i !== z);
      if (check(m, t).ok) Z = t;
    }
    return Z;
  }
  // 最小の組の一覧(小さい順、cap 通りまで)。6個までの組を探し、見つからなければ oneSet で求める。変数の多い図で固まらないよう、調べる回数に上限を置く
  /**
   * Minimal adjustment sets, smallest first (at most cap). An empty list means no set works; [[]] means adjust for nothing.
   * Searches sets of up to 6 variables and falls back to oneSet for larger ones.
   */
  function minimalSets(m, cap = 6) {
    const f = forbidden(m),
      A = anc(m, [X(m), Y(m), ...by(m, "s")]),
      rel = measured(m).filter((i) => !f.has(i) && A.has(i));
    if (!check(m, rel).ok) return []; // 祖先をすべて合わせてもだめなら、どの組でもだめ
    const out = [];
    let left = 30000;
    const sub = (k, from, cur) => {
      if (out.length >= cap || left <= 0) return;
      if (cur.length === k) left--;
      if (cur.length === k) {
        if (!out.some((o) => o.every((i) => cur.includes(i))) && check(m, cur).ok) out.push([...cur]);
        return;
      }
      for (let i = from; i < rel.length; i++) sub(k, i + 1, [...cur, rel[i]]);
    };
    for (let k = 0; k <= Math.min(rel.length, 6) && out.length < cap; k++) sub(k, 0, []);
    return out.length ? out : [oneSet(m)];
  }
  // 薬と結果をつなぐ道を挙げ、開いているかを調べる
  /** All paths between exposure and outcome, with their state (open or blocked) given Z. */
  function paths(m, Z = [], cap = 60) {
    const x = X(m),
      y = Y(m),
      C = new Set([...Z, ...by(m, "s")]),
      res = [];
    (function walk(p) {
      if (res.length >= cap) return;
      const c = p[p.length - 1];
      if (c === y) {
        res.push(cls(p));
        return;
      }
      for (const e of m.edges) {
        const n = e.a === c ? e.b : e.b === c ? e.a : null;
        if (n != null && !p.includes(n)) walk([...p, n]);
      }
    })([x]);
    function cls(p) {
      const fwd = p.slice(1).map((n, i) => m.edges.some((e) => e.a === p[i] && e.b === n));
      let open = true,
        stop = null,
        via = null;
      for (let i = 1; i < p.length - 1; i++) {
        const k = p[i],
          col = fwd[i - 1] && !fwd[i];
        if (col) {
          if (C.has(k) || [...desc(m, k)].some((d) => C.has(d))) via = k;
          else {
            open = false;
            stop ??= k;
          }
        } else if (C.has(k)) {
          open = false;
          stop ??= k;
        }
      }
      return { p, fwd, causal: fwd.every(Boolean), open, stop, via };
    }
    return res.sort((a, b) => b.causal - a.causal || a.p.length - b.p.length);
  }
  const text = (m, q) => {
    const nm = Object.fromEntries(m.nodes.map((n) => [n.id, n.name]));
    return q.p.map((n, i) => (i ? (q.fwd[i - 1] ? " → " : " ← ") : "") + nm[n]).join("");
  };

  // ---- 数 ----
  function plan(m) {
    const I = idx(m),
      o = topo(m).map((i) => I[i]);
    return {
      I,
      o,
      pa: m.nodes.map((n) => m.edges.filter((e) => e.b === n.id).map((e) => [I[e.a], e.w])),
      xi: I[X(m)],
      yi: I[Y(m)],
      si: by(m, "s").map((s) => I[s]),
    };
  }
  function pr(m, P, i, v) {
    let p = m.nodes[i].base;
    for (const [a, w] of P.pa[i]) if (v[a]) p += w;
    return clamp(p);
  }
  // 厳密な分布。doX で薬を固定
  /** Every combination of values with its exact probability. doX fixes the exposure for everyone. */
  function enumerate(m, doX) {
    const P = plan(m),
      out = [],
      v = new Array(m.nodes.length).fill(0);
    (function rec(k, w) {
      if (k === P.o.length) {
        out.push({ v: [...v], w });
        return;
      }
      const i = P.o[k];
      if (i === P.xi && doX != null) {
        v[i] = doX;
        rec(k + 1, w);
        v[i] = 0;
        return;
      }
      const p = pr(m, P, i, v);
      v[i] = 1;
      rec(k + 1, w * p);
      v[i] = 0;
      rec(k + 1, w * (1 - p));
    })(0, 1);
    return out;
  }
  // N人を流す。同じ人(同じ乱数)を、薬あり・薬なしの両方でも流す(y1, y0)
  /** Draw N people. Each row has v (values), y1 and y0 (the same person's outcome with and without the exposure). */
  function simulate(m, N, seed = 1) {
    const P = plan(m),
      r = rng(seed),
      n = m.nodes.length,
      rows = [];
    const go = (u, d) => {
      const v = new Array(n).fill(0);
      for (const i of P.o) v[i] = i === P.xi && d != null ? d : +(u[i] < pr(m, P, i, v));
      return v;
    };
    for (let k = 0; k < N; k++) {
      const u = Array.from({ length: n }, r);
      rows.push({ v: go(u), w: 1, y1: go(u, 1)[P.yi], y0: go(u, 0)[P.yi] });
    }
    return rows;
  }
  // 記録に残った人だけで、層ごとの差を層の人数で重みづけして合わせる(Z が空なら、観察の差)
  /**
   * Difference in outcome risk between exposed and unexposed, standardised over the strata of Z.
   * @returns {{d: number, ci: number, strata: object[], n: number, lost: number}} ci is the half-width of the 95% interval
   */
  function adjust(m, rows, Z = []) {
    const P = plan(m),
      zi = Z.map((z) => P.I[z]),
      g = new Map();
    let tot = 0;
    for (const r of rows) {
      if (P.si.some((s) => !r.v[s])) continue;
      const k = zi.map((i) => r.v[i]).join("");
      let q = g.get(k);
      if (!q) g.set(k, (q = { k, n: [0, 0], y: [0, 0] }));
      q.n[r.v[P.xi]] += r.w;
      q.y[r.v[P.xi]] += r.w * r.v[P.yi];
      tot += r.w;
    }
    let d = 0,
      used = 0,
      va = 0;
    const strata = [...g.values()].sort((a, b) => (a.k < b.k ? -1 : 1));
    for (const q of strata) {
      const w = q.n[0] + q.n[1];
      if (!q.n[0] || !q.n[1]) {
        q.skip = true;
        continue;
      }
      const a = q.y[1] / q.n[1],
        b = q.y[0] / q.n[0];
      q.d = a - b;
      d += w * q.d;
      va += w * w * ((a * (1 - a)) / q.n[1] + (b * (1 - b)) / q.n[0]);
      used += w;
    }
    return {
      d: used ? d / used : NaN,
      ci: used ? (1.96 * Math.sqrt(va)) / used : NaN,
      strata,
      n: tot,
      lost: tot ? 1 - used / tot : 0,
    };
  }
  /** The true risk difference: exact, or from the paired outcomes when rows are given. */
  function truth(m, rows) {
    const P = plan(m);
    if (rows) {
      let a = 0,
        s = 0;
      for (const r of rows) {
        const d = r.y1 - r.y0;
        a += d;
        s += d * d;
      }
      const n = rows.length,
        d = a / n;
      return { d, ci: 1.96 * Math.sqrt(Math.max(0, s / n - d * d) / n) };
    }
    const f = (x) => enumerate(m, x).reduce((a, r) => a + r.w * r.v[P.yi], 0);
    return { d: f(1) - f(0), ci: 0 };
  }
  // 変数が13個までは総当たりで厳密に、それより多ければ4万人を流して求める
  const exactRows = (m) => (m.nodes.length <= 13 ? enumerate(m) : simulate(m, 40000, 7));
  const exactTruth = (m) => (m.nodes.length <= 13 ? truth(m) : truth(m, simulate(m, 40000, 7)));
  // 観察の差は、本当の差より大きい(1)・ほぼ同じ(0)・小さい(-1)か
  function direction(m) {
    const b = adjust(m, exactRows(m)).d - exactTruth(m).d;
    return { b, dir: b > 0.025 ? 1 : b < -0.025 ? -1 : 0 };
  }

  // ---- DAGitty の書き方(一部) ----
  /** Write the diagram as DAGitty code. */
  function toDagitty(m, Z = []) {
    const q = (s) => '"' + s.replace(/"/g, "'") + '"',
      R = { x: "exposure", y: "outcome", u: "latent", s: "selected" },
      nm = Object.fromEntries(m.nodes.map((n) => [n.id, q(n.name)]));
    return (
      "dag {\n" +
      m.nodes
        .map(
          (n) =>
            `${nm[n.id]} [${[R[n.role], Z.includes(n.id) && "adjusted"]
              .filter(Boolean)
              .map((s) => s + ",")
              .join("")}pos="${(n.x / 100).toFixed(2)},${(n.y / 100).toFixed(2)}"]`,
        )
        .join("\n") +
      "\n" +
      m.edges.map((e) => `${nm[e.a]} -> ${nm[e.b]}`).join("\n") +
      "\n}"
    );
  }
  /** Read a subset of DAGitty code. Throws an Error with a message when it cannot. */
  function fromDagitty(src) {
    const s = src
      .replace(/^\s*(dag|graph)?\s*(\{)/i, "")
      .replace(/\}\s*$/, "")
      .replace(/\bbb\s*=\s*"[^"]*"/g, "");
    const tk = s.match(/"[^"]*"|\[(?:"[^"]*"|[^\]"])*\]|<->|->|<-|--|(?:[^\s\[\];"<>-]|-(?![>-]))+|;|\n/g) || [],
      N = new Map(),
      E = [],
      adj = [];
    const nw = (n) => {
      if (!N.has(n)) N.set(n, { name: n, role: "m", pos: null });
      return N.get(n);
    };
    let cur = null,
      op = null;
    for (const t of tk) {
      if (t === ";" || t === "\n") {
        if (!op) cur = null;
        continue;
      }
      if (/^(->|<-|<->|--)$/.test(t)) {
        if (!cur) throw new Error("矢印の左に変数がありません");
        if (t === "--") throw new Error("向きのない線は読めません");
        op = t;
        continue;
      }
      if (t[0] === "[") {
        if (!cur) continue;
        const n = N.get(cur),
          p = t.match(/pos\s*=\s*"([-\d.]+)\s*,\s*([-\d.]+)"/);
        if (p) n.pos = [+p[1], +p[2]];
        const a = t.replace(/"[^"]*"/g, "");
        if (/\b(exposure|e)\b/.test(a)) n.role = "x";
        else if (/\b(outcome|o)\b/.test(a)) n.role = "y";
        else if (/\b(latent|unobserved|u)\b/.test(a)) n.role = "u";
        else if (/\bselected\b/.test(a)) n.role = "s";
        if (/\b(adjusted|a)\b/.test(a)) adj.push(cur);
        continue;
      }
      const nm = t.replace(/^"|"$/g, "");
      nw(nm);
      if (op) {
        if (op === "->") E.push([cur, nm]);
        else if (op === "<-") E.push([nm, cur]);
        else {
          let u = "共通の原因",
            k = 1;
          while (N.has(u)) u = "共通の原因" + ++k;
          nw(u).role = "u";
          E.push([u, cur], [u, nm]);
        }
        op = null;
      }
      cur = nm;
    }
    const L = [...N.values()];
    if (L.length < 2) throw new Error("変数が2つ以上要ります");
    if (L.length > 30) throw new Error("変数は30個までです");
    if (L.filter((n) => n.role === "x").length !== 1 || L.filter((n) => n.role === "y").length !== 1)
      throw new Error("exposure(薬)と outcome(結果)を1つずつ書いてください");
    const m = {
        nodes: L.map((n, i) => ({ id: "n" + i, name: n.name, role: n.role, base: 0.5, pos: n.pos })),
        edges: [],
      },
      id = Object.fromEntries(m.nodes.map((n) => [n.name, n.id]));
    for (const [a, b] of E) {
      if (m.edges.some((e) => e.a === id[a] && e.b === id[b])) continue;
      if (cyc(m, id[a], id[b])) throw new Error(`矢印が輪になっています: ${a} → ${b}`);
      m.edges.push({ a: id[a], b: id[b], w: 0.3 });
    }
    for (const n of m.nodes) {
      const k = m.edges.filter((e) => e.b === n.id);
      if (k.length > 3) k.forEach((e) => (e.w = Math.floor(90 / k.length) / 100));
      autoBase(m, n.id);
    }
    place(m);
    return { m, Z: adj.map((a) => id[a]).filter((i) => m.nodes.find((n) => n.id === i).role === "m") };
  }
  // 位置を画面(720×480)に合わせる。位置がなければ、段(原因の深さ)で並べる
  function place(m) {
    const r = ranks(m);
    if (!m.nodes.every((n) => n.pos)) {
      const L = {};
      m.nodes.forEach((n) => (L[r[n.id]] ||= []).push(n));
      for (const [y, l] of Object.entries(L))
        l.forEach((n, i) => (n.pos = [(i + 1) / (l.length + 1) + (y % 2) * 0.06, +y]));
    }
    for (const [c, lo, hi] of [
      [0, 90, 630],
      [1, 50, 430],
    ]) {
      const v = m.nodes.map((n) => n.pos[c]),
        a = Math.min(...v),
        b = Math.max(...v);
      m.nodes.forEach(
        (n) => (n[c ? "y" : "x"] = Math.round(b > a ? lo + ((n.pos[c] - a) / (b - a)) * (hi - lo) : (lo + hi) / 2)),
      );
    }
    m.nodes.forEach((n) => delete n.pos);
  }

  // ---- 図 ----
  const half = (n) => [
    Math.max(
      30,
      [...n.name].reduce((a, c) => a + (c.charCodeAt(0) < 256 ? 8.5 : 15), 0) / 2 +
        (n.role === "x" || n.role === "y" ? 22 : 13),
    ),
    17,
  ];
  function edgeGeo(m, e, hf = half) {
    const A = m.nodes.find((n) => n.id === e.a),
      B = m.nodes.find((n) => n.id === e.b),
      dx = B.x - A.x,
      dy = B.y - A.y,
      L = Math.hypot(dx, dy) || 1;
    const pt = (q, t) => [
      (1 - t) ** 2 * A.x + 2 * t * (1 - t) * q[0] + t * t * B.x,
      (1 - t) ** 2 * A.y + 2 * t * (1 - t) * q[1] + t * t * B.y,
    ];
    // ほかの変数の上を通るなら、曲げてよける
    const hit = (q) => {
      let c = 0;
      for (const n of m.nodes)
        if (n !== A && n !== B) {
          const [w, h] = hf(n);
          for (let t = 0.05; t < 0.96; t += 0.05) {
            const p = pt(q, t);
            if (Math.abs(p[0] - n.x) < w + 7 && Math.abs(p[1] - n.y) < h + 7) {
              c++;
              break;
            }
          }
        }
      return c;
    };
    let best = null;
    for (const k of [0, 50, -50, 95, -95, 150, -150, 215, -215]) {
      const q = [(A.x + B.x) / 2 - (dy / L) * k, (A.y + B.y) / 2 + (dx / L) * k],
        c = hit(q);
      if (!best || c < best.c) best = { q, c };
      if (!c) break;
    }
    const q = best.q,
      inside = (n, p, g) => {
        const [w, h] = hf(n);
        return Math.abs(p[0] - n.x) < w + g && Math.abs(p[1] - n.y) < h + g;
      };
    let t0 = 0,
      t1 = 1;
    while (t0 < 0.5 && inside(A, pt(q, t0), 1)) t0 += 0.01;
    while (t1 > 0.5 && inside(B, pt(q, t1), 5)) t1 -= 0.01;
    return { at: (t) => pt(q, t0 + (t1 - t0) * t), all: (t) => pt(q, t) };
  }
  const esc = (s) =>
    String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  // opt: Z 合わせる変数 / show 道を色分けする / sel 選んだもの / sign 矢印に + − / bars {id:[薬あり,薬なし]} / rct くじ / mini 押せない小さな図
  function svg(m, opt = {}) {
    const Z = opt.Z || [],
      S = new Set([...Z, ...by(m, "s")]),
      P = opt.show ? paths(opt.rct ? cut(m) : m, Z, 400) : [],
      kind = {};
    for (const q of P)
      if (q.open)
        q.p.slice(1).forEach((n, i) => {
          const [a, b] = q.fwd[i] ? [q.p[i], n] : [n, q.p[i]],
            k = a + ">" + b,
            c = q.causal ? "causal" : "bias";
          kind[k] = !kind[k] || kind[k] === c ? c : "both";
        });
    let o = "";
    const f = (v) => v.toFixed(1);
    for (const e of m.edges) {
      const G = edgeGeo(m, e),
        key = e.a + ">" + e.b,
        k = kind[key] || "",
        p = Array.from({ length: 13 }, (_, i) => G.at(i / 12)),
        [x, y] = p[12],
        [u, v] = G.at(0.93),
        L = Math.hypot(x - u, y - v) || 1,
        c = (x - u) / L,
        s = (y - v) / L;
      const d = p.map((a) => a.map(f).join(" ")).join("L");
      o += `<g class="e ${k} ${opt.rct && e.b === X(m) ? "off" : ""} ${opt.sel === key ? "sel" : ""}" data-e="${esc(key)}"><path class="hitp" d="M${d}"/>${k === "both" ? `<path class="under" d="M${d}"/>` : ""}<path class="ln" d="M${d}"/><path class="hd" d="M${f(x)} ${f(y)}L${f(x - 12 * c + 5.5 * s)} ${f(y - 12 * s - 5.5 * c)}L${f(x - 12 * c - 5.5 * s)} ${f(y - 12 * s + 5.5 * c)}Z"/>`;
      if (opt.sign) {
        const [a, b] = G.at(0.42);
        o += `<circle class="sg" cx="${f(a)}" cy="${f(b)}" r="9"/><text class="sgt" x="${f(a)}" y="${f(b + 5)}">${e.w >= 0 ? "+" : "−"}</text>`;
      }
      o += "</g>";
    }
    for (const n of m.nodes) {
      const [w, h] = half(n);
      o += `<g class="n r-${n.role} ${Z.includes(n.id) ? "adj" : ""} ${opt.sel === n.id ? "sel" : ""}" data-n="${esc(n.id)}"${opt.mini ? "" : ` tabindex="0" role="button" aria-pressed="${Z.includes(n.id)}" aria-label="${esc(n.name)}"`}>`;
      if (S.has(n.id))
        o += `<rect class="cond" x="${n.x - w - 6}" y="${n.y - h - 6}" width="${2 * w + 12}" height="${2 * h + 12}"/>`;
      o += `<rect class="pill" x="${n.x - w}" y="${n.y - h}" width="${2 * w}" height="${2 * h}" rx="${n.role === "s" ? 3 : h}"/>`;
      if (n.role === "x") o += `<path class="mk" d="M${n.x - w + 14} ${n.y - 8}l13 16h-19z"/>`;
      if (n.role === "y") o += `<path class="mk o" d="M${n.x - w + 10} ${n.y - 6}v12h15v-12"/>`;
      o += `<text x="${n.x + (n.role === "x" || n.role === "y" ? 9 : 0)}" y="${n.y + 5.5}">${esc(n.name)}</text>`;
      if (opt.bars && opt.bars[n.id]) {
        const [a, b] = opt.bars[n.id],
          x0 = n.x - 24,
          h = 17 + (S.has(n.id) ? 7 : 0);
        o += `<g class="br"><rect class="bg" x="${x0 - 2}" y="${n.y + h + 1}" width="52" height="14"/><rect class="b1" x="${x0}" y="${n.y + h + 3}" width="${f(48 * a)}" height="4"/><rect class="b0" x="${x0}" y="${n.y + h + 9}" width="${f(48 * b)}" height="4"/></g>`;
      }
      o += "</g>";
    }
    return o;
  }
  const CSS = `.e path{fill:none;stroke:var(--gr);stroke-width:2}.e .hd{fill:var(--gr);stroke:none}.e .hitp{stroke:transparent;stroke-width:18}
.e.causal .ln,.e.both .ln{stroke:var(--s1);stroke-width:3.2}.e.causal .hd,.e.both .hd{fill:var(--s1)}.e.bias .ln{stroke:var(--s2);stroke-width:3.2;stroke-dasharray:9 5}.e.bias .hd{fill:var(--s2)}
.e .under{stroke:var(--s2);stroke-width:9;stroke-dasharray:9 5;opacity:.7}.e.off{opacity:.2}.e.sel .ln{stroke-width:5.5}
.sg{fill:var(--card);stroke:var(--gr)}.sgt{text-anchor:middle;font:bold 15px sans-serif;fill:var(--ink)}
.n .pill{fill:var(--card);stroke:var(--ink);stroke-width:1.6}.n text{text-anchor:middle;font-size:15px;fill:var(--ink)}
.n.r-x .pill{stroke:var(--shu);stroke-width:3}.n.r-x .mk{fill:var(--shu)}.n.r-y .pill{stroke:var(--s1);stroke-width:3}.n .mk.o{fill:none;stroke:var(--s1);stroke-width:3}
.n.r-u .pill{stroke-dasharray:4 4;stroke:var(--sub)}.n.r-u text{fill:var(--sub)}.n .cond{fill:none;stroke:var(--ink);stroke-width:2.4}
.n.adj .pill{fill:var(--ink)}.n.adj text{fill:var(--paper)}.n.sel .pill{stroke-width:4.5}.n:focus{outline:none}.n:focus-visible .pill{stroke-width:4.5}
.br .bg{fill:var(--card)}.br .b1{fill:var(--shu)}.br .b0{fill:var(--sub)}`;

  // ---- 問題 ----
  const Q = P.read; // 問題は problems/*.json にある(src/problems.js は自動で作る)
  const stage = (i) => {
    const q = Q[i];
    return { t: q.t, h: q.h, d: q.d, imp: !!q.imp, m: make(q.n, q.e) };
  };
  // 新しい問題を作る。lv 1〜3。名前は記号だけにして、図だけで考えられるようにする
  function gen(seed, lv = 1) {
    const r = rng(seed * 7919 + lv),
      pick = (a) => a[Math.floor(r() * a.length)],
      wantImp = r() < 0.15;
    for (let k = 0; k < 4000; k++) {
      const nb = 1 + lv + (r() < 0.5 ? 1 : 0),
        N = [],
        E = [];
      let c = 0;
      const add = (x, y, role = "m") => {
        const id = "v" + c;
        N.push([
          id,
          "変数" + "ABCDEFGHIJ"[c++],
          role,
          Math.round(x + (r() - 0.5) * 40),
          Math.round(y + (r() - 0.5) * 24),
        ]);
        return id;
      };
      const top = [],
        mid = [],
        T = Math.ceil(nb / 2);
      for (let i = 0; i < T; i++) top.push(add(110 + ((i + 0.5) / T) * 520, 50, r() < 0.25 ? "u" : "m"));
      for (let i = T; i < nb; i++) mid.push(add(140 + ((i - T + 0.5) / (nb - T)) * 480, 155, r() < 0.12 ? "u" : "m"));
      N.push(["x", "薬", "x", 180, 270], ["y", "結果", "y", 540, 385]);
      const back = [...top, ...mid],
        ed = (a, b) => {
          if (!E.some((e) => e[0] === a && e[1] === b)) E.push([a, b, (r() < 0.5 ? -1 : 1) * pick([0.3, 0.4, 0.5])]);
        };
      for (const a of top) for (const b of mid) if (r() < 0.6) ed(a, b);
      for (const a of back) {
        if (r() < 0.5) ed(a, "x");
        if (r() < 0.5) ed(a, "y");
      }
      const ms = r() < 0.7 ? add(330, 345) : null;
      if (ms) {
        ed("x", ms);
        ed(ms, "y");
        if (r() < 0.4) ed(pick(back), ms);
      }
      if (!ms || r() < 0.6) ed("x", "y");
      if (r() < 0.5) {
        const s = lv > 1 && r() < 0.35,
          k2 = add(230, 440, s ? "s" : "m");
        ed("x", k2);
        ed(!s && r() < 0.5 ? "y" : pick(back), k2);
      }
      if (
        N.some(([i]) => i !== "x" && i !== "y" && E.filter((e) => e[0] === i || e[1] === i).length < 2) ||
        E.length > 7 + lv * 2
      )
        continue;
      for (const [i] of N) {
        const g = E.filter((e) => e[1] === i),
          s = g.reduce((a, e) => a + Math.abs(e[2]), 0);
        if (s > 0.9) g.forEach((e) => (e[2] = (Math.sign(e[2]) * Math.floor((Math.abs(e[2]) * 90) / s)) / 100));
      }
      const m = make(
        N,
        E.map(([a, b, v]) => `${a}>${b}:${v}`),
      );
      if (clamped(m).length) continue;
      const sets = minimalSets(m),
        imp = !sets.length;
      if (imp !== wantImp) continue;
      if (!imp) {
        const z = sets[0].length;
        if (lv === 1 ? z > 1 : lv === 2 ? z > 2 : z < 2) continue;
        if (z === 0 && r() < 0.6) continue;
      }
      const D = direction(m);
      if (Math.abs(D.b) > 0.012 && Math.abs(D.b) < 0.04) continue;
      if (!D.dir && !check(m, []).ok && r() < 0.8) continue;
      const nm = (i) => m.nodes.find((n) => n.id === i).name;
      return {
        t: `作った問題 ${seed}`,
        m,
        imp,
        gen: true,
        h: "薬から結果への道を1本ずつたどり、開いているか、矢印がぶつかる所がないかを見てください。",
        d: imp
          ? "測った変数をどう選んでも、偏りが残る図でした。"
          : `正解の組: ${sets.map((s) => (s.length ? s.map(nm).join("と") : "何も合わせない")).join("、または ")}。`,
      };
    }
    return gen(seed + 100003, lv);
  }

  // ---- 論文の例(board.html)。base は基本の割合。矢印は論文の表に当てはめた値(test_papers.js で照合) ----
  const PAPER = [
    {
      key: "kidney",
      t: "腎結石の手術",
      n: [
        ["z", "大きい結石", "m", 360, 60],
        ["x", "開腹手術", "x", 200, 240],
        ["y", "治療の成功", "y", 470, 400],
      ],
      b: { z: 0.49, x: 0.244, y: 0.869 },
      e: ["z>x:0.526", "z>y:-0.19", "x>y:0.054"],
      s: "腎結石の患者700人で、開腹手術と、体への負担が小さい手術(経皮的腎結石摘出術)の成功率を比べた1986年の報告です。「開腹手術なし」は、負担の小さい手術を受けた人です。",
      h: "大きい結石の人は、どちらの手術を受けやすく、どちらの結果になりやすいですか。",
      d: "結石の大きさが、手術の選び方と成功の両方に効いています(交絡)。大きい結石の人ほど開腹手術を受けたので、そのまま比べると開腹手術が劣って見えます。大きさで合わせると、開腹手術のほうが成功率は高くなります。",
      u: "ポイント",
      lit: [
        ["そのまま比べた差", [], -4.6],
        ["結石の大きさで合わせた差", ["z"], 5.4],
      ],
      src: [
        ["bonovas", "取ったもの: 手術ごとの成功した人数(表1)"],
        ["charig", "上の表のもとになった報告(数は上の論文の表から取りました)"],
        ["brule", "取ったもの: DAG(図5)と、結石の大きさで合わせた成功の割合(本文)"],
      ],
    },
    {
      key: "folate",
      t: "葉酸と赤ちゃんの病気",
      or: true,
      n: [
        ["x", "葉酸", "x", 200, 100],
        ["y", "神経管の異常", "y", 500, 230],
        ["k", "死産・中絶", "m", 260, 400],
      ],
      b: { x: 0.239, y: 0.216, k: 0.067 },
      e: ["x>y:-0.064", "x>k:-0.039", "y>k:0.442"],
      s: "妊娠初期の葉酸のサプリメントと、神経管閉鎖不全(赤ちゃんの脳や脊髄のもとになる管が閉じない病気)の関係を調べた研究です。病気のある子とない子を集めて比べたので(症例対照研究)、図の病気の割合は世の中の割合ではありません。",
      h: "死産・人工妊娠中絶には、葉酸と病気の両方から矢印が入っています。",
      d: "死産・中絶は、葉酸と病気の両方の矢印がぶつかる合流点で、葉酸の結果でもあります。合わせると、葉酸の予防の働きが実際より小さく見えます。論文は、合わせる変数を数字だけで選ばず、因果の知識で選ぶ必要があることを示しました。",
      u: "オッズ比",
      lit: [
        ["そのままのオッズ比", [], 0.65],
        ["死産・中絶で合わせたオッズ比", ["k"], 0.8],
      ],
      src: [["hernan", "取ったもの: DAG(図1)、人数(表3・表4)、オッズ比(本文)"]],
    },
    {
      key: "obesity",
      t: "肥満のパラドックス",
      n: [
        ["x", "肥満", "x", 180, 90],
        ["u", "未測定の原因", "u", 540, 90],
        ["k", "心血管の病気", "m", 385, 215],
        ["y", "死亡", "y", 480, 400],
      ],
      b: { x: 0.556, u: 0.128, k: 0.021, y: 0.101 },
      e: ["x>k:0.117", "u>k:0.374", "x>y:0.092", "u>y:0.478"],
      s: "心血管の病気がある人だけを調べると、肥満の人のほうが長生きに見えることがあります(肥満のパラドックス)。その仕組みを説明した論文の、仮想の1,350人のデータです。肥満が死亡全体に及ぼす働きを知りたいとします。",
      h: "心血管の病気は、肥満の働きの途中にあり、しかも矢印がぶつかる所です。",
      d: "心血管の病気は、途中の変数で、しかも肥満と「未測定の原因」の合流点です。病気の人だけを見ると、肥満でないのに病気になった人には、別の強い原因を持つ人が多く混ざります。その人たちの死亡が多いので、肥満が守っているように見えます。下のボタンで、病気の人だけを記録に残して確かめてください。",
      u: "ポイント",
      lit: [
        ["全員で比べた差", [], 10.0],
        ["病気のある人だけの差", "k", -11.5],
      ],
      src: [
        ["banack", "取ったもの: DAG(図1)と、仮想の1,350人の人数(表1〜3)"],
        ["sperrin", "この偏りは一部の説明にはなるが、主な説明にはなりにくい、とする論文"],
        ["viallon", "この偏りだけでもパラドックスを説明できる、とする論文"],
      ],
      nt: "未測定の原因の強さは、論文の6つの割合に合うように探した一例です。死亡を48ポイント増やす、とても強い原因を置いています。論文の表3は、肥満の人の合計(615人)が、死亡と生存の人数の和と合いません。表1と表2から求めた620人を使いました。実際の肥満のパラドックスがこの偏りだけで説明できるかは、論文の間で意見が分かれています。",
    },
  ];
  // sel を渡すと、その変数が「記録に残る条件」になる(病気の人だけを見る)
  function paper(i, sel) {
    const q = PAPER[i],
      m = make(q.n, q.e);
    for (const n of m.nodes) {
      n.base = q.b[n.id];
      n.man = true;
      if (n.id === sel) n.role = "s";
    }
    return { ...q, m, imp: false };
  }
  // オッズ比(層があれば、マンテル・ヘンツェル法でまとめる)
  function odds(m, rows, Z = []) {
    let a = 0,
      b = 0;
    for (const q of adjust(m, rows, Z).strata) {
      const n = q.n[0] + q.n[1];
      a += (q.y[1] * (q.n[0] - q.y[0])) / n;
      b += (q.y[0] * (q.n[1] - q.y[1])) / n;
    }
    return a / b;
  }
  return {
    make,
    autoBase,
    clamped,
    topo,
    ranks,
    desc,
    anc,
    cyc,
    cut,
    dconn,
    forbidden,
    check,
    oneSet,
    minimalSets,
    paths,
    text,
    enumerate,
    simulate,
    adjust,
    truth,
    exactRows,
    exactTruth,
    direction,
    toDagitty,
    fromDagitty,
    place,
    half,
    edgeGeo,
    svg,
    CSS,
    stage,
    stages: Q.length,
    gen,
    paper,
    papers: PAPER.length,
    odds,
    X,
    Y,
    by,
    rng,
    esc,
  };
});
