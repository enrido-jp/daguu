"use strict";
const D = DagSim,
  K = DagQuest,
  $ = (id) => document.getElementById(id),
  esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
document.head.prepend(Object.assign(document.createElement("style"), { textContent: D.CSS })); // このページの決まり(css/quest.css)を後ろに置く
const store = {
  get(k, d) {
    try {
      return JSON.parse(localStorage.getItem("daguu-dag4-" + k)) ?? d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem("daguu-dag4-" + k, JSON.stringify(v));
    } catch {
      /* 保存できない環境では何もしない */
    }
  },
};
const VH = 480,
  qs = new URLSearchParams(location.search);
// 答えたあとだけ、図の上に開始位置と竹釘を描く場所を取る
const GATE = -64, // 開始位置の下の端
  PEG = -36, // 一番上の竹釘
  headroom = () => (S.done ? 100 : 0);
const G = {
  i: Math.min(K.count, Math.max(1, +qs.get("q") || 1)) - 1,
  start: qs.get("start") || store.get("start", "all"),
};
let P,
  S,
  log = store.get("log", []);
const pt = (v, plus = true) => (plus && v > 0.0005 ? "+" : v < -0.0005 ? "−" : "") + Math.abs(100 * v).toFixed(1),
  nm = (id) => K.name(P, id),
  pn = (k) => k.split(">").map(nm).join(" → "),
  zn = (Z) => Z.map(nm).join("と");
// 携帯の幅では、図を縦長にして文字を大きく見せる
let VW = 720;
const narrow = matchMedia("(max-width:700px)");
function fit() {
  VW = narrow.matches ? 450 : 720;
  const q = K.problem(G.i);
  P.m.nodes.forEach((n, i) => (n.x = narrow.matches ? q.m.nodes[i].x * 0.6 + 30 : q.m.nodes[i].x));
}
narrow.addEventListener("change", () => {
  stop();
  fit();
  draw();
  ui();
});
function load(i) {
  stop();
  G.i = i;
  P = K.problem(i);
  fit();
  S = {
    keys: G.start === "all" ? [...P.cand] : [],
    look: {},
    pred: null,
    why: null,
    sel: null,
    done: null,
    n: 0,
    t0: Date.now(),
    tries: 0,
  };
  draw();
  ui();
}
const used = () => Object.keys(S.look).length;
function conText(Z) {
  return Z === null
    ? !S.done
      ? "<b>この記録では分からない</b>"
      : "測れない変数がつくる見かけの差が残るので、<b>この記録では分からない</b>"
    : Z.length
      ? `<b>${esc(zn(Z))}</b>を調整して比べる`
      : "<b>何も調整せず</b>、そのまま比べる";
}

// 「この記録では分からない」と答えるときに選ぶ理由。u が正解
function whys() {
  const by = (r) => P.m.nodes.filter((n) => n.role === r),
    u = by("u")[0],
    m = by("m").filter((n) => P.tier[n.id] < P.tier.x);
  if (!u || !m.length) return [];
  const c = m[m.length - 1];
  return [
    ["n", "調べられる人数が足りないから"],
    ["m", `「${esc(c.name)}」が、${esc(P.xn)}を使うかどうかに影響するから`],
    [
      "u",
      `「${esc(u.name)}」が、${esc(P.xn)}を使うかどうかと${esc(P.yn)}の両方に影響するのに、記録がなく調整できないから`,
    ],
    ["d", "記録のままの差が小さく、薬に働きがないから"],
  ];
}
const needWhy = () => K.conclude(P, S.keys) === null && whys().length > 0;

// 「調整する」を、だれとだれを比べるかで言い直す
function howText(Z) {
  return Z && Z.length
    ? `「調整する」とは、その変数が同じ人どうしで比べることです。ここでは、${esc(zn(Z))}が同じ人どうしで、${esc(P.xn)}を使った人と使わなかった人を比べます。`
    : "「調整する」とは、その変数が同じ人どうしで比べることです。";
}

