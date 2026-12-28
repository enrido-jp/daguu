"use strict";
const D = DagSim,
  K = DagPlan,
  $ = (id) => document.getElementById(id),
  esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]),
  qs = new URLSearchParams(location.search),
  TEST = qs.has("selftest");
document.head.prepend(Object.assign(document.createElement("style"), { textContent: D.CSS })); // このページの決まり(css/plan.css)を後ろに置く
const KEY = "daguu-plan-1",
  get = () => {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  };
let J = K.blank(),
  R,
  S = { step: 0, cur: null, all: true, list: "todo", drop: "" },
  undo = null,
  saveNg = false;
function keep() {
  if (TEST) return;
  try {
    localStorage.setItem(KEY, K.save(J));
  } catch {
    saveNg = true;
  }
}
try {
  const t = get();
  if (t && !TEST) J = K.load(t);
} catch {
  /* 読めない控えは使わない */
}
const say = (t) => {
  $("msg").textContent = t;
  clearTimeout(say.t);
  say.t = setTimeout(() => ($("msg").textContent = ""), 5000);
};
const nm = (id) => esc(K.name(J, id)),
  pn = (k) => esc(K.pn(J, k)),
  today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
function upd() {
  R = K.review(J);
  keep();
  draw();
  ui();
}

// ---------- 図 ----------
const narrow = matchMedia("(max-width:700px)");
narrow.addEventListener("change", () => {
  draw();
});
// 図の中の名前は、幅で切る(半角の文字は、全角の0.55文字分と数える)
const short = (s, n) => {
  let w = 0;
  const c = [...s];
  for (let i = 0; i < c.length; i++)
    if ((w += c[i].charCodeAt(0) < 256 ? 0.55 : 1) > n) return c.slice(0, i - 1).join("") + "…";
  return s;
};
function layout(W) {
  const o = K.order(J),
    pos = {},
    tiers = [];
  let y = 0;
  const FR = [0.5, 0.2, 0.78, 0.36, 0.64, 0.14, 0.86],
    gap = narrow.matches && W < 700 ? 40 : 44;
  for (let t = 0; t < 5; t++) {
    const g = o.filter((n) => n.tier === t);
    if (!g.length) continue;
    const h = 34 + g.length * gap - 8;
    tiers.push({ t, y, h });
    g.forEach((n, i) => {
      const d = g.length === 1 ? (n.role === "x" ? 0.3 : n.role === "y" ? 0.6 : 0.75) : FR[i % 7];
      pos[n.id] = [Math.round((n.px ?? d) * (W - 110) + 55), y + 30 + i * gap];
    });
    y += h + 14;
  }
  return { pos, tiers, H: y - 14, W };
}
let LY;
function figure(W, chars) {
  const L = layout(W),
    m = K.model(J),
    all = {
      nodes: m.nodes.map((n) => ({ ...n, name: short(n.name, chars), x: L.pos[n.id][0], y: L.pos[n.id][1] })),
      edges: [...R.pairs, "x>y"].map((k) => {
        const [a, b] = k.split(">");
        return { a, b, w: 0.05 };
      }),
    };
  return {
    L,
    svg:
      L.tiers
        .map(
          (t) =>
            `<rect class="band" x="0" y="${t.y}" width="${W}" height="${t.h}"/><text class="bt" x="6" y="${t.y + 16}">${K.TIERS[t.t]}</text>`,
        )
        .join("") + D.svg(all, { Z: R.Z || [] }),
  };
}
const kind = (k) =>
  k === "x>y"
    ? "quest"
    : R.fragile.includes(k)
      ? "red"
      : J.arr[k] === "no"
        ? "gone"
        : R.useful.includes(k)
          ? "blue"
          : S.all
            ? "thin"
            : "gone";
