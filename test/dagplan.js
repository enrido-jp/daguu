// dagplan.js の試験。node test/dagplan.js
const D = require("../src/dagsim.js"),
  K = require("../src/dagplan.js");
let ng = 0;
const ck = (c, m) => {
    if (!c) {
      ng++;
      if (ng < 20) console.log("NG", m);
    }
  },
  bad = (f, m) => {
    let e = 0;
    try {
      f();
    } catch {
      e = 1;
    }
    ck(e, "断るはず: " + m);
  };
let sd = 5;
const r = () => (sd = (sd * 48271) % 2147483647) / 2147483647,
  subs = (a) => a.reduce((s, x) => s.concat(s.map((y) => [...y, x])), [[]]);
let n = 0,
  idn = 0,
  red = 0,
  maxT = 0;
for (let i = 0; i < 250; i++) {
  // ランダムに生成した図で、総当たりと比べる
  const J = K.blank(),
    c = 4 + Math.floor(r() * 4);
  for (let j = 0; j < c; j++) K.add(J, "変数" + j, [0, 0, 0, 2, 4][Math.floor(r() * 5)], r() < 0.2 ? "u" : "m");
  for (const k of K.pairs(J)) {
    const v = r();
    if (v < 0.45) J.arr[k] = "no";
    else if (v < 0.6) J.arr[k] = "yes";
    else if (v < 0.7) J.arr[k] = "unk";
  }
  const t0 = Date.now(),
    R = K.review(J);
  maxT = Math.max(maxT, Date.now() - t0);
  n++;
  const all = subs(J.nodes.filter((q) => q.role === "m").map((q) => q.id)),
    any = (m) => all.some((z) => D.check(m, z).ok);
  ck(any(K.model(J)) === !!R.Z, "答えのあり・なし");
  if (R.Z) {
    idn++;
    red += R.fragile.length;
    ck(
      R.options.every((z) => D.check(K.model(J), z).ok),
      "候補が正しい",
    );
    ck(R.hidden[0] === "x>y", "薬と結果の共通の原因が先頭");
  }
  for (const k of R.pairs) {
    const m = K.model(J, k);
    if (J.arr[k] === "no") {
      if (R.Z) ck(R.fragile.includes(k) === !D.check(m, R.Z).ok, "朱 " + k);
    } else {
      if (R.Z) ck(D.check(m, R.Z).ok, "残した矢印が余分でも崩れない");
      else if (!J.arr[k] || J.arr[k] === "unk") ck(R.useful.includes(k) === any(m), "青 " + k);
    }
  }
  const B = K.load(K.save(J));
  ck(JSON.stringify(K.review(B)) === JSON.stringify(R), "保存して戻す");
  const g = D.fromDagitty(K.dagitty(J));
  ck(g.m.edges.length === K.model(J).edges.length, "DAGitty の矢印の数");
  const nm = (m, z) =>
      z
        .map((i) => m.nodes.find((q) => q.id === i).name)
        .sort()
        .join(),
    G = D.minimalSets(g.m, 99)
      .map((z) => nm(g.m, z))
      .sort()
      .join("|"),
    H = D.minimalSets(K.model(J), 99)
      .map((z) => nm(K.model(J), z))
      .sort()
      .join("|");
  ck(G === H, "DAGitty を読み戻した図の組");
  ck(!/undefined|NaN|null/.test(K.markdown(J, "2026-12-26") + K.csv(J)), "書き出しの文字");
}
console.log(`図 ${n}枚、答えが出る ${idn}、朱の平均 ${(red / idn).toFixed(1)}本、最大 ${maxT}ms`);
{
  const J = K.blank();
  ck(K.add(J, " ", 0), "空の名前");
  ck(!K.add(J, '年"齢\n', 0) && J.nodes[2].name === "年齢", "名前の掃除");
  ck(K.add(J, "年齢", 0), "同じ名前");
  K.add(J, "体重", 0);
  const [a, b] = [J.nodes[2].id, J.nodes[3].id];
  J.arr[a + ">" + b] = "no";
  J.arr[a + ">x"] = "yes";
  ck(
    K.move(J, b, -1) === 1 && J.arr[a + ">x"] === "yes" && !J.arr[a + ">" + b],
    "順を替えると、その組の判断だけ消える",
  );
  ck(K.move(J, b, -1) === 0, "先頭より前へは動かない");
  ck(K.put(J, a, 2) === 1, "時期を替える");
  K.remove(J, "x");
  ck(
    J.nodes.some((q) => q.id === "x"),
    "薬は消せない",
  );
  J.why["x>" + a] = { type: "paper", text: '=HYPERLINK("a")' };
  J.arr["x>" + a] = "no";
  ck(K.csv(J).includes(`"'=HYPERLINK(""a"")"`), "式を無害にする");
  while (!K.add(J, "追加" + J.nodes.length, 0));
  ck(J.nodes.length === K.MAX, "上限");
  const t = Date.now();
  K.review(J);
  console.log("20変数の1回", Date.now() - t, "ms");
}
for (const [t, m] of [
  ["x", "JSONでない"],
  ["{}", "空"],
  ["null", "null"],
  ['{"v":1,"nodes":[]}', "変数なし"],
  [
    '{"v":1,"nodes":[{"id":"x","name":"a","role":"x","tier":1},{"id":"y","name":"a","role":"y","tier":3}]}',
    "名前の重なり",
  ],
  [
    '{"v":1,"nodes":[{"id":"x","name":"a","role":"x"},{"id":"y","name":"b","role":"y"},{"id":"v1\\"","name":"c","role":"m","tier":0}]}',
    "変なid",
  ],
])
  bad(() => K.load(t), m);
{
  const J = K.sample(),
    R = K.review(J),
    nm = (l) => l.map((k) => K.pn(J, k)).join(" / ");
  console.log("例:", K.verdict(J, R), "\n 青:", nm(R.useful));
  const k = K.pairs(J).find((q) => K.pn(J, q) === "不眠のつらさ → 転倒");
  J.arr[k] = "no";
  const S = K.review(J);
  console.log(
    "例で1本消すと:",
    K.verdict(J, S),
    "\n 朱:",
    nm(S.fragile),
    "\n 未記入:",
    nm(S.need),
    "\n 隠れた原因:",
    nm(S.hidden),
    "\n 青:",
    nm(S.useful),
    "\n 順:",
    nm(S.order),
    "\n 候補:",
    S.options.map((z, i) => z.map((q) => K.name(J, q)).join("+") + ":" + S.count[i]).join(" / "),
  );
  ck(!R.Z && S.Z && R.useful.includes(k) && S.need.includes(k), "例");
}
console.log(ng ? `NG ${ng}` : "OK");
process.exit(ng ? 1 : 0);