// ---------- 図 ----------
function draw() {
  const fin = S.done,
    all = {
      nodes: P.m.nodes,
      edges: [...P.cand, "x>y"].map((k) => {
        const [a, b] = k.split(">");
        return { a, b, w: 0.3 };
      }),
    },
    sv = $("sv");
  sv.setAttribute("viewBox", `0 ${-headroom()} ${VW} ${VH + headroom()}`);
  const ys = P.tiers.map((_, t) => P.m.nodes.filter((n) => P.tier[n.id] === t)[0].y);
  let o = P.tiers
    .map(
      (t, i) =>
        `<rect class="band" x="0" y="${ys[i] - 27}" width="${VW}" height="54"/><text class="bt" x="8" y="${ys[i] - 8}">${t}</text>`,
    )
    .join("");
  const Z = K.conclude(P, S.keys) || [];
  o += D.svg(all, { Z: fin ? fin.Z || [] : Z, sel: S.sel });
  // 開始位置と竹釘。原因の変数ではないので、線も矢印も付けない
  if (fin) {
    const px = startX();
    o += `<path class="mouth" d="M${px - 26} ${GATE - 22}H${px + 26}L${px + 12} ${GATE}H${px - 12}Z"/><text class="bt" x="${px + 34}" y="${GATE - 7}">開始位置</text>`;
    for (const [dx, dy] of [
      [0, 0],
      [-15, 15],
      [15, 15],
    ])
      o += `<circle class="peg" cx="${px + dx}" cy="${PEG + dy}" r="3.5"/>`;
  }
  sv.innerHTML = o;
  let extra = "";
  for (const g of sv.querySelectorAll(".e")) {
    const k = g.dataset.e,
      on = S.keys.includes(k),
      tr = P.truth.includes(k),
      at = D.edgeGeo(all, { a: k.split(">")[0], b: k.split(">")[1] }).at(0.5);
    if (k === "x>y") {
      g.classList.add("quest");
      if (!fin)
        extra += `<circle cx="${at[0]}" cy="${at[1]}" r="13" fill="var(--card)" stroke="var(--shu)"/><text class="qm" x="${at[0]}" y="${at[1] + 6}">?</text>`;
      continue;
    }
    if (!fin) {
      if (!on) g.classList.add("cand");
      continue;
    }
    if (!on && !tr) {
      g.remove();
      continue;
    }
    if (on !== tr) {
      const v = fin.vital.includes(k);
      g.classList.add(v ? "wr" : "mild");
      if (on) g.classList.add("over");
      extra += `<text class="wl" x="${at[0]}" y="${at[1] + 4}">${on ? "本当はない" : "見落とし"}</text>`;
    }
  }
  sv.insertAdjacentHTML("beforeend", extra);
  for (const g of sv.querySelectorAll(".n")) {
    g.removeAttribute("tabindex");
    g.removeAttribute("role");
    g.removeAttribute("aria-pressed");
  }
  const l = (c, d, w) =>
    `<svg width="34" height="10"><path d="M0 5H34" stroke="var(${c})" stroke-width="${w}" ${d ? `stroke-dasharray="${d}"` : ""}/></svg>`;
  $("lg").innerHTML = fin
    ? `<span>${l("--s2", "", 4)}答えを変える間違い</span><span>${l("--sub", "", 3)}答えに影響しない間違い</span><span>${l("--s1", "", 3)}薬の働き</span><span>破線: 描いたけれど、本当はなかった矢印</span><span>朱の玉: 薬を使った人、白い玉: 使わなかった人</span><span>開始位置: 玉は1人ずつ落ち、竹釘に当たって、当てはまる変数へ分かれます。どれにも当てはまらない人は脇へ外れます</span><span>矢印を通らずに変数へ落ちる玉: 図の矢印とは別の理由で、その変数に当てはまった人です</span><span>開始位置は、原因の変数ではありません</span>`
    : `<span>${l("--gr", "", 2)}ある矢印</span><span>${l("--gr", "2 6", 2)}消した矢印(押すと戻ります)</span><span>${l("--shu", "", 3)}知りたい矢印</span><span>四角の囲み: 描いた図の結論で、調整する変数</span><span>点線の枠: 記録に残っていない変数</span>`;
  document.body.classList.toggle("fin", !!fin);
}
$("sv").addEventListener("click", (ev) => {
  const g = ev.target.closest(".e");
  if (!g || S.done || g.dataset.e === "x>y") return;
  const k = g.dataset.e;
  set(k, !S.keys.includes(k));
});
function set(k, on) {
  if (S.done) return;
  S.keys = P.cand.filter((c) => (c === k ? on : S.keys.includes(c)));
  S.sel = k;
  S.n++;
  draw();
  ui();
}
function look(k) {
  if (S.look[k] || used() >= P.looks) return;
  S.look[k] = K.look(P, k);
  S.sel = k;
  draw();
  ui();
}