function draw() {
  const f = figure(narrow.matches ? 430 : 720, narrow.matches ? 8 : 12),
    sv = $("sv");
  LY = f.L;
  sv.setAttribute("viewBox", `0 0 ${f.L.W} ${f.L.H}`);
  sv.innerHTML = f.svg;
  for (const g of sv.querySelectorAll(".e")) {
    const k = g.dataset.e;
    g.classList.add(kind(k));
    if (k === S.cur) {
      g.classList.add("cur");
      g.classList.remove("gone");
    }
  }
  for (const g of sv.querySelectorAll(".n")) for (const a of ["tabindex", "role", "aria-pressed"]) g.removeAttribute(a);
  const l = (c, d, w) =>
    `<svg width="34" height="10"><path d="M2 5H32" stroke="var(${c})" stroke-width="${w}" stroke-linecap="round" ${d ? `stroke-dasharray="${d}"` : ""}/></svg>`;
  $("lg").innerHTML =
    `<span>${l("--ink", "", 3)}知りたいこと</span><span>${l("--shu", "2 7", 4)}消した矢印のうち、もしあれば答えが崩れるもの</span><span>${l("--s1", "", 4)}ないと言えれば役に立つ矢印</span><span>${l("--gr", "", 1.5)}どちらでも答えが同じ矢印</span><span>四角の囲み: 調整する変数</span><span>点線の枠: 測れない変数</span><label><input type="checkbox" id="thin" ${S.all ? "checked" : ""}> 細い線も出す</label><span>変数は、左右に動かせます。</span>`;
  $("left").hidden = S.step === 0;
}
let drag = null;
$("sv").addEventListener("pointerdown", (ev) => {
  const n = ev.target.closest(".n");
  if (!n) return;
  drag = { id: n.dataset.n, x: ev.clientX, p: LY.pos[n.dataset.n][0], on: false };
  $("sv").setPointerCapture(ev.pointerId);
});
$("sv").addEventListener("pointermove", (ev) => {
  if (!drag) return;
  const k = $("sv").getScreenCTM().a,
    dx = (ev.clientX - drag.x) / k;
  if (!drag.on && Math.abs(dx) < 5) return;
  drag.on = true;
  J.nodes.find((n) => n.id === drag.id).px = Math.min(0.98, Math.max(0.02, (drag.p + dx - 55) / (LY.W - 110)));
  draw();
});
for (const e of ["pointerup", "pointercancel"])
  $("sv").addEventListener(e, () => {
    if (drag && drag.on) keep();
    drag = null;
  });
$("sv").addEventListener("click", (ev) => {
  const g = ev.target.closest(".e");
  if (!g || g.dataset.e === "x>y") return;
  S.cur = g.dataset.e;
  S.step = 2;
  draw();
  ui();
});
$("lg").addEventListener("change", (ev) => {
  if (ev.target.id === "thin") {
    S.all = ev.target.checked;
    draw();
  }
});

// ---------- 画面 ----------
const STEPS = ["1. 問い", "2. 変数", "3. 矢印", "4. 結論"];
const steps = () =>
  ($("steps").innerHTML = STEPS.map(
    (t, i) =>
      `<button data-step="${i}" class="${S.step === i ? "on" : ""}" aria-current="${S.step === i ? "step" : "false"}">${t}</button>`,
  ).join(""));
const nav = (i) =>
  `<div class="row step">${i > 0 ? `<button data-step="${i - 1}">前へ</button>` : ""}${i < 3 ? `<button class="main" data-step="${i + 1}">次へ: ${STEPS[i + 1].slice(3)}</button>` : ""}</div>`;
