// 設計帳(plan)の核。描いた図の結論、答えを左右する前提、書き出しと読み込み。計算は dagsim.js を使う
(function (root, f) {
  if (typeof module === "object") module.exports = f(require("./dagsim.js"));
  else root.DagPlan = f(root.DagSim);
})(this, function (D) {
  "use strict";
  const TIERS = ["薬の前", "薬", "薬のあと", "結果", "結果のあと"],
    ST = { yes: "ある", no: "ない", unk: "分からない" },
    WHY = {
      design: "研究の仕組み・薬の決まり方",
      paper: "文献",
      expert: "専門家の判断",
      data: "データ",
      other: "その他",
    },
    MAX = 20;
  const ASK = [
    ["who", "だれについて"],
    ["what", "何を"],
    ["versus", "何と比べて"],
    ["until", "いつまでの"],
    ["outcome", "どの結果か"],
  ];
  const blank = () => ({
    v: 1,
    q: Object.fromEntries(ASK.map(([k]) => [k, ""])),
    nodes: [
      { id: "x", name: "薬", role: "x", tier: 1 },
      { id: "y", name: "結果", role: "y", tier: 3 },
    ],
    arr: {},
    why: {},
    z: null,
  });
  const clean = (s, n = 200) =>
      String(s ?? "")
        .replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ")
        .trim()
        .slice(0, n),
    cleanName = (s) => clean(s, 40).replace(/["\\]/g, "");
  // 時間の順。同じ時期の中では、並べた順
  const order = (J) =>
    J.nodes
      .map((n, i) => [n, i])
      .sort((a, b) => a[0].tier - b[0].tier || a[1] - b[1])
      .map(([n]) => n);
  const name = (J, id) => J.nodes.find((n) => n.id === id)?.name ?? "?",
    pn = (J, k) =>
      k
        .split(">")
        .map((i) => name(J, i))
        .join(" → ");
  // 矢印の候補(前から後ろへの全部の組)。薬 → 結果 は知りたいことなので、いつも「ある」とする
  /** All arrows that the time order allows, as "from>to". The arrow of interest x>y is left out. */
  function pairs(J) {
    const o = order(J),
      r = [];
    for (let j = 1; j < o.length; j++)
      for (let i = 0; i < j; i++) if (!(o[i].role === "x" && o[j].role === "y")) r.push(o[i].id + ">" + o[j].id);
    return r;
  }
  // 消したもの以外は、決めていないものも含めて「ある」とみなす
  /** The diagram as currently drawn: everything not marked "no" is present. flip toggles one arrow. */
  function model(J, flip) {
    const E = [...pairs(J).filter((k) => (J.arr[k] !== "no") !== (k === flip)), "x>y"];
    return {
      nodes: order(J).map((n) => ({ id: n.id, name: n.name, role: n.role, x: 0, y: 0, base: 0.5 })),
      edges: E.map((k) => {
        const [a, b] = k.split(">");
        return { a, b, w: 0.05 };
      }),
    };
  }
  const same = (a, b) => a.length === b.length && a.every((i) => b.includes(i));
  // 調整する変数の候補。最小の組(測った変数が12個以上なら、速さのため1通りだけ)と、薬の前の測った変数を全部調整する組(それで正しいとき)
  /** Adjustment sets the user can choose from. */
  function options(J) {
    const m = model(J),
      one = D.oneSet(m);
    if (!one) return [];
    const o = J.nodes.filter((n) => n.role === "m").length > 11 ? [one] : D.minimalSets(m, 6),
      all = order(J)
        .filter((n) => n.role === "m" && n.tier === 0)
        .map((n) => n.id);
    if (D.check(m, all).ok && !o.some((z) => same(z, all))) o.push(all);
    return o;
  }
  const chosen = (J, O = options(J)) => (O.length ? O.find((z) => J.z && same(z, J.z)) || O[0] : null);
  // 消した矢印のうち、もしあれば答えが崩れるもの
  /** Erased arrows whose existence would invalidate the adjustment set Z. */
  const fragile = (J, Z) => (Z ? pairs(J).filter((k) => J.arr[k] === "no" && !D.check(model(J, k), Z).ok) : []);
  // まだ「ある」と決めていない矢印のうち、ないと言えれば答えが出る・調整する変数が減るもの
  /** Arrows not yet confirmed whose absence would give an answer, or a smaller set. */
  function useful(J) {
    const m = D.oneSet(model(J));
    return pairs(J).filter((k) => {
      if (J.arr[k] === "no" || J.arr[k] === "yes") return false;
      const z = D.oneSet(model(J, k));
      return z && (!m || z.length < m.length);
    });
  }
  // 描いていない共通の原因があると、答えが崩れる組。薬と結果の組は必ず入るので先頭に置く
  /** Pairs for which an undrawn common cause would invalidate Z. Exposure and outcome always come first. */
  function hidden(J, Z) {
    if (!Z) return [];
    const m = model(J),
      o = m.nodes.filter((n) => n.role !== "u").map((n) => n.id),
      r = [];
    o.forEach((a, i) =>
      o.slice(i + 1).forEach((b) => {
        const w = {
          nodes: [...m.nodes, { id: "_", name: "?", role: "u", x: 0, y: 0, base: 0.5 }],
          edges: [...m.edges, { a: "_", b: a, w: 0.05 }, { a: "_", b, w: 0.05 }],
        };
        if (!D.check(w, Z).ok) r.push(a + ">" + b);
      }),
    );
    return r.sort((p, q) => (q === "x>y") - (p === "x>y"));
  }
  // 同じ時期の隣どうしで、順を入れ替えて矢印を逆にすると、答えが崩れる組
  function orderRisk(J, Z) {
    if (!Z) return [];
    const o = order(J),
      r = [];
    for (let i = 1; i < o.length; i++) {
      const a = o[i - 1],
        b = o[i],
        k = a.id + ">" + b.id;
      if (a.tier !== b.tier || J.arr[k] === "no") continue;
      const m = model(J);
      m.edges = m.edges.map((e) => (e.a === a.id && e.b === b.id ? { a: b.id, b: a.id, w: e.w } : e));
      if (!D.check(m, Z).ok) r.push(k);
    }
    return r;
  }
  /** Everything the page shows about the current diagram. */
  function review(J) {
    const O = options(J),
      Z = chosen(J, O),
      P = pairs(J),
      F = fragile(J, Z);
    return {
      options: O,
      Z,
      pairs: P,
      fragile: F,
      useful: useful(J),
      hidden: hidden(J, Z),
      order: orderRisk(J, Z),
      need: F.filter((k) => !J.why[k]?.text),
      todo: P.filter((k) => !J.arr[k]).length,
      count: O.map((z) => fragile(J, z).length),
    };
  }
  // ---- 変数の出し入れ ----
  function add(J, nm, tier, role = "m") {
    nm = cleanName(nm);
    if (!nm) return "名前を入れてください";
    if (J.nodes.some((n) => n.name === nm)) return "同じ名前の変数があります";
    if (J.nodes.length >= MAX) return `変数は${MAX}個までです`;
    let i = 1;
    while (J.nodes.some((n) => n.id === "v" + i)) i++;
    J.nodes.push({
      id: "v" + i,
      name: nm,
      role: role === "u" ? "u" : "m",
      tier: [0, 2, 4].includes(+tier) ? +tier : 0,
    });
    return "";
  }
  function rename(J, id, nm) {
    nm = cleanName(nm);
    if (!nm) return "名前を入れてください";
    if (J.nodes.some((n) => n.id !== id && n.name === nm)) return "同じ名前の変数があります";
    J.nodes.find((n) => n.id === id).name = nm;
    return "";
  }
  // 向きが変わった組・なくなった組の判断は捨てる。捨てた数を返す
  function tidy(J) {
    const P = new Set(pairs(J));
    let c = 0;
    for (const o of [J.arr, J.why])
      for (const k of Object.keys(o))
        if (!P.has(k)) {
          if (o === J.arr) c++;
          delete o[k];
        }
    if (J.z && !J.z.every((i) => J.nodes.some((n) => n.id === i && n.role === "m"))) J.z = null;
    return c;
  }
  function remove(J, id) {
    J.nodes = J.nodes.filter((n) => n.id !== id || n.role === "x" || n.role === "y");
    return tidy(J);
  }
  function move(J, id, d) {
    const g = order(J),
      i = g.findIndex((n) => n.id === id),
      a = g[i],
      b = g[i + d];
    if (!b || a.tier !== b.tier) return 0;
    const p = J.nodes.indexOf(a),
      q = J.nodes.indexOf(b);
    J.nodes[p] = b;
    J.nodes[q] = a;
    return tidy(J);
  }
  function put(J, id, tier) {
    J.nodes.find((n) => n.id === id).tier = tier;
    return tidy(J);
  }
  function decide(J, k, s) {
    if (s) J.arr[k] = s;
    else delete J.arr[k];
  }
  // ---- 書き出し ----
  const srcOf = (J, k) => {
    const w = J.why[k];
    return w ? `${WHY[w.type] || ""}${w.type && w.text ? ": " : ""}${w.text || ""}` : "";
  };
  const question = (J) => {
    const q = J.q;
    return `${q.who || "(だれについて)"}に、${q.what || "(何を)"}を使うと、${q.versus || "(何)"}と比べて、${q.until || "(いつ)"}までの${q.outcome || "(どの結果)"}はどれだけ変わるか`;
  };
  function verdict(J, R) {
    return !R.Z
      ? "この図のままでは、測った変数をどう調整しても答えは出ない"
      : R.Z.length
        ? `${R.Z.map((i) => name(J, i)).join("、")} を調整して比べる`
        : "何も調整せず、そのまま比べる";
  }
  function markdown(J, day) {
    const R = review(J),
      e = (s) => String(s).replace(/([\\`*_[\]<>|#])/g, "\\$1"),
      nm = (k) => e(pn(J, k)),
      L = [];
    const p = (...a) => L.push(...a);
    p(
      "# 図の設計帳",
      "",
      `作成日: ${day}`,
      "",
      "## 問い",
      "",
      e(question(J)),
      "",
      "## 結論",
      "",
      `**${e(verdict(J, R))}**`,
      "",
      "この結論は、描いた図が正しければ、という前提での答えです。図が正しいことを示すものではありません。",
      "",
      "## 変数(起きた順)",
      "",
      ...order(J).map((n, i) => `${i + 1}. ${e(n.name)}(${TIERS[n.tier]}${n.role === "u" ? "、測れない" : ""})`),
      "",
    );
    if (R.Z) {
      p(
        "## この結論を支える前提",
        "",
        "次のどれか1つでも違えば、この調整集合は妥当でなくなり、偏りが残る可能性があります。",
        "",
        `### 描いていない共通の原因はない(${R.hidden.length}組)`,
        "",
        ...R.hidden.map(
          (k) =>
            `- ${e(
              k
                .split(">")
                .map((i) => name(J, i))
                .join(" と "),
            )}`,
        ),
        "",
        `### 次の直接の影響はない(${R.fragile.length}本)`,
        "",
        ...(R.fragile.length
          ? R.fragile.map((k) => `- ${nm(k)}: ${J.why[k]?.text ? e(srcOf(J, k)) : "**理由が未記入**"}`)
          : ["- ありません"]),
        "",
      );
      if (R.order.length)
        p(
          `### 同じ時期の中の順(${R.order.length}組)`,
          "",
          ...R.order.map((k) => `- ${e(name(J, k.split(">")[0]))} は ${e(name(J, k.split(">")[1]))} より先`),
          "",
        );
    }
    if (R.useful.length)
      p(
        "## 確かめる価値のある矢印",
        "",
        R.Z ? "ないと言えれば、調整する変数を減らせます。" : "ないと言えれば、それだけで答えが出ます。",
        "",
        ...R.useful.map((k) => `- ${nm(k)}`),
        "",
      );
    const no = R.pairs.filter((k) => J.arr[k] === "no" && !R.fragile.includes(k));
    if (no.length)
      p(
        "## そのほかに「ない」とした矢印",
        "",
        ...no.map((k) => `- ${nm(k)}${srcOf(J, k) ? `: ${e(srcOf(J, k))}` : ""}`),
        "",
      );
    p(
      "## 残した矢印",
      "",
      `全部で${R.pairs.length - R.pairs.filter((k) => J.arr[k] === "no").length + 1}本(知りたい矢印1本、まだ決めていない${R.todo}本を含む)。くわしくは表(CSV)にあります。`,
      "",
      "---",
      "",
      "打偶(DAGUU)の設計帳で作成。前提は1つずつ変えて調べたもので、2つ以上が同時に違う場合は調べていません。変数の抜けと、時期の並べ間違いは見つけられません。",
    );
    return L.join("\n") + "\n";
  }
  // 表計算ソフトで式として動かないよう、= + - @ で始まる欄には ' を付ける
  function csv(J) {
    const R = review(J),
      q = (s) => {
        s = String(s);
        if (/^[=+\-@\t]/.test(s)) s = "'" + s;
        return '"' + s.replace(/"/g, '""') + '"';
      };
    return (
      "\ufeff" +
      [
        ["原因", "結果", "判断", "答えへの影響", "理由の種類", "理由"],
        [name(J, "x"), name(J, "y"), "知りたい矢印", "", "", ""],
        ...R.pairs.map((k) => [
          ...k.split(">").map((i) => name(J, i)),
          ST[J.arr[k]] || "未検討(あるとみなす)",
          R.fragile.includes(k) ? "もしあれば答えが崩れる" : R.useful.includes(k) ? "ないと言えれば役に立つ" : "",
          WHY[J.why[k]?.type] || "",
          J.why[k]?.text || "",
        ]),
      ]
        .map((r) => r.map(q).join(","))
        .join("\r\n") +
      "\r\n"
    );
  }
  const dagitty = (J, pos) => {
    const m = model(J);
    m.nodes.forEach((n, i) => {
      n.x = pos?.[n.id]?.[0] ?? i * 60;
      n.y = pos?.[n.id]?.[1] ?? i * 60;
    });
    return D.toDagitty(m, chosen(J) || []);
  };
  const save = (J) => JSON.stringify({ app: "daguu-plan", ...J }, null, 1);
  // 読み込み。知らない項目は捨て、形がおかしければ理由を付けて断る
  /** Read a saved work file. Unknown fields are dropped; throws an Error when the file is malformed. */
  function load(txt) {
    let o;
    try {
      o = JSON.parse(txt);
    } catch {
      throw new Error("設計帳のファイルではありません");
    }
    if (!o || o.v !== 1 || !Array.isArray(o.nodes)) throw new Error("設計帳のファイルではありません");
    const J = blank();
    for (const [k] of ASK) J.q[k] = clean(o.q?.[k]);
    if (o.nodes.length > MAX) throw new Error(`変数が多すぎます(${MAX}個まで)`);
    const seen = new Set(),
      nms = new Set();
    J.nodes = o.nodes.map((n) => {
      const id = String(n?.id),
        nm = cleanName(n?.name),
        role = n?.role,
        tier = role === "x" ? 1 : role === "y" ? 3 : n?.tier;
      if (
        !/^(x|y|v\d{1,4})$/.test(id) ||
        seen.has(id) ||
        !nm ||
        nms.has(nm) ||
        !["x", "y", "m", "u"].includes(role) ||
        (id === "x") !== (role === "x") ||
        (id === "y") !== (role === "y") ||
        ![0, 1, 2, 3, 4].includes(tier) ||
        ((role === "m" || role === "u") && tier % 2)
      )
        throw new Error("変数の書き方が正しくありません");
      seen.add(id);
      nms.add(nm);
      return {
        id,
        name: nm,
        role,
        tier,
        ...(Number.isFinite(n.px) ? { px: Math.min(0.95, Math.max(0.05, n.px)) } : {}),
      };
    });
    if (!seen.has("x") || !seen.has("y")) throw new Error("薬と結果がありません");
    for (const k of pairs(J)) {
      const s = o.arr?.[k],
        w = o.why?.[k];
      if (typeof s === "string" && Object.hasOwn(ST, s)) J.arr[k] = s;
      if (w && typeof w === "object")
        J.why[k] = { type: Object.hasOwn(WHY, w.type) ? w.type : "", text: clean(w.text) };
    }
    J.z =
      Array.isArray(o.z) && o.z.every((i) => J.nodes.some((n) => n.id === i && n.role === "m"))
        ? [...new Set(o.z)]
        : null;
    return J;
  }
  // 例。人も薬も判断も作りもの
  function sample() {
    const J = blank();
    J.q = { who: "入院した高齢の人", what: "睡眠薬", versus: "使わない場合", until: "退院", outcome: "転倒" };
    rename(J, "x", "睡眠薬");
    rename(J, "y", "転倒");
    for (const [n, t, r] of [
      ["年齢", 0],
      ["認知機能の低下", 0],
      ["病棟", 0],
      ["夜のトイレ", 0],
      ["不眠のつらさ", 0, "u"],
      ["ふらつき", 2],
      ["骨折", 4],
    ])
      add(J, n, t, r);
    const id = (n) => J.nodes.find((k) => k.name === n).id,
      set = (a, b, s, type, text) => {
        const k = id(a) + ">" + id(b);
        J.arr[k] = s;
        if (text) J.why[k] = { type, text };
      };
    set("年齢", "睡眠薬", "yes");
    set("年齢", "転倒", "yes");
    set("夜のトイレ", "睡眠薬", "yes");
    set("夜のトイレ", "転倒", "yes");
    set("不眠のつらさ", "睡眠薬", "yes");
    set("睡眠薬", "ふらつき", "yes");
    set("ふらつき", "転倒", "yes");
    set("転倒", "骨折", "yes");
    set("年齢", "病棟", "no", "", "");
    set("不眠のつらさ", "ふらつき", "no", "expert", "(例)眠れないこと自体がふらつきを起こすとは考えにくい");
    return J;
  }
  return {
    TIERS,
    ST,
    WHY,
    ASK,
    MAX,
    blank,
    order,
    name,
    pn,
    pairs,
    model,
    options,
    chosen,
    review,
    add,
    rename,
    remove,
    move,
    put,
    tidy,
    decide,
    question,
    verdict,
    markdown,
    csv,
    dagitty,
    save,
    load,
    sample,
    clean,
    cleanName,
  };
});