// ---------- 画面 ----------
const hasU = () => P.m.nodes.some((n) => n.role === "u");
function lookText(k) {
  const r = S.look[k],
    [a, b] = k.split(">").map((i) => esc(nm(i)));
  if (r.none) return "比べられる人がいませんでした。";
  return `<b>${r.link ? "つながりが残ります" : "つながりは見えません"}</b>: 「${a}」の人とそうでない人で、「${b}」の割合の差は ${pt(r.d)} ポイント(95%信頼区間 ${pt(r.d - r.ci)} 〜 ${pt(r.d + r.ci)})。${r.Z.length ? `${esc(zn(r.Z))}は調整してあります。` : ""}${r.link ? (hasU() ? "矢印があるか、記録にない変数がつないでいるかの、どちらかです。" : "") : "矢印はなさそうです。ただし弱い矢印は見落とすことがあります。"}`;
}
function pairs() {
  let h = "",
    t = null;
  for (const k of P.cand) {
    const b = k.split(">")[1],
      on = S.keys.includes(k),
      can = K.testable(P, k);
    if (b !== t) {
      t = b;
      h += `<h3>「${esc(nm(b))}」に入る矢印</h3>`;
    }
    h += `<div class="pair ${S.sel === k ? "sel" : ""}"><div class="row"><span class="nm">${esc(pn(k))}</span><button data-k="${k}" data-v="1" class="${on ? "on" : ""}" aria-pressed="${on}" aria-label="${esc(pn(k))} ある">ある</button><button data-k="${k}" data-v="0" class="${on ? "" : "on"}" aria-pressed="${!on}" aria-label="${esc(pn(k))} ない">ない</button>${can ? `<button data-l="${k}" ${S.look[k] || used() >= P.looks ? "disabled" : ""} aria-label="${esc(pn(k))} を調べる">${S.look[k] ? "調査済み" : "調べる"}</button>` : `<span class="note">記録なし</span>`}</div>${S.look[k] ? `<p class="rs">${lookText(k)}</p>` : ""}</div>`;
  }
  return h;
}
const PRED = [
  [1, "もっと高い"],
  [0, "ほぼ同じ"],
  [-1, "もっと低い"],
];
function ui() {
  const act = document.activeElement,
    fk =
      (act &&
        act.dataset &&
        (act.dataset.k
          ? `[data-k="${act.dataset.k}"][data-v="${act.dataset.v}"]`
          : act.dataset.l
            ? `[data-l="${act.dataset.l}"]`
            : act.dataset.p
              ? `[data-p="${act.dataset.p}"]`
              : act.dataset.w && act.tagName === "BUTTON"
                ? `[data-w="${act.dataset.w}"]`
                : null)) ||
      (act && act.type === "radio" ? `input[name="${act.name}"][value="${act.value}"]` : null);
  const e = K.effect(P, null),
    sc = store.get("score", {});
  let h = `<div class="box"><div class="row st">${Array.from({ length: K.count }, (_, i) => `<button data-q="${i}" class="${i === G.i ? "on" : ""}">第${i + 1}問${sc[i] != null ? ` ${sc[i]}点` : ""}</button>`).join("")}</div>
<h2>${esc(P.ask)}</h2><p>記録のまま比べると、「${esc(P.yn)}」の割合は、${esc(P.xn)}を使った人の方が <b>${pt(Math.abs(e.raw), false)} ポイント${e.raw > 0 ? "高く" : "低く"}</b>なっています。これは薬の働きでしょうか。</p><h3>分かっていること</h3><ul>${P.clue.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></div>`;
  if (!S.done) {
    h += `<div class="box"><h2>1. 図を描く</h2><p class="note">変数は、起きた順に上から並んでいます。矢印は上から下へだけ引けます。${G.start === "all" ? "はじめは全部の矢印があります。ないと言えるものを消してください。" : "はじめは矢印がありません。あると思うものを足してください。"}</p><p class="row"><b>調べられる回数: あと${P.looks - used()}回</b></p>${pairs()}</div>
<div class="box"><h2>2. 描いた図の結論</h2><p class="con" aria-live="polite">${conText(K.conclude(P, S.keys))}</p><p class="note">${howText(K.conclude(P, S.keys))}</p><p class="note">この図が正しければ、という前提での答えです。矢印を変えると、結論も変わります。</p>
${
  needWhy()
    ? `<h3>なぜ分からないのですか</h3><p class="note">いちばん大事な理由を1つ選んでください。</p><div class="whys">${whys()
        .map(
          ([v, t]) =>
            `<button data-w="${v}" class="${S.why === v ? "on" : ""}" aria-pressed="${S.why === v}">${t}</button>`,
        )
        .join("")}</div>`
    : ""
}
<h2 class="step">3. 本当の差を予想する</h2><p>薬の本当の働きによる差は、記録のままの差(${pt(e.raw)} ポイント)と比べて</p><div class="row">${PRED.map(([v, t]) => `<button data-p="${v}" class="${S.pred === v ? "on" : ""}" aria-pressed="${S.pred === v}">${t}</button>`).join("")}</div>
<div class="row"><button class="main" id="go" ${S.pred == null || (needWhy() && !S.why) ? "disabled" : ""}>この図で答える</button>${needWhy() && !S.why ? `<span class="note">先に、分からない理由を選んでください</span>` : S.pred == null ? `<span class="note">先に予想を選んでください</span>` : ""}</div></div>`;
  } else h += resultHtml();
  $("ui").innerHTML = h;
  $("ex").innerHTML = extra();
  if (S.done) chart(1);
  if (fk) {
    const x = document.querySelector(fk);
    if (x) x.focus({ preventScroll: true });
  }
  FigJump.bar(
    AN
      ? { text: "本当の図に、玉を流しています。", skip }
      : S.done
        ? { text: `${S.done.total}点`, link: "解説を読む", target: () => $("res") }
        : null,
  );
}
function resultHtml() {
  const j = S.done,
    e = K.effect(P, j.Z),
    sc = j.score;
  const why = j.ok
    ? j.Z === null
      ? S.why === "u"
        ? "分からない理由も合っています。"
        : "ただし、分からない理由が違います。測れない変数が、薬を使うかどうかと結果の両方に影響するためです。"
      : sc.set < 50
        ? "答えは正しく出ます。ただし、調整しなくてもよい変数も入っていました。"
        : "この調整で、本当の働きが取り出せます。"
    : j.Z === null
      ? "慎重な答えですが、この問題では、図を絞れば答えが出せました。"
      : P.imp
        ? "この記録では、どう調整しても見かけの差が残ります。"
        : "この調整では、見かけの差が残ります。";
  return `<div class="box" id="res"><p class="vd ${j.ok ? "ok" : "no"}">${j.ok ? "正しい調整です" : "調整する変数が違います"}: ${j.total}点${S.tries > 1 ? "(描き直し。記録には残りません)" : ""}</p><p>あなたの答え: ${conText(j.Z)}。${why}</p>
<svg id="ch" viewBox="0 0 460 150" style="width:100%;height:auto" role="img" aria-label="3つの差の図"></svg>
<div class="ov"><table><tr><th>「${esc(P.yn)}」の割合の差</th><th>ポイント</th></tr><tr><td>記録のまま</td><td>${pt(e.raw)}</td></tr>${j.Z ? `<tr><td>あなたの調整</td><td>${pt(e.adj)}</td></tr>` : ""}${P.imp && !j.Z ? `<tr><td>薬の前の、測った変数を全部調整する</td><td>${pt(e.all)}</td></tr>` : ""}<tr><td>本当の差(同じ人が、薬を使った場合と使わない場合)</td><td>${pt(e.truth)}</td></tr></table></div>
<p>${esc(P.d)}</p>
${j.wrong.length ? `<h3>本当の図と違った矢印</h3><ul>${j.wrong.map((k) => `<li>${esc(pn(k))}: ${S.keys.includes(k) ? "本当はありません" : "本当はあります"}。${j.miss.includes(k) ? "<b>この1本だけの間違いでも、答えが変わります。</b>" : "この1本だけなら、答えは変わりません。"}</li>`).join("")}</ul>` : "<p>矢印は全部、本当の図と同じでした。</p>"}
<h3>点の内訳</h3><div class="ov"><table><tr><td>調整</td><td>${sc.set} / 50</td></tr><tr><td>差の予想</td><td>${sc.pred} / 15</td></tr><tr><td>答えを変える矢印(${j.vital.length}本)</td><td>${sc.vital} / 25</td></tr><tr><td>残した調査</td><td>${sc.left} / 10</td></tr></table></div>
<div class="row"><button id="again">この図を描き直す</button><button id="pour2">もう一度流す</button>${G.i + 1 < K.count ? `<button class="main" id="next">次の問題</button>` : `<span>これで全問です。おつかれさまでした。</span>`}</div><p class="note">この問題での「正しい調整」は、本当の図のもとで、偏りなく薬の全体の効果が取り出せる調整(妥当な調整集合)のことです。</p><p class="note">人も薬も数も、教材用の作りものです。実際の薬の働きを表すものではありません。</p><p class="note">この問題を書いた人: ${esc(P.by)}</p></div>`;
}
function chart(p) {
  const c = $("ch");
  if (!c) return;
  const j = S.done,
    e = K.effect(P, j.Z),
    rows = [
      ["記録のまま", e.raw, "raw"],
      ...(j.Z ? [["あなたの調整", e.adj, "adj"]] : P.imp ? [["測った変数を全部", e.all, "adj"]] : []),
      ["本当の差", e.truth, "tru"],
    ],
    M = Math.max(0.1, ...rows.map((r) => Math.abs(r[1]))) * 1.25,
    X = (v) => 290 + (v / M) * 130;
  c.innerHTML =
    `<path class="ax" d="M290 6V${rows.length * 44 + 4}"/>` +
    rows
      .map(([t, v, k], i) => {
        const x = X(v * p);
        return `<text x="4" y="${i * 44 + 33}">${t}</text><rect class="${k}" x="${Math.min(290, x)}" y="${i * 44 + 17}" width="${Math.max(1.5, Math.abs(x - 290))}" height="22"/><text x="${v < 0 ? 298 : 282}" y="${i * 44 + 33}" text-anchor="${v < 0 ? "start" : "end"}">${pt(v)}</text>`;
      })
      .join("");
}