const conclusion = () => `<p class="con ${R.Z ? "ok" : ""}" aria-live="polite"><b>${esc(K.verdict(J, R))}</b></p>`;
const HINT = {
  who: "例: 入院した高齢の人",
  what: "例: 睡眠薬",
  versus: "例: 使わない場合、別の薬",
  until: "例: 退院",
  outcome: "例: 転倒",
};
function ui1() {
  return `<div class="box"><h2>何を知りたいか</h2><p class="note">問いが変わると、調整する変数も変わります。先に決めておきます。</p>${K.ASK.map(([k, t]) => `<label class="f">${t}<input data-ask="${k}" value="${esc(J.q[k])}" placeholder="${HINT[k]}" maxlength="200"></label>`).join("")}<p id="qq">${esc(K.question(J))}</p><p class="note">この設計帳が扱うのは、途中の働きも含めた全体の効果です。時間とともに変わる治療や、途中を除いた直接の効果は扱えません。</p>${nav(0)}</div>
<div class="box"><h2>ファイル</h2><div class="row"><button id="ex">例を開く</button><button id="open">作業ファイルを開く</button><button id="new">全部消して新しく始める</button>${undo ? `<button id="undo">直前の内容に戻す</button>` : ""}</div><p class="note">例は、人も薬も判断も作りものです。</p></div>`;
}
function ui2() {
  const o = K.order(J);
  return `<div class="box"><h2>変数を、起きた順に並べる</h2><p class="note">上にあるものほど先に起きたと考えます。矢印は、上から下へだけ引けます。測れない変数も入れてください。</p>
<form id="add" class="row"><label class="f" style="flex:1 1 150px">変数の名前<input id="an" maxlength="40" autocomplete="off"></label><label class="f">時期<select id="at">${[0, 2, 4].map((t) => `<option value="${t}" ${S.at === t ? "selected" : ""}>${K.TIERS[t]}</option>`).join("")}</select></label><label><input type="checkbox" id="au"> 測れない</label><button class="main">足す</button></form>
${[0, 1, 2, 3, 4]
  .map((t) => {
    const g = o.filter((n) => n.tier === t);
    return g.length
      ? `<h3>${K.TIERS[t]}</h3>` +
          g
            .map(
              (n, i) =>
                `<div class="vr"><div class="row"><input data-name="${n.id}" value="${esc(n.name)}" maxlength="40" aria-label="変数の名前">${t % 2 ? `<span class="note">${n.role === "x" ? "調べたい薬・治療・曝露" : "調べたい結果"}</span>` : `<button data-mv="${n.id}" data-d="-1" ${i ? "" : "disabled"} aria-label="${esc(n.name)} を前へ">前へ</button><button data-mv="${n.id}" data-d="1" ${i < g.length - 1 ? "" : "disabled"} aria-label="${esc(n.name)} を後へ">後へ</button>`}</div>${t % 2 ? "" : `<div class="row"><select data-tier="${n.id}" aria-label="${esc(n.name)} の時期">${[0, 2, 4].map((v) => `<option value="${v}" ${v === t ? "selected" : ""}>${K.TIERS[v]}</option>`).join("")}</select><label><input type="checkbox" data-u="${n.id}" ${n.role === "u" ? "checked" : ""}> 測れない</label><button data-del="${n.id}" aria-label="${esc(n.name)} を消す">消す</button></div>`}</div>`,
            )
            .join("")
      : "";
  })
  .join("")}
<p class="note">変数 ${J.nodes.length} 個(${K.MAX}個まで)。矢印の候補は ${R.pairs.length} 組です。全部に答える必要はありません。</p>${nav(1)}</div>`;
}
const tag = (k) =>
  R.need.includes(k)
    ? `<span class="tg r">理由が必要</span>`
    : R.fragile.includes(k)
      ? `<span class="tg r">答えを支える前提</span>`
      : R.useful.includes(k)
        ? `<span class="tg b">確かめる価値あり</span>`
        : "";
// 次に決める1組: 理由の足りないもの → 役に立つもの → まだ決めていないもの
const nextOf = () =>
  R.need.find((k) => k !== S.cur) ||
  R.useful.find((k) => k !== S.cur && !J.arr[k]) ||
  R.pairs.find((k) => k !== S.cur && !J.arr[k]) ||
  null;
