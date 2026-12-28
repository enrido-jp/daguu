// 図の推理(quest.html)の核。隠れた本当の図、描いた図の結論、記録の調べ方、採点。計算は dagsim.js を使う
(function (root, f) {
  if (typeof module === "object") module.exports = f(require("./dagsim.js"), require("./problems.js"));
  else root.DagQuest = f(root.DagSim, root.DaguuProblems);
})(this, function (D, P) {
  "use strict";
  const Q = P.infer; // 問題は problems/*.json にある(src/problems.js は自動で作る)
  const key = (e) => e.a + ">" + e.b;
  function problem(i) {
    const q = Q[i],
      m = D.make(
        q.n.map((n) => n.slice(0, 5)),
        q.e,
      ),
      tier = {};
    q.n.forEach((n, k) => {
      tier[n[0]] = n[5];
      m.nodes[k].base = n[6];
      m.nodes[k].man = true;
    });
    const cand = [];
    for (const a of m.nodes) for (const b of m.nodes) if (tier[a.id] < tier[b.id]) cand.push(a.id + ">" + b.id);
    cand.sort((s, t) => tier[s.split(">")[1]] - tier[t.split(">")[1]] || tier[s.split(">")[0]] - tier[t.split(">")[0]]);
    return {
      ...q,
      i,
      m,
      tier,
      cand: cand.filter((k) => k !== "x>y"),
      truth: m.edges.map(key),
      imp: !D.minimalSets(m).length,
    };
  }
  const name = (p, id) => p.m.nodes.find((n) => n.id === id).name;
  // 描いた矢印(キーの一覧)から図を作る。薬 → 結果 は、問いなのでいつも入れておく
  const graph = (p, keys) => ({
    nodes: p.m.nodes,
    edges: [...new Set([...keys, "x>y"])].map((k) => {
      const [a, b] = k.split(">");
      return { a, b, w: 0.3 };
    }),
  });
  // 描いた図が正しいとしたときの合わせ方。null は、どう合わせても消せない
  /** The adjustment set implied by the drawn arrows; null means "these records cannot answer the question". */
  const conclude = (p, keys) => D.minimalSets(graph(p, keys))[0] || null;
  const okZ = (p, Z) => (Z ? D.check(p.m, Z).ok : p.imp);
  // 答えを変える矢印: 本当の図でその1本だけを間違えると、合わせ方の答えが誤りになるもの
  /** Arrows for which a single mistake changes the answer. */
  const vital = (p) =>
    p.cand.filter((k) => !okZ(p, conclude(p, p.truth.includes(k) ? p.truth.filter((t) => t !== k) : [...p.truth, k])));
  // 記録を調べる: b より前にある測った変数をすべてそろえて、a のある人とない人で b の割合を比べる
  const testable = (p, k) => k.split(">").every((i) => p.m.nodes.find((n) => n.id === i).role !== "u");
  /** Check one pair in N records, matching on every measured variable earlier than the second one. */
  function look(p, k, N = 1000, seed = 6) {
    const [a, b] = k.split(">"),
      I = Object.fromEntries(p.m.nodes.map((n, i) => [n.id, i])),
      Z = p.m.nodes.filter((n) => n.role !== "u" && n.id !== a && p.tier[n.id] < p.tier[b]).map((n) => n.id),
      g = new Map();
    for (const r of D.simulate(p.m, N, seed + p.i * 100)) {
      const s = Z.map((z) => r.v[I[z]]).join(""),
        q = g.get(s) || g.set(s, [0, 0, 0, 0]).get(s),
        x = r.v[I[a]];
      q[x]++;
      q[2 + x] += r.v[I[b]];
    }
    let W = 0,
      d = 0,
      v = 0,
      r0 = 0;
    for (const [n0, n1, y0, y1] of g.values()) {
      if (!n0 || !n1) continue;
      const w = (n0 * n1) / (n0 + n1),
        p0 = y0 / n0,
        p1 = y1 / n1,
        pp = (y0 + y1) / (n0 + n1);
      W += w;
      d += w * (p1 - p0);
      r0 += w * p0;
      v += w * pp * (1 - pp);
    }
    if (!W) return { none: true, Z };
    d /= W;
    const ci = (1.96 * Math.sqrt(v)) / W;
    return { d, ci, p0: r0 / W, p1: r0 / W + d, link: Math.abs(d) > ci, Z };
  }
  // 記録のまま・合わせたあと・本当の差(厳密な値)
  function effect(p, Z) {
    const r = D.exactRows(p.m);
    return {
      raw: D.adjust(p.m, r, []).d,
      adj: Z ? D.adjust(p.m, r, Z).d : null,
      all: D.adjust(
        p.m,
        r,
        D.by(p.m, "m").filter((i) => p.tier[i] < p.tier.x),
      ).d,
      truth: D.exactTruth(p.m).d,
    };
  }
  const direction = (p) => {
    const e = effect(p, null),
      b = e.truth - e.raw;
    return b > 0.025 ? 1 : b < -0.025 ? -1 : 0;
  };
  // why は「分からない」と答えた理由。u(測れない変数が両方に影響する)が正解で、違えば調整の点は半分
  // 採点: 合わせ方50・予想15・答えを変える矢印25・残した調査10
  /** Score an answer: adjustment 50, prediction 15, arrows that change the answer 25, checks left over 10. */
  function judge(p, keys, pred, used, why) {
    const Z = conclude(p, keys),
      ok = okZ(p, Z),
      min = p.imp ? 0 : D.minimalSets(p.m)[0].length,
      V = vital(p),
      miss = V.filter((k) => keys.includes(k) !== p.truth.includes(k)),
      wrong = p.cand.filter((k) => keys.includes(k) !== p.truth.includes(k));
    const s = {
      set:
        ok && Z === null
          ? why === "u"
            ? 50
            : 25
          : ok
            ? Math.max(20, 50 - 10 * (Z ? Z.length - min : 0))
            : Z === null
              ? 15
              : 0,
      pred: pred === direction(p) ? 15 : 0,
      vital: Math.round((25 * (V.length - miss.length)) / V.length),
      left: Math.round((10 * (p.looks - used)) / p.looks),
    };
    if (!ok) s.left = 0; // 答えを外したときは、調べ残しをほめない
    return { Z, ok, vital: V, miss, wrong, score: s, total: s.set + s.pred + s.vital + s.left };
  }
  return { count: Q.length, problem, name, graph, conclude, okZ, vital, testable, look, effect, direction, judge };
});