// ---------- 答えて流す ----------
let raf = 0,
  AN = null;
function answer() {
  if (S.pred == null || S.done || (needWhy() && !S.why)) return;
  const j = K.judge(P, S.keys, S.pred, used(), S.why);
  S.done = j;
  S.tries++;
  if (S.tries === 1) {
    const sc = store.get("score", {});
    if (sc[G.i] == null) {
      sc[G.i] = j.total;
      store.set("score", sc);
    }
    log.push({
      q: G.i + 1,
      start: G.start,
      sec: Math.round((Date.now() - S.t0) / 1000),
      looks: used(),
      ops: S.n,
      total: j.total,
      ok: j.ok,
      vital: `${j.vital.length - j.miss.length}/${j.vital.length}`,
    });
    store.set("log", log);
  }
  pour();
}
function pour() {
  stop();
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches || qs.has("selftest");
  if (calm) {
    draw();
    ui();
    FigJump.toFig(document.querySelector(".stage"));
    return;
  }
  const m = P.m,
    ix = Object.fromEntries(m.nodes.map((n, i) => [n.id, i])),
    T = 0.75;
  AN = {
    rows: D.simulate(m, 130, 3).map((r) => {
      const from = entries(m, r.v);
      return { ...r, from, off: !from.length };
    }),
    xi: ix.x,
    geo: m.edges.map((e) => ({ a: ix[e.a], t0: (P.tier[e.a] + 1) * T, t1: (P.tier[e.b] + 1) * T, g: D.edgeGeo(m, e) })),
    gate: m.nodes.map((n) => {
      const t1 = (P.tier[n.id] + 1) * T;
      return { path: fall(n), t0: Math.max(0, t1 - 2 * T), t1 };
    }),
    end: 130 * 0.035 + (P.tiers.length + 1) * T,
    t0: null,
  };
  draw();
  ui();
  AN.wait = FigJump.toFig(document.querySelector(".stage"));
  raf = requestAnimationFrame(frame);
}
const isRoot = (id) => !P.m.edges.some((e) => e.b === id);
// 開始位置の横の場所: 手前に原因のない変数の真ん中。1つだけなら、その真上
function startX() {
  const r = P.m.nodes.filter((n) => isRoot(n.id) && n.role !== "y" && P.m.edges.some((e) => e.a === n.id));
  return r.reduce((a, n) => a + n.x, 0) / r.length;
}
// 開始位置から変数 n までの落ち方。竹釘に当たってはね、途中の変数はよけて通る。
// 手前に原因のない変数のほか、図の矢印とは別の理由で当てはまった人も、この道で落ちる
function fall(n) {
  const a = startX(),
    hit = PEG - 8,
    w = D.half(n)[0] * 0.6,
    b = [n.x + Math.max(-w, Math.min(w, a - n.x)), n.y - 18],
    at = (y) => Math.sqrt((y - hit) / (b[1] - hit)),
    way = [[0, a]];
  for (const m of [...P.m.nodes].sort((s, t) => s.y - t.y)) {
    if (m.id === n.id || m.y + 18 >= b[1]) continue;
    const x = a + (b[0] - a) * at(m.y),
      gap = D.half(m)[0] + 12;
    if (Math.abs(x - m.x) < gap) {
      const e = m.x + (x < m.x ? -gap : gap);
      way.push([at(m.y - 20), e], [at(m.y + 20), e]);
    }
  }
  way.push([1, b[0]]);
  return { b, way };
}
// 落ちる玉の場所(q は 0〜1)
function drop({ b, way }, q) {
  const h = 0.25,
    hit = PEG - 8;
  if (q < h) return [way[0][1], GATE + (hit - GATE) * (q / h) ** 2];
  const r = (q - h) / (1 - h),
    i = Math.max(
      1,
      way.findIndex((p) => p[0] >= r),
    ),
    [r0, x0] = way[i - 1],
    [r1, x1] = way[i];
  return [x0 + ((x1 - x0) * (r - r0)) / (r1 - r0), hit + (b[1] - hit) * r * r - 34 * r * (1 - r)];
}
// 玉が入る変数: その人が当てはまり、手前の原因には当てはまらないもの(先に矢印がある変数だけ)
function entries(m, v) {
  const at = (id) => m.nodes.findIndex((n) => n.id === id);
  return m.nodes.flatMap((n, i) =>
    v[i] && m.edges.some((e) => e.a === n.id) && !m.edges.some((e) => e.b === n.id && v[at(e.a)]) ? [i] : [],
  );
}
function frame(ts) {
  const A = AN;
  if (!A) return;
  if (A.t0 == null) A.t0 = ts + A.wait * 1000;
  const t = (ts - A.t0) / 1000,
    c = $("cv"),
    dp = Math.min(2, devicePixelRatio || 1),
    W = c.clientWidth,
    H = c.clientHeight,
    k = Math.min(W / VW, H / (VH + headroom()));
  c.width = W * dp;
  c.height = H * dp;
  const g = c.getContext("2d"),
    cs = getComputedStyle(document.documentElement);
  g.setTransform(
    k * dp,
    0,
    0,
    k * dp,
    ((W - VW * k) / 2) * dp,
    ((H - (VH + headroom()) * k) / 2 + headroom() * k) * dp,
  );
  for (let i = 0; i < A.rows.length; i++) {
    const u = t - i * 0.035;
    if (u < 0) break;
    const v = A.rows[i].v;
    const ball = (x, y) => {
      g.beginPath();
      g.arc(x + (((i * 37) % 11) - 5) * 0.7, y + (((i * 53) % 9) - 4) * 0.7, 5, 0, 7);
      g.fillStyle = cs.getPropertyValue(v[A.xi] ? "--shu" : "--card");
      g.fill();
      g.lineWidth = 1.8;
      g.strokeStyle = cs.getPropertyValue(v[A.xi] ? "--shu" : "--sub");
      g.stroke();
    };
    const ease = (q) => q * q * (3 - 2 * q);
    for (const j of A.rows[i].from) {
      const n = A.gate[j];
      if (u < n.t0 || u >= n.t1) continue;
      ball(...drop(n.path, (u - n.t0) / (n.t1 - n.t0)));
    }
    // どの変数にも当てはまらない人は、竹釘ではじかれて脇へ外れる
    if (A.rows[i].off && u < 0.9) {
      const w = u / 0.9,
        a = startX();
      g.globalAlpha = w < 0.6 ? 1 : (1 - w) / 0.4;
      ball(
        ...drop(
          {
            b: [0, 6],
            way: [
              [0, a],
              [1, a + (i % 2 ? 110 : -110)],
            ],
          },
          w,
        ),
      );
      g.globalAlpha = 1;
    }
    for (const e of A.geo) if (v[e.a] && u > e.t0 && u < e.t1) ball(...e.g.at(ease((u - e.t0) / (e.t1 - e.t0))));
  }
  if (t < A.end) raf = requestAnimationFrame(frame);
  else skip();
}
function stop() {
  cancelAnimationFrame(raf);
  AN = null;
  const c = $("cv");
  c.width = c.width;
}
function skip() {
  stop();
  ui();
}