function card() {
  if (!S.cur || !R.pairs.includes(S.cur))
    S.cur = R.need[0] || R.useful.find((k) => !J.arr[k]) || R.pairs.find((k) => !J.arr[k]) || null;
  const k = S.cur;
  if (!k)
    return `<p>${R.pairs.length ? "全部の組を決めました。直したい組は、下の一覧か図から選べます。" : "矢印の候補がありません。先に変数を足してください。"}</p>`;
  const [a, b] = k.split(">"),
    s = J.arr[k],
    w = J.why[k] || {},
    red = R.fragile.includes(k),
    blue = R.useful.includes(k),
    after = J.nodes.find((n) => n.id === a).tier;
  return `<div class="card ${red ? "red" : blue ? "blue" : ""}"><p class="q"><b>「${nm(a)}」は「${nm(b)}」に、直接影響しますか</b></p><p class="note">ほかの変数を通る影響は、ここでは数えません。</p><div class="row">${Object.entries(
    K.ST,
  )
    .map(([v, t]) => `<button data-st="${v}" class="${s === v ? "on" : ""}" aria-pressed="${s === v}">${t}</button>`)
    .join("")}</div>
${blue ? `<p>${R.Z ? "ここが「ない」と言えれば、調整する変数を減らせます。" : "ここが「ない」と言えれば、答えが出ます。"}</p>` : ""}${
    s === "no"
      ? `<p>${red ? "<b>ここがもし「ある」なら、今の答えは崩れます。</b>ないと考える理由を書いてください。" : "今の答えには影響しません。理由は、書かなくてもかまいません。"}</p><label class="f">理由の種類<select id="wt"><option value="">選ばない</option>${Object.entries(
          K.WHY,
        )
          .map(([v, t]) => `<option value="${v}" ${w.type === v ? "selected" : ""}>${t}</option>`)
          .join(
            "",
          )}</select></label><label class="f">理由<input id="wx" value="${esc(w.text || "")}" maxlength="200" placeholder="例: 薬は曜日で決まり、病状は見ていない"></label>`
      : s === "unk"
        ? `<p>「ある」と同じに扱います。その方が、間違いが少なくなります。</p>`
        : ""
  }
<div class="row"><button id="nx" ${nextOf() ? "" : "disabled"}>次の組へ</button></div></div>`;
}
const LISTS = [
  ["need", "理由が必要"],
  ["useful", "確かめる価値あり"],
  ["todo", "未検討"],
  ["all", "全部"],
];
const inList = (t) =>
  t === "need" ? R.need : t === "useful" ? R.useful : t === "todo" ? R.pairs.filter((k) => !J.arr[k]) : R.pairs;
