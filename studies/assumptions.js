// 設計帳の検討: 速い合わせ方の判定、答えを左右する矢印の数、計算時間。 node studies/assumptions.js
const D = require("../src/dagsim.js"),
  med = (a) => {
    const b = [...a].sort((x, y) => x - y);
    return b[Math.floor(b.length / 2)];
  },
  q = (a, p) => {
    const b = [...a].sort((x, y) => x - y);
    return b[Math.min(b.length - 1, Math.floor(b.length * p))];
  },
  ms = () => Number(process.hrtime.bigint()) / 1e6;
const rng = (s) => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// 候補を全部そろえて正しければ、1つずつ外して最小の組にする。だめなら、どの組でもだめ
function fast(m) {
  const f = D.forbidden(m),
    A = D.anc(m, [D.X(m), D.Y(m), ...D.by(m, "s")]);
  let Z = D.by(m, "m").filter((i) => !f.has(i) && A.has(i));
  if (!D.check(m, Z).ok) return null;
  for (const z of [...Z]) {
    const t = Z.filter((i) => i !== z);
    if (D.check(m, t).ok) Z = t;
  }
  return Z;
}
module.exports = { fast };
// pre 薬の前の変数(うち lat 個は測れない)、mid 薬と結果のあいだ、post 結果のあと。時間の順は id の順。dens は矢印を残す割合
function make(pre, lat, mid, post, dens, r) {
  const N = [];
  for (let i = 0; i < pre; i++) N.push(["p" + i, "P" + i, "m"]);
  for (let k = 0; k < lat;) {
    const n = N[Math.floor(r() * pre)];
    if (n[2] === "m") {
      n[2] = "u";
      k++;
    }
  }
  N.push(["x", "X", "x"]);
  for (let i = 0; i < mid; i++) N.push(["m" + i, "M" + i, "m"]);
  N.push(["y", "Y", "y"]);
  for (let i = 0; i < post; i++) N.push(["q" + i, "Q" + i, "m"]);
  const nodes = N.map(([id, name, role], i) => ({ id, name, role, x: 0, y: i, base: 0.5 })),
    pairs = [],
    edges = [];
  N.forEach((a, i) =>
    N.slice(i + 1).forEach((b) => {
      pairs.push([a[0], b[0]]);
      if ((a[0] === "x" && b[0] === "y") || r() < dens) edges.push({ a: a[0], b: b[0], w: 0.05 });
    }),
  );
  return { m: { nodes, edges }, pairs };
}
const flip = (m, a, b) => {
  const has = m.edges.some((e) => e.a === a && e.b === b);
  return {
    has,
    m: {
      nodes: m.nodes,
      edges: has ? m.edges.filter((e) => !(e.a === a && e.b === b)) : [...m.edges, { a, b, w: 0.05 }],
    },
  };
};
if (require.main === module) {
  {
    // 1. 速い判定は総当たりと合うか(小さな図)。今の核は6個までしか探さない
    const r = rng(1);
    let n = 0,
      bad = 0,
      notmin = 0;
    for (let i = 0; i < 3000; i++) {
      const { m } = make(4, i % 3, 1, 1, 0.3 + 0.6 * r(), r),
        a = fast(m),
        B = D.minimalSets(m, 99);
      n++;
      if ((a === null) !== !B.length) bad++;
      else if (a && !B.some((z) => z.length === a.length && z.every((i) => a.includes(i)))) notmin++;
    }
    console.log(`1. 小さな図 ${n}枚: あり・なしの食い違い ${bad}、最小でない ${notmin}`);
    for (const pre of [6, 7, 8, 9]) {
      const { m } = make(pre, 0, 1, 0, 1, r),
        t = ms(),
        B = D.minimalSets(m),
        t1 = ms(),
        a = fast(m);
      console.log(
        `   全部の矢印、測れる前の変数 ${pre}個: 今の核 ${B.length ? B[0].length + "個" : "「消せない」と誤答"} ${(t1 - t).toFixed(0)}ms / 速い判定 ${a.length}個 ${(ms() - t1).toFixed(1)}ms`,
      );
    }
  }
  for (const [lab, pre, lat, mid, post, dens] of [
    ["8変数", 4, 1, 1, 1, 0.46],
    ["12変数", 7, 1, 2, 1, 0.46],
    ["12変数(測れない2)", 7, 2, 2, 1, 0.46],
    ["12変数 まばら", 7, 1, 2, 1, 0.3],
    ["20変数", 13, 2, 3, 2, 0.46],
  ]) {
    const r = rng(7),
      S = { id: 0, n: 0, rm: 0, rmN: 0, add: [], addN: [], u: [], uN: [], t: [], help: [], left: [] };
    for (let i = 0; i < (pre > 10 ? 60 : 300); i++) {
      const { m, pairs } = make(pre, lat, mid, post, dens, r),
        t = ms(),
        Z = fast(m);
      S.n++;
      let h = 0,
        add = 0,
        an = 0,
        left = 0;
      if (Z) {
        S.id++;
        for (const [a, b] of pairs) {
          if (a === "x" && b === "y") continue;
          const k = flip(m, a, b),
            ok = D.check(k.m, Z).ok;
          if (k.has) {
            S.rmN++;
            if (!ok) S.rm++;
          } else {
            an++;
            if (!ok) add++;
          }
        }
        S.add.push(add);
        S.addN.push(an);
        const ob = m.nodes.filter((n) => n.role !== "u").map((n) => n.id);
        let u = 0,
          un = 0;
        ob.forEach((a, i) =>
          ob.slice(i + 1).forEach((b) => {
            un++;
            const w = {
              nodes: [...m.nodes, { id: "_", name: "?", role: "u", x: 0, y: 0, base: 0.5 }],
              edges: [...m.edges, { a: "_", b: a, w: 0.05 }, { a: "_", b, w: 0.05 }],
            };
            if (!D.check(w, Z).ok) u++;
          }),
        );
        S.u.push(u);
        S.uN.push(un);
      } else {
        for (const e of m.edges) {
          left++;
          if (e.a === "x" && e.b === "y") continue;
          if (fast(flip(m, e.a, e.b).m)) h++;
        }
        S.help.push(h);
        S.left.push(left);
      }
      S.t.push(ms() - t);
    }
    console.log(
      `2. ${lab} 残す割合${dens}: 答えが出る図 ${S.id}/${S.n}。描いた矢印を1本消すと合わせ方が崩れる ${S.rm}/${S.rmN}。消した矢印 中央値${med(S.addN)}本のうち、実は「ある」と崩れるもの 中央値${med(S.add)}本(四分位 ${q(S.add, 0.25)}〜${q(S.add, 0.75)}、割合 ${((100 * S.add.reduce((a, b) => a + b, 0)) / S.addN.reduce((a, b) => a + b, 0)).toFixed(0)}%)。描いていない共通原因 ${med(S.uN)}組のうち崩れるもの ${med(S.u)}組`,
    );
    if (S.help.length)
      console.log(
        `   答えが出ない図 ${S.help.length}枚: 1本消せれば答えが出る矢印がある図 ${S.help.filter((h) => h).length}枚、その本数の中央値 ${med(S.help.filter((h) => h).concat(S.help.some((h) => h) ? [] : [0]))}/${med(S.left)}本`,
      );
    console.log(`   1枚の計算時間 中央値 ${med(S.t).toFixed(0)}ms 最大 ${Math.max(...S.t).toFixed(0)}ms`);
  }
  {
    // 3. 強さを幅で入れて200回引く時間(12変数の厳密計算)
    const r = rng(3),
      { m } = make(7, 1, 2, 1, 0.46, r),
      Z = fast(m) || [],
      t = ms();
    let k = 0;
    for (; k < 200 && ms() - t < 60000; k++) {
      m.edges.forEach((e) => (e.w = 0.02 + 0.1 * r()));
      m.nodes.forEach((n) => D.autoBase(m, n.id));
      const x = D.exactRows(m);
      D.adjust(m, x, Z).d - D.exactTruth(m).d;
    }
    console.log(`3. 12変数で強さを引き直す ${k}回: ${((ms() - t) / 1000).toFixed(1)}秒`);
  }
}