// ---------- 試遊の記録と小問 ----------
// [前後, 図, 文, 正解]。前と後は同じ形で、題材だけを変えてある
const QZ = [
  [
    "pre",
    [
      ["c", "年齢", "m", 330, 40],
      ["x", "運動", "x", 110, 130],
      ["y", "骨折", "y", 330, 220],
    ],
    ["c>x", "c>y", "x>y"],
    "年齢",
    0,
  ],
  [
    "pre",
    [
      ["x", "予防薬", "x", 110, 40],
      ["y", "発熱", "y", 330, 40],
      ["z", "受診", "m", 220, 190],
    ],
    ["x>y", "x>z", "y>z"],
    "受診",
    1,
  ],
  [
    "post",
    [
      ["c", "持病", "m", 330, 40],
      ["x", "ワクチン", "x", 110, 130],
      ["y", "入院", "y", 330, 220],
    ],
    ["c>x", "c>y", "x>y"],
    "持病",
    0,
  ],
  [
    "post",
    [
      ["x", "新しい靴", "x", 110, 40],
      ["y", "足の痛み", "y", 330, 40],
      ["z", "相談の電話", "m", 220, 190],
    ],
    ["x>y", "x>z", "y>z"],
    "相談の電話",
    1,
  ],
];
const QA = ["調整する", "調整しない", "分からない"];
let quiz = store.get("quiz", {});
function extra() {
  const both = [0, 1, 2, 3].every((i) => quiz[i] != null),
    ses = [
      ["pre", "はじめの小問(2問)"],
      ["post", "おわりの小問(2問)"],
    ]
      .map(
        ([w, t]) =>
          `<details class="quiz" data-w="${w}" ${openD[w] ? "open" : ""}><summary>${t}${QZ.every((q, i) => q[0] !== w || quiz[i] != null) ? " 回答ずみ" : ""}</summary>${QZ.map((q, i) => (q[0] !== w ? "" : `<fieldset><legend>「${q[1].find((n) => n[2] === "x")[1]}」が「${q[1].find((n) => n[2] === "y")[1]}」に与える影響を知りたいとき、「${q[3]}」を調整しますか。調整するとは、「${q[3]}」が同じ人どうしで比べることです</legend><svg viewBox="0 0 440 260" aria-hidden="true">${D.svg(D.make(q[1], q[2]), { mini: true })}</svg>${QA.map((a, k) => `<label><input type="radio" name="z${i}" value="${k}" ${quiz[i] === k ? "checked" : ""}>${a}</label>`).join("")}</fieldset>`)).join("")}</details>`,
      )
      .join("");
  return `<div class="box"><h2>試遊のために</h2><div class="row"><label>図の始め方 <select id="start"><option value="all" ${G.start === "all" ? "selected" : ""}>全部の矢印から消す</option><option value="none" ${G.start === "none" ? "selected" : ""}>何もない図に足す</option></select></label></div><p class="note">変えると、今の問題は最初からになります。</p>${ses}${both ? `<p>小問の正解: はじめ ${[0, 1].filter((i) => quiz[i] === QZ[i][4]).length} / 2、おわり ${[2, 3].filter((i) => quiz[i] === QZ[i][4]).length} / 2。年齢・持病は、調整します(両方の原因なので)。受診・相談の電話は、調整しません(両方の結果なので)。</p>` : `<p class="note">「はじめ」は第1問の前に、「おわり」は最後の問題のあとに答えてください。正解は、4問とも答えると出ます。</p>`}
<details data-w="log" ${openD.log ? "open" : ""}><summary>試遊の記録</summary><p class="note">このブラウザーの中だけに残り、外へは送りません。</p><textarea id="lt" readonly aria-label="試遊の記録">${esc(logText())}</textarea><div class="row"><button id="cp">記録をコピー</button><button id="clr">記録と点を消す</button><span id="cpm" class="note" role="status"></span></div></details></div>`;
}
const openD = {};
const logText = () =>
  (log.length
    ? log
        .map(
          (l) =>
            `第${l.q}問 ${l.start === "all" ? "消す" : "足す"} ${l.sec}秒 調査${l.looks}回 操作${l.ops}回 ${l.total}点 調整${l.ok ? "正" : "誤"} 答えを変える矢印${l.vital}`,
        )
        .join("\n")
    : "まだありません") +
  "\n小問 " +
  QZ.map((q, i) => (quiz[i] == null ? "未" : quiz[i] === q[4] ? "正" : "誤")).join(" ");