function ui3() {
  const L = inList(S.list);
  return `<div class="box"><h2>矢印を、理由を付けて消す</h2><p class="note">はじめは、全部の矢印があるとみなします。ないと言えるものだけを消してください。途中でやめても、決めていない組は「ある」として答えが出ます。</p>${conclusion()}${card()}
<div class="row">${LISTS.map(([v, t]) => `<button data-ls="${v}" class="${S.list === v ? "on" : ""}" aria-pressed="${S.list === v}">${t} ${inList(v).length}</button>`).join("")}</div><ul class="ls">${L.map((k) => `<li><button data-cur="${k}" class="${S.cur === k ? "on" : ""}"><span class="a">${pn(k)}</span><small>${K.ST[J.arr[k]] || "未検討"}</small>${tag(k)}</button></li>`).join("") || `<li class="note">ありません</li>`}</ul>${nav(2)}</div>`;
}
function ui4() {
  const O = R.options;
  return `<div class="box"><h2>結論</h2><p>${esc(K.question(J))}</p>${conclusion()}<p class="note">「調整する」とは、その変数が同じ人どうしで比べることです。</p><details><summary>「答えが出る」「答えが崩れる」の意味</summary><p class="note">答えが出る: 測った変数だけからなる「妥当な調整集合」が、少なくとも1つあることです。妥当とは、描いた図と両立するどの分布でも、その変数が同じ人どうしの比較を平均すれば、薬の全体の効果に一致することをいいます(<a href="https://arxiv.org/abs/1803.00116" target="_blank" rel="noopener">van der Zanderら 2019</a>)。</p><p class="note">答えが崩れる: いまの調整集合が、妥当でなくなることです。</p><p class="note">答えが出ない場合でも、操作変数など、調整以外の方法で効果が分かることがあります。この設計帳では扱いません。また、人数が足りるか、測り方が正しいかは調べていません。</p></details><p class="note">描いた図が正しければ、という前提での答えです。図が正しいことを示すものではありません。</p>
${O.length > 1 ? `<h3>調整する変数の組を選ぶ</h3>${O.map((z, i) => `<p style="margin:2px 0"><label><input type="radio" name="z" value="${i}" ${z === R.Z ? "checked" : ""}> ${z.length ? z.map(nm).join("、") : "何も調整しない"} <small class="note">消した矢印のうち、支えになっているもの ${R.count[i]}本</small></label></p>`).join("")}` : ""}
${R.Z ? `<h3>この答えを支える前提</h3><p>次のどれか1つでも違えば、この調整集合は妥当でなくなり、偏りが残る可能性があります。</p><details open><summary>描いていない共通の原因はない(${R.hidden.length}組)</summary><ul>${R.hidden.map((k) => `<li>${k.split(">").map(nm).join(" と ")}</li>`).join("")}</ul></details><details open><summary>次の直接の影響はない(${R.fragile.length}本)</summary><ul>${R.fragile.map((k) => `<li>${pn(k)}: ${J.why[k]?.text ? esc((J.why[k].type ? K.WHY[J.why[k].type] + "。" : "") + J.why[k].text) : `<b>理由が未記入</b> <button data-go="${k}">書く</button>`}</li>`).join("") || "<li>ありません</li>"}</ul></details>${R.order.length ? `<details open><summary>同じ時期の中の順(${R.order.length}組)</summary><p class="note">順が逆だと、答えが崩れます。</p><ul>${R.order.map((k) => `<li>${nm(k.split(">")[0])} は ${nm(k.split(">")[1])} より先</li>`).join("")}</ul></details>` : ""}` : `<h3>答えを出すには</h3>${R.useful.length ? `<p>次のどれか1本でも「ない」と言えれば、答えが出ます。</p><ul>${R.useful.map((k) => `<li>${pn(k)} <button data-go="${k}">見直す</button></li>`).join("")}</ul>` : "<p>1本消すだけで答えが出る矢印はありません。2本以上を消すか、測れない変数を測る方法を考えてください。</p>"}<p class="note">都合のよい矢印を、理由なしに消さないでください。言えないときは、「この研究では答えが出ない」が結論です。</p>`}${nav(3)}</div>
<div class="box"><h2>書き出す</h2><div class="row"><button data-out="print">印刷・PDF</button><button data-out="md">文書(Markdown)</button><button data-out="csv">矢印の表(CSV)</button><button data-out="svg">図(SVG)</button><button data-out="png">図(PNG)</button><button data-out="dag">DAGittyの文をコピー</button><button data-out="json">作業ファイル</button></div><p class="note">作業ファイルを保存しておくと、続きから始めたり、ほかの人に渡したりできます。DAGittyは、図を調べる無料の道具です。文を貼り付けると、答え合わせに使えます。</p><details><summary>文書の中身を見る</summary><pre>${esc(K.markdown(J, today()))}</pre></details></div>
<div class="box"><p class="note">前提は、1つずつ変えて調べています。2つ以上が同時に違う場合は調べていません。変数の抜けと、時期の並べ間違いは見つけられません。隠れた前提を一覧にする考え方の先行例: <a href="https://arxiv.org/abs/2004.04251" target="_blank" rel="noopener">DAGWOOD(Haberら 2022)</a>。矢印を「原則ある」とみなす勧告: <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8128477/" target="_blank" rel="noopener">Tennantら 2021</a>。</p></div>`;
}
function ui() {
  const a = document.activeElement,
    sel =
      a && $("ui").contains(a)
        ? a.id
          ? "#" + a.id
          : Object.entries(a.dataset || {})
              .map(([k, v]) => `[data-${k}="${v}"]`)
              .join("")
        : "";
  steps();
  $("ui").innerHTML =
    [ui1, ui2, ui3, ui4][S.step]() +
    (saveNg
      ? `<p class="note">このブラウザーでは控えを残せません。閉じる前に、作業ファイルを保存してください。</p>`
      : "");
  if (sel) {
    const e = $("ui").querySelector(sel);
    if (e) e.focus({ preventScroll: true });
  }
}
function go(i) {
  // 「問い」に書いた薬と結果の名前を、まだ名前を変えていなければ図にも使う
  if (S.step === 0 && i) {
    for (const [id, d, k] of [
      ["x", "薬", "what"],
      ["y", "結果", "outcome"],
    ])
      if (K.name(J, id) === d && J.q[k]) K.rename(J, id, J.q[k]);
    R = K.review(J);
    keep();
  }
  S.step = i;
  draw();
  ui();
  scrollTo(0, 0);
}