for (const box of ["ui", "ex"])
  $(box).addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.k) set(d.k, d.v === "1");
    else if (d.l) look(d.l);
    else if (d.p) {
      S.pred = +d.p;
      ui();
    } else if (d.w) {
      S.why = d.w;
      ui();
    } else if (d.q) {
      load(+d.q);
    } else if (b.id === "go") answer();
    else if (b.id === "again") {
      stop();
      S.done = null;
      draw();
      ui();
      FigJump.toFig(document.querySelector(".stage"));
    } else if (b.id === "pour2") pour();
    else if (b.id === "next") {
      load(G.i + 1);
      scrollTo(0, 0);
    } else if (b.id === "cp") {
      const t = $("lt");
      t.select();
      (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).then(
        () => ($("cpm").textContent = "コピーしました"),
        () => ($("cpm").textContent = "選択したので、手でコピーしてください"),
      );
    } else if (b.id === "clr") {
      if (b.dataset.sure) {
        log = [];
        quiz = {};
        for (const k of ["log", "quiz", "score"]) store.set(k, k === "log" ? [] : {});
        ui();
      } else {
        b.dataset.sure = 1;
        b.textContent = "もう一度押すと消えます";
      }
    }
  });
$("ex").addEventListener("change", (ev) => {
  const t = ev.target;
  if (t.id === "start") {
    G.start = t.value;
    store.set("start", t.value);
    load(G.i);
  } else if (t.name && t.name[0] === "z") {
    quiz[+t.name.slice(1)] = +t.value;
    store.set("quiz", quiz);
    ui();
  }
});
$("ex").addEventListener(
  "toggle",
  (ev) => {
    if (ev.target.dataset && ev.target.dataset.w) openD[ev.target.dataset.w] = ev.target.open;
  },
  true,
);
load(G.i);

if (qs.has("selftest")) {
  const bad = [],
    ck = (c, m) => {
      if (!c) bad.push(m);
    },
    keep = ["score", "log", "quiz", "start"].map((k) => [k, store.get(k, null)]);
  try {
    for (const st of ["all", "none"])
      for (let i = 0; i < K.count; i++) {
        G.start = st;
        load(i);
        ck(S.keys.length === (st === "all" ? P.cand.length : 0), "始め方");
        ck(!$("ui").innerHTML.includes("undefined") && !$("ui").innerHTML.includes("NaN"), "文字 " + i);
        ck($("go").disabled, "予想の前に答えられる");
        for (const k of P.cand) {
          const v = P.truth.includes(k) ? "1" : "0";
          $("ui").querySelector(`[data-k="${k}"][data-v="${v}"]`).click();
        }
        $("ui")
          .querySelector(`[data-p="${K.direction(P)}"]`)
          .click();
        if (needWhy()) {
          ck($("go").disabled, "理由の前に答えられる");
          $("ui").querySelector('[data-w="u"]').click();
        }
        const l = $("ui").querySelector("[data-l]:not(:disabled)");
        l.click();
        ck(used() === 1, "調べる");
        while ($("ui").querySelector("[data-l]:not(:disabled)"))
          $("ui").querySelector("[data-l]:not(:disabled)").click();
        ck(used() === Math.min(P.looks, P.cand.filter((k) => K.testable(P, k)).length), "回数");
        $("go").click();
        ck(S.done.total === 90, `満点から調査の分を引いた点 ${S.done.total}`);
        ck(!$("ui").innerHTML.includes("undefined") && !$("ui").innerHTML.includes("NaN"), "結果の文字");
        ck(!$("sv").querySelector(".wr,.mild"), "間違いの印");
        $("again").click();
        ck(!S.done, "描き直し");
        load(i);
        S.keys = [];
        S.pred = 0;
        draw();
        ui();
        $("go").click();
        ck(!S.done.ok && $("sv").querySelector(".wr"), "全部消すと外れる " + i);
        ck(document.documentElement.scrollWidth <= innerWidth, "はみ出し");
      }
    const e0 = $("sv").querySelector(".e");
    load(0);
    const s0 = S.keys.length;
    $("sv")
      .querySelector(".e:not(.quest) .hitp")
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    ck(S.keys.length !== s0, "図を押す");
  } catch (e) {
    bad.push(String(e.stack || e));
  }
  keep.forEach(([k, v]) => {
    if (v === null) {
      try {
        localStorage.removeItem("daguu-dag4-" + k);
      } catch {
        /* なし */
      }
    } else store.set(k, v);
  });
  document.title = bad.length ? "NG " + bad.slice(0, 5).join(" / ") : "selftest OK";
}