// ---------- 書き出し ----------
function down(name, data, type) {
  const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })),
    a = Object.assign(document.createElement("a"), { href: u, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 5000);
}
// 外へ持ち出す図。色を直に書き、背景は白にする
function outSvg() {
  const f = figure(720, 14),
    note = [
      ["#2a211b", "none", 3, "知りたいこと"],
      ["#a8402c", "2 7", 4, "ないとした矢印のうち、もしあれば答えが崩れるもの"],
      ["#1f6fae", "none", 4, "ないと言えれば役に立つ矢印"],
      ["#8d7d69", "none", 1.5, "そのほかの矢印(未検討を含む)。四角の囲みは調整する変数、点線の枠は測れない変数"],
    ],
    HH = f.L.H + 14 + note.length * 20,
    c = {
      paper: "#fff",
      ink: "#2a211b",
      sub: "#6d5d4d",
      shu: "#a8402c",
      card: "#fff",
      s1: "#1f6fae",
      s2: "#b5502f",
      gr: "#8d7d69",
      grid: "#efeae2",
    },
    box = document.createElement("div");
  box.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 ${HH}" width="720" height="${HH}">${f.svg}${note.map(([c, d, w, t], i) => `<path d="M8 ${f.L.H + 18 + i * 20}h34" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${d}"/><text x="52" y="${f.L.H + 23 + i * 20}" style="font-size:13px" fill="#2a211b">${t}</text>`).join("")}</svg>`;
  const sv = box.firstChild;
  for (const g of [...sv.querySelectorAll(".e")]) {
    const k = kind(g.dataset.e);
    if (k === "gone") {
      g.remove();
      continue;
    }
    g.classList.add(k);
    g.querySelector(".hitp")?.remove();
  }
  const css = (
    D.CSS +
    `.band{fill:var(--grid)}.bt{font-size:13px;fill:var(--sub)}.e .ln{stroke-width:1.5}.e.red .ln{stroke:var(--shu);stroke-width:4;stroke-dasharray:3 8;stroke-linecap:round}.e.red .hd{fill:var(--shu)}.e.blue .ln{stroke:var(--s1);stroke-width:4}.e.blue .hd{fill:var(--s1)}.e.quest .ln{stroke:var(--ink);stroke-width:3}.e.quest .hd{fill:var(--ink)}text{font-family:"Yu Mincho","Hiragino Mincho ProN",serif}`
  ).replace(/var\(--(\w+)\)/g, (_, k) => c[k] || "#000");
  const st = document.createElementNS("http://www.w3.org/2000/svg", "style"),
    bg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  st.textContent = css;
  for (const [k, v] of [
    ["width", 720],
    ["height", HH],
    ["fill", "#fff"],
  ])
    bg.setAttribute(k, v);
  sv.prepend(st, bg);
  return { txt: new XMLSerializer().serializeToString(sv), H: HH };
}
function png() {
  return new Promise((ok, ng) => {
    const { txt, H } = outSvg(),
      i = new Image();
    i.onload = () => {
      const c = document.createElement("canvas");
      c.width = 1440;
      c.height = H * 2;
      c.getContext("2d").drawImage(i, 0, 0, 1440, H * 2);
      c.toBlob((b) => (b ? ok(b) : ng(new Error("図を作れませんでした"))), "image/png");
    };
    i.onerror = () => ng(new Error("図を作れませんでした"));
    i.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(txt);
  });
}
async function out(t) {
  const f = "設計帳_" + today();
  try {
    if (t === "md") down(f + ".md", K.markdown(J, today()), "text/markdown;charset=utf-8");
    else if (t === "csv") down(f + "_矢印.csv", K.csv(J), "text/csv;charset=utf-8");
    else if (t === "json") down(f + ".json", K.save(J), "application/json");
    else if (t === "svg") down(f + "_図.svg", outSvg().txt, "image/svg+xml");
    else if (t === "png") down(f + "_図.png", await png());
    else if (t === "dag") {
      const s = K.dagitty(J, layout(720).pos);
      try {
        await navigator.clipboard.writeText(s);
        say("コピーしました");
      } catch {
        down(f + "_dagitty.txt", s, "text/plain;charset=utf-8");
      }
    } else {
      $("paper").innerHTML =
        outSvg().txt +
        `<pre>${esc(
          K.markdown(J, today())
            .replace(/\\([\\`*_[\]<>|#])/g, "$1")
            .replace(/\*\*/g, "")
            .replace(/^#+ /gm, "■ "),
        )}</pre>`;
      print();
    }
  } catch (e) {
    say(e.message);
  }
}

// ---------- 操作 ----------
// 欄を書いた直後にボタンを押したとき、押し終わる前に画面を作り直すと、押したことが消える。押し終わるまで待つ
let pressing = false;
addEventListener(
  "pointerdown",
  () => {
    pressing = true;
  },
  true,
);
for (const e of ["pointerup", "pointercancel"])
  addEventListener(
    e,
    () =>
      setTimeout(() => {
        pressing = false;
      }),
    true,
  );
const later = () => {
  if (pressing) addEventListener("pointerup", () => setTimeout(upd), { once: true });
  else upd();
};
const lost = (n) => {
  if (n) say(`順番が変わったので、${n}組の判断を「未検討」に戻しました`);
};
document.addEventListener("click", (ev) => {
  const b = ev.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.step) go(+d.step);
  else if (d.st) {
    K.decide(J, S.cur, J.arr[S.cur] === d.st ? null : d.st);
    upd();
  } else if (d.cur) {
    S.cur = d.cur;
    draw();
    ui();
  } else if (d.go) {
    S.cur = d.go;
    go(2);
  } else if (d.ls) {
    S.list = d.ls;
    ui();
  } else if (d.mv) {
    lost(K.move(J, d.mv, +d.d));
    upd();
  } else if (d.del) {
    undo = K.save(J);
    const n = K.name(J, d.del);
    K.remove(J, d.del);
    upd();
    say(`「${n}」を消しました。「1. 問い」の画面で戻せます`);
  } else if (d.out) out(d.out);
  else if (b.id === "nx") {
    S.cur = nextOf();
    draw();
    ui();
  } else if (b.id === "ex") {
    undo = K.save(J);
    J = K.sample();
    S.cur = null;
    upd();
    say("例を開きました");
  } else if (b.id === "new") {
    if (b.dataset.sure) {
      undo = K.save(J);
      J = K.blank();
      S.cur = null;
      upd();
      say("新しく始めました");
    } else {
      b.dataset.sure = 1;
      b.textContent = "もう一度押すと消えます";
    }
  } else if (b.id === "undo") {
    const t = K.save(J);
    J = K.load(undo);
    undo = t;
    S.cur = null;
    upd();
    say("戻しました");
  } else if (b.id === "open") $("file").click();
});
document.addEventListener("submit", (ev) => {
  ev.preventDefault();
  S.at = +$("at").value;
  const e = K.add(J, $("an").value, S.at, $("au").checked ? "u" : "m");
  if (e) return say(e);
  upd();
  $("an").focus({ preventScroll: true });
});
document.addEventListener("input", (ev) => {
  const t = ev.target;
  if (t.dataset.ask) {
    J.q[t.dataset.ask] = K.clean(t.value);
    $("qq").textContent = K.question(J);
    keep();
  } else if (t.id === "wx") {
    const w = (J.why[S.cur] ||= { type: "", text: "" });
    w.text = K.clean(t.value);
    keep();
  }
});
document.addEventListener("change", (ev) => {
  const t = ev.target,
    d = t.dataset;
  if (d.name) {
    const e = K.rename(J, d.name, t.value);
    if (e) say(e);
    later();
  } else if (d.tier) {
    lost(K.put(J, d.tier, +t.value));
    upd();
  } else if (d.u) {
    J.nodes.find((n) => n.id === d.u).role = t.checked ? "u" : "m";
    J.z = null;
    upd();
  } else if (t.id === "wt") {
    (J.why[S.cur] ||= { type: "", text: "" }).type = t.value;
    upd();
  } else if (t.id === "wx") later();
  else if (t.name === "z") {
    J.z = R.options[+t.value];
    upd();
  } else if (t.id === "file" && t.files[0]) {
    const f = t.files[0];
    if (f.size > 1e6) {
      t.value = "";
      return say("ファイルが大きすぎます");
    }
    f.text()
      .then((s) => {
        const n = K.load(s);
        undo = K.save(J);
        J = n;
        S.cur = null;
        upd();
        say("開きました");
      })
      .catch((e) => say(e.message));
    t.value = "";
  }
});
upd();
