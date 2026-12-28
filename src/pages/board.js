"use strict";
const D = DagSim,
  GM = DagGim,
  $ = (i) => document.getElementById(i),
  Q = new URLSearchParams(location.search),
  esc = D.esc;
document.head.appendChild(Object.assign(document.createElement("style"), { textContent: GM.CSS }));
const store = {
  get(k, d) {
    try {
      return JSON.parse(localStorage.getItem("daguu-dag2-" + k)) ?? d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem("daguu-dag2-" + k, JSON.stringify(v));
    } catch {
      /* 保存できない環境では記録しない */
    }
  },
};
const f3 = (v) => (Number.isNaN(v) ? "―" : (v >= 0 ? "+" : "−") + Math.abs(v * 100).toFixed(1)),
  name = (m, i) => m.nodes.find((n) => n.id === i).name,
  names = (m, z) => (z.length ? z.map((i) => name(m, i)).join("、") : "何も合わせない");
const pt1 = (v) => Math.round(v * 1000) / 10;
const S = { mode: "g", N: 2000 }; // 画面全体
const G = { kind: "s", lv: 1, i: 0 }; // 問題
const T = { m: null, Z: [], sel: null, tool: "move", rct: false, undo: [], res: null, from: null }; // 自由に描く
const M = () => (S.mode === "g" ? G.p.m : T.m),
  ZZ = () => (S.mode === "g" ? G.Z : T.Z),
  rct = () => (S.mode === "g" ? G.rct : T.rct),
  RES = () => (S.mode === "g" ? G.res : T.res);

// ---------- 図 ----------
const narrow = () => innerWidth < 640,
  KX = () => (narrow() ? 0.62 : 1),
  VW = () => (narrow() ? 450 : 720),
  VH = 625;
const view = (m) =>
  KX() === 1 ? m : { nodes: m.nodes.map((n) => ({ ...n, x: Math.round(n.x * KX()) })), edges: m.edges };
// 受け皿。合わせる変数が2つまでなら、仕切りで同じ条件どうしに分ける。k = 層の番号×2 + 薬
const splitBy = (Z, isRct) => (Z.length <= 2 && !isRct ? Z : []);
const xl = (x) => {
  const n = S.mode === "g" && G.kind === "p" ? name(M(), D.X(M())) : "薬";
  return x ? `${n}あり` : `${n}なし`;
};
const zt = () => {
  const r = RES();
  return r ? r.Zt : S.mode === "g" && G.imp ? [] : splitBy(ZZ(), rct());
};
function TR() {
  const Zt = zt(),
    n = 2 ** Zt.length,
    W0 = n === 1 ? (narrow() ? 330 : 470) : VW() - 24,
    gw = W0 / n,
    out = [];
  for (let i = 0; i < n; i++) {
    const l = (VW() - W0) / 2 + i * gw,
      w = (gw - (n > 1 ? 14 : 34)) / 2;
    [1, 0].forEach((x, j) =>
      out.push({
        k: i * 2 + x,
        x,
        t: xl(x),
        cx: l + (n > 1 ? 5 : 8) + w / 2 + j * (w + (n > 1 ? 4 : 18)),
        w,
        y: 505,
        h: 74,
        i,
        gx: l,
        gw,
        lab: Zt.map((z, b) => name(M(), z) + ((i >> (Zt.length - 1 - b)) & 1 ? " あり" : " なし")),
      }),
    );
  }
  return out;
}
function draw() {
  const m = M(),
    r = RES(),
    show = S.mode === "t" || G.show,
    v = view(m);
  $("sv").classList.toggle("ppl", !!AN && !AN.probe);
  $("sv").setAttribute("viewBox", `0 0 ${VW()} ${VH}`);
  let o = GM.svg(v, {
    Z: ZZ(),
    show,
    sign: true,
    sel: S.mode === "t" ? T.sel : null,
    rct: rct(),
    bars: r && r.fin ? r.bars : null,
  });
  if (T.from && S.mode === "t") {
    const n = v.nodes.find((k) => k.id === T.from),
      [w, h] = GM.half(n);
    o += `<rect x="${n.x - w - 4}" y="${n.y - h - 4}" width="${2 * w + 8}" height="${2 * h + 8}" rx="20" fill="none" stroke="var(--shu)" stroke-width="3" stroke-dasharray="3 4"/>`;
  }
  for (const t of TR()) {
    const q = r ? r.tray[t.k] : [0, 0],
      p = q[1] ? q[0] / q[1] : 0,
      L = t.cx - t.w / 2;
    o += `<g><rect x="${L}" y="${(t.y + t.h * (1 - p)).toFixed(1)}" width="${t.w}" height="${(t.h * p).toFixed(1)}" fill="var(${t.x ? "--shu" : "--gr"})" opacity=".32"/><path class="tray" d="M${L} ${t.y}v${t.h}h${t.w}v-${t.h}"/><text class="tl" x="${t.cx}" y="${t.y + 22}" ${t.w < 60 ? 'style="font-size:12px"' : ""}>${t.w < 60 ? (t.x ? "あり" : "なし") : t.t}</text><text class="tl b" x="${t.cx}" y="${t.y + 46}">${q[1] ? (p * 100).toFixed(0) + "%" : ""}</text><text class="tl" x="${t.cx}" y="${t.y + 66}" style="font-size:12px">${q[1] ? (t.w > 110 ? `${q[1]}人のうち${q[0]}人` : `${q[1]}人`) : ""}</text>${t.lab.length && t.x ? t.lab.map((b, j) => `<text class="tl" x="${t.gx + t.gw / 2}" y="${t.y - 8 - (t.lab.length - 1 - j) * 15}" style="font-size:${Math.min(12.5, (t.gw - 8) / b.length).toFixed(1)}px">${esc(b)}</text>`).join("") + (t.i ? `<path d="M${t.gx} ${t.y - 34}V${t.y + t.h}" stroke="#5a3d24" stroke-width="5"/>` : "") : ""}</g>`;
  }
  o += `<text class="tl" x="${VW() / 2}" y="600" style="font-size:12.5px;fill:var(--sub)">受け皿: 「${esc(name(m, D.Y(m)))}」に当てはまった人の割合${D.by(m, "s").length ? "(記録に残った人だけ)" : ""}</text>`;
  const fc = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.n : null;
  $("sv").innerHTML = o;
  if (fc) {
    const e = $("sv").querySelector(`[data-n="${fc}"]`);
    if (e) e.focus({ preventScroll: true });
  }
}
function legend() {
  const l = (c, d, w = 3) =>
      `<svg width="34" height="10"><path d="M0 5H34" stroke="var(${c})" stroke-width="${w}" ${d ? 'stroke-dasharray="7 4"' : ""}/></svg>`,
    b = (c, f) =>
      `<svg width="14" height="14"><circle cx="7" cy="7" r="5" fill="${f ? `var(${c})` : "var(--card)"}" stroke="var(${c})" stroke-width="2"/></svg>`;
  const gm = (role, ins, outs, t, Z = []) => {
    const mm = {
        nodes: [
          { id: "n", name: "", role, x: 34, y: 42, base: 0.5 },
          { id: "p", name: "", role: "m", x: -400, y: 0 },
          { id: "q", name: "", role: "m", x: -400, y: 0 },
        ],
        edges: [
          ...["p", "q"].slice(0, ins).map((a) => ({ a, b: "n", w: 1 })),
          ...(outs ? [{ a: "n", b: "q", w: 1 }] : []),
        ],
      },
      d = document.createElement("div");
    d.innerHTML = `<svg>${GM.svg({ ...mm, edges: ins === 2 ? mm.edges.slice(0, 2) : mm.edges }, { Z })}</svg>`;
    const e = d.querySelector('[data-n="n"]');
    e.querySelectorAll(".fuda,text,.pill,title,.cond").forEach((k) => k.remove());
    e.removeAttribute("tabindex");
    e.removeAttribute("role");
    return `<span><svg width="50" height="40" viewBox="1 4 68 54">${e.innerHTML}</svg>${t}</span>`;
  };
  $("lg").innerHTML =
    gm("m", 0, 1, "分かれ板: 矢印の出発点") +
    gm("m", 1, 1, "羽: 受けて次へ送る") +
    gm("m", 2, 0, "升: 矢印がぶつかる所。ふだんは止める") +
    gm("m", 2, 0, "傾いた升: 条件づけられて漏れる", ["n"]) +
    gm("m", 1, 0, "竹の輪: 行き止まり") +
    gm("u", 0, 1, "覆いをした箱: 測っていない変数") +
    gm("s", 1, 0, "関所: 通った人だけ記録に残る") +
    `<span><svg width="34" height="24"><path d="M4 12H30" stroke="#6f5a2f" stroke-width="13"/><path d="M4 12H30" stroke="#d3bf83" stroke-width="9"/><path d="M17 2V22" stroke="#2a1c10" stroke-width="8"/><path d="M17 3V21" stroke="#b5763c" stroke-width="4"/></svg>樋に立てた戸: ここで合わせた。道のつながり(探り玉)を止めるもので、人の玉は止めない</span><span>${l("--s1")}薬の働きが流れる道</span><span>${l("--s2", 1)}偏りが流れる道</span><span>樋の + は増やす、− は減らす</span><span>${b("--shu", 1)}薬を使う人</span><span>${b("--sub", 0)}薬を使わない人</span><span>部品の下の2本の棒: 当てはまる人の割合(上が薬あり、下が薬なし)</span>`;
}

// ---------- 玉を流す ----------
let raf = 0,
  AN = null,
  seedNo = 1;
const FIG = () => document.querySelector(".stage"); // 流したら、この図へ画面を戻す
function result(m, Z, N, isRct) {
  const mm = isRct ? D.cut(m) : m,
    rows = D.simulate(mm, N, seedNo++),
    si = D.by(m, "s").map((s) => m.nodes.findIndex((n) => n.id === s)),
    xi = m.nodes.findIndex((n) => n.role === "x"),
    yi = m.nodes.findIndex((n) => n.role === "y"),
    Zt = splitBy(Z, isRct),
    zi = Zt.map((z) => m.nodes.findIndex((n) => n.id === z)),
    key = (v) => zi.reduce((a, i) => a * 2 + v[i], 0) * 2 + v[xi],
    tray = Array.from({ length: 2 << Zt.length }, () => [0, 0]),
    all = [0, 0],
    c = m.nodes.map(() => [0, 0]);
  for (const r of rows) {
    if (si.some((s) => !r.v[s])) continue;
    const x = r.v[xi];
    all[x]++;
    const q = tray[key(r.v)];
    q[1]++;
    q[0] += r.v[yi];
    r.v.forEach((v, i) => (c[i][x] += v));
  }
  return {
    rows,
    N,
    Z: [...Z],
    rct: isRct,
    Zt,
    key,
    final: tray,
    tray: tray.map(() => [0, 0]),
    bars: Object.fromEntries(
      m.nodes
        .map((n, i) => [n.id, [c[i][1] / (all[1] || 1), c[i][0] / (all[0] || 1)]])
        .filter(([i]) => m.nodes.find((n) => n.id === i).role !== "x" && m.nodes.find((n) => n.id === i).role !== "y"),
    ),
    obs: D.adjust(mm, rows),
    adj: D.adjust(mm, rows, Z),
    tru: D.truth(mm, rows),
    fin: false,
  };
}
function pour(done) {
  stop();
  const m = M(),
    r = result(m, S.mode === "g" && G.imp ? [] : ZZ(), S.N, rct());
  S.pr = null;
  if (S.mode === "g") G.res = r;
  else T.res = r;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || S.fast) {
    finish(r, done);
    if (!S.fast) FigJump.toFig(FIG());
    return;
  }
  const v = view(rct() ? D.cut(m) : m),
    rk = D.ranks(v),
    ix = Object.fromEntries(v.nodes.map((n, i) => [n.id, i])),
    Ts = 0.62,
    show = Math.min(170, r.N),
    geo = v.edges.map((e) => ({ a: ix[e.a], t0: rk[e.a] * Ts, t1: rk[e.b] * Ts, g: D.edgeGeo(v, e, GM.half) })),
    xi = ix[D.X(v)],
    yi = ix[D.Y(v)],
    si = D.by(v, "s").map((s) => ix[s]),
    yn = v.nodes[yi],
    yr = rk[yn.id] * Ts;
  AN = {
    r,
    done,
    show,
    geo,
    xi,
    yi,
    si,
    yn,
    yr,
    gap: 0.027,
    end: show * 0.027 + yr + 0.8,
    t0: null,
    cnt: 0,
    sr: Math.min(...si.map((s) => rk[v.nodes[s].id] * Ts), 1e9),
  };
  draw();
  ui();
  AN.wait = FigJump.toFig(FIG());
  raf = requestAnimationFrame(frame);
}
function frame(ts) {
  const A = AN;
  if (!A) return;
  if (A.t0 == null) A.t0 = ts + A.wait * 1000;
  const t = (ts - A.t0) / 1000,
    c = $("cv"),
    dp = Math.min(2, devicePixelRatio || 1),
    bw = c.clientWidth,
    k = (bw / VW()) * dp;
  if (c.width !== Math.round(bw * dp)) {
    c.width = Math.round(bw * dp);
    c.height = Math.round(c.clientHeight * dp);
  }
  const g = c.getContext("2d");
  g.setTransform(k, 0, 0, k, 0, 0);
  g.clearRect(0, 0, VW(), VH);
  const cs = getComputedStyle(document.documentElement),
    col = [cs.getPropertyValue("--sub"), cs.getPropertyValue("--shu")],
    cd = cs.getPropertyValue("--card");
  const ball = (x, y, on, al = 1) => {
    g.globalAlpha = al;
    g.beginPath();
    g.arc(x, y, 5, 0, 7);
    g.fillStyle = on ? col[1] : cd;
    g.fill();
    g.lineWidth = 1.8;
    g.strokeStyle = col[+on];
    g.stroke();
    g.globalAlpha = 1;
  };
  const ez = (p) => p * p * (3 - 2 * p),
    tray = TR();
  for (let i = 0; i < A.show; i++) {
    const u = t - i * A.gap;
    if (u < 0) break;
    const w = A.r.rows[i].v,
      on = w[A.xi],
      out = A.si.some((s) => !w[s]),
      jx = ((i * 37) % 11) - 5,
      jy = ((i * 53) % 9) - 4;
    for (const e of A.geo)
      if (w[e.a] && u > e.t0 && u < e.t1) {
        if (out && u > A.sr) continue;
        const [x, y] = e.g.at(ez((u - e.t0) / (e.t1 - e.t0)));
        ball(x + jx * 0.7, y + jy * 0.7, on);
      }
    if (!out && u > A.yr && u < A.yr + 0.7) {
      const p = (u - A.yr) / 0.7,
        q = tray.find((z) => z.k === A.r.key(w));
      if (w[A.yi])
        ball(
          A.yn.x + (q.cx + jx * Math.min(9, q.w / 14) - A.yn.x) * ez(p),
          A.yn.y + 26 + (q.y + 54 - A.yn.y) * p * p,
          on,
        );
      else ball(A.yn.x + jx + 46 * p * (jx < 0 ? -1 : 1), A.yn.y + 26 + 34 * p, on, 1 - p);
    }
  }
  const dn = Math.min(A.show, Math.floor((t - A.yr - 0.6) / A.gap));
  if (dn > A.cnt) {
    for (let i = Math.max(0, A.cnt); i < dn; i++) {
      const w = A.r.rows[i].v;
      if (A.si.some((s) => !w[s])) continue;
      const q = A.r.tray[A.r.key(w)];
      q[1]++;
      q[0] += w[A.yi];
    }
    A.cnt = dn;
    draw();
  }
  if (t < A.end) raf = requestAnimationFrame(frame);
  else {
    stop();
    finish(A.r, A.done);
  }
}
function stop() {
  cancelAnimationFrame(raf);
  AN = null;
  const c = $("cv");
  c.getContext("2d").setTransform(1, 0, 0, 1, 0, 0);
  c.getContext("2d").clearRect(0, 0, c.width, c.height);
}
function finish(r, done) {
  r.tray = r.final;
  r.fin = true;
  if (done) done(r);
  draw();
  ui();
}
const skip = () => {
  if (AN && AN.probe) {
    const f = AN.fin;
    stop();
    f();
    return;
  }
  if (AN) {
    const { r, done } = AN;
    stop();
    finish(r, done);
  }
};

// ---------- 探り玉 ----------
// 道のつながりだけを調べる玉(人ではない)。薬から出て、矢印の向きに関係なく樋をたどる。戸と、傾いていない升で止まる
// 決まりはベイズボール(d分離を玉の動きで表す方法)と同じ: 鎖と分かれは条件づけると止まり、合流点は条件づけると通れる
function probe() {
  stop();
  const m0 = rct() ? D.cut(M()) : M(),
    v = view(m0),
    P = D.paths(v, S.mode === "g" && G.imp ? [] : ZZ(), 14),
    tr = P.map((q) => GM.track(v, q));
  S.pr = null;
  if (!tr.length) {
    S.pr = { c: 0, b: 0, s: 0, n: 0 };
    ui();
    return;
  }
  const V = 330,
    T0 = 0.75,
    fin = tr.map((t, i) => i * T0 + t.len / V + 0.5),
    res = {
      c: P.filter((q) => q.open && q.causal).length,
      b: P.filter((q) => q.open && !q.causal).length,
      s: P.filter((q) => !q.open).length,
      n: P.length,
    };
  const end = () => {
    S.pr = res;
    draw();
    ui();
  };
  if (S.fast || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    end();
    if (!S.fast) FigJump.toFig(FIG());
    return;
  }
  AN = { probe: true, tr, V, T0, end: Math.max(...fin) + 0.5, t0: null, fin: end };
  draw();
  ui();
  AN.wait = FigJump.toFig(FIG());
  raf = requestAnimationFrame(frameP);
}
function ctx() {
  const c = $("cv"),
    dp = Math.min(2, devicePixelRatio || 1),
    bw = c.clientWidth,
    k = (bw / VW()) * dp;
  if (c.width !== Math.round(bw * dp)) {
    c.width = Math.round(bw * dp);
    c.height = Math.round(c.clientHeight * dp);
  }
  const g = c.getContext("2d");
  g.setTransform(k, 0, 0, k, 0, 0);
  g.clearRect(0, 0, VW(), VH);
  return g;
}
function frameP(ts) {
  const A = AN;
  if (!A || !A.probe) return;
  if (A.t0 == null) A.t0 = ts + A.wait * 1000;
  const t = (ts - A.t0) / 1000,
    g = ctx();
  A.tr.forEach((q, i) => {
    const col = q.stopped ? "#2a211b" : q.q.causal ? "#1f6fae" : "#b5502f";
    for (let j = 0; j < 4; j++) {
      let s = (t - i * A.T0 - j * 0.09) * A.V,
        al = 1;
      if (s < 0) continue;
      const L = q.len - (q.stopped ? 14 : 0);
      if (s > L) {
        if (q.stopped) {
          const u = (s - L) / A.V;
          s = L - 26 * Math.sin(Math.min(1, u / 0.4) * Math.PI * 0.5);
          al = Math.max(0, 1 - Math.max(0, u - 0.25) / 0.5);
        } else al = Math.max(0, 1 - (s - L) / A.V / 0.5);
      }
      const [x, y] = q.at(s);
      g.globalAlpha = al;
      g.beginPath();
      g.arc(x, y, 7 - j, 0, 7);
      g.fillStyle = col;
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = "#fbf4e2";
      g.stroke();
      g.globalAlpha = 1;
    }
    const u = t - i * A.T0 - q.len / A.V;
    if (q.stopped && u > 0 && u < 0.6) {
      const [x, y] = q.at(q.len - 8);
      g.globalAlpha = 1 - u / 0.6;
      g.lineWidth = 3;
      g.strokeStyle = "#2a211b";
      g.beginPath();
      g.arc(x, y, 10 + u * 40, 0, 7);
      g.stroke();
      g.globalAlpha = 1;
    }
  });
  if (t < A.end) raf = requestAnimationFrame(frameP);
  else {
    stop();
    A.fin();
  }
}
const prText = () => {
  const p = S.pr;
  return !p
    ? ""
    : `<p id="prt" aria-live="polite"><b>探り玉の結果:</b> ${p.n ? `薬の働きの道 ${p.c}本、偏りの道 ${p.b}本を通って、結果に届きました。${p.s ? `${p.s}本は途中で止まりました。` : ""}` : "薬と結果をつなぐ道がありません。"}</p>`;
};

// ---------- 数の図 ----------
function chart(rows) {
  const W = 420,
    x0 = Math.max(104, ...rows.map(([t]) => (/[^\x00-\xff]/.test(t) ? 0 : t.length * 7.2 + 8))),
    x1 = 336,
    v = rows.flatMap(([, q]) => [q.d - (q.ci || 0), q.d + (q.ci || 0)]).filter((a) => !Number.isNaN(a)),
    lim = Math.max(0.1, Math.ceil(Math.max(...v.map(Math.abs), 0) * 10 + 0.05) / 10),
    X = (d) => x0 + ((d + lim) / (2 * lim)) * (x1 - x0),
    H = rows.length * 34 + 26;
  let o = "";
  for (const d of [-lim, 0, lim])
    o += `<path d="M${X(d)} 4V${H - 20}" stroke="var(${d ? "--grid" : "--gr"})" stroke-width="${d ? 1 : 1.5}"/><text class="s" x="${X(d)}" y="${H - 5}" text-anchor="middle">${d ? f3(d) : "0"}</text>`;
  rows.forEach(([t, q, c], i) => {
    const y = 20 + i * 34;
    o += `<text x="0" y="${y + 5}">${t}</text>`;
    if (Number.isNaN(q.d)) {
      o += `<text class="s" x="${X(0) + 8}" y="${y + 5}">比べる相手がいません</text>`;
      return;
    }
    if (q.ci)
      o += `<path d="M${X(q.d - q.ci).toFixed(1)} ${y}H${X(q.d + q.ci).toFixed(1)}" stroke="var(${c})" stroke-width="3" opacity=".55"/>`;
    o += `<circle cx="${X(q.d).toFixed(1)}" cy="${y}" r="6.5" fill="var(${c})" stroke="var(--card)" stroke-width="2"/><text x="${W}" y="${y + 5}" text-anchor="end">${f3(q.d)}</text>`;
  });
  return `<svg id="ch" viewBox="0 0 ${W} ${H}" style="width:100%;max-width:480px;display:block" role="img" aria-label="${rows.map(([t, q]) => t + " " + f3(q.d)).join("、")}">${o}</svg>`;
}
function resBox(m, r) {
  const two = !r.Z.length || r.rct,
    rows = [
      [r.rct ? "くじの差" : "観察の差", r.obs, "--s2"],
      ...(two ? [] : [["合わせた差", r.adj, "--ink"]]),
      ["本当の差", r.tru, "--s1"],
    ],
    st = r.adj.strata;
  let o =
    chart(rows) +
    `<p class="note">差 = 当てはまった人の割合(${esc(xl(1))} − ${esc(xl(0))})、単位はポイント。横線は95%信頼区間の目安。「本当の差」は、同じ人を「あり」と「なし」の両方で流した差です(模型だから分かる数)。</p>`;
  if (!two)
    o += `<details><summary>層ごとの数(${esc(names(m, r.Z))}で分けた ${st.length}層)</summary><div class="ov"><table><tr><th>層</th><th>${esc(xl(1))}</th><th>${esc(xl(0))}</th><th>差</th></tr>${st
      .slice(0, 32)
      .map(
        (q) =>
          `<tr><td>${r.Z.map((z, i) => esc(name(m, z)) + (q.k[i] === "1" ? " あり" : " なし")).join("・")}</td><td>${q.n[1] ? ((q.y[1] / q.n[1]) * 100).toFixed(0) + "%" : "―"} (${q.n[1]}人)</td><td>${q.n[0] ? ((q.y[0] / q.n[0]) * 100).toFixed(0) + "%" : "―"} (${q.n[0]}人)</td><td>${q.skip ? "―" : f3(q.d)}</td></tr>`,
      )
      .join(
        "",
      )}</table></div>${r.adj.lost ? `<p class="note">片方しかいない層の人(${(r.adj.lost * 100).toFixed(1)}%)は、比べる相手がいないので外しました。</p>` : ""}</details>`;
  return o;
}
function pathList(m, Z, isRct) {
  const mm = isRct ? D.cut(m) : m,
    P = D.paths(mm, Z, 61),
    sel = new Set(D.by(m, "s"));
  if (!P.length) return `<p class="note">薬と結果をつなぐ道がありません。</p>`;
  const why = (q) => {
    const s = q.stop && name(m, q.stop),
      v = q.via && name(m, q.via);
    if (q.causal)
      return q.open
        ? "開いている。薬の働きが流れる"
        : `閉じた。途中の「${s}」で${sel.has(q.stop) ? "人が選ばれている" : "合わせた"}ので、働きが見えなくなる`;
    if (q.open)
      return v
        ? `開いた。「${v}」で矢印がぶつかる道が、${Z.includes(q.via) ? "合わせた" : "その先か本人が条件づけられた"}ために開き、偏りが流れる`
        : "開いている。偏りが流れる";
    return Z.includes(q.stop) || sel.has(q.stop)
      ? `閉じた。「${s}」で合わせたため`
      : `閉じている。「${s}」で矢印がぶつかるため`;
  };
  return `<ul class="pt">${P.slice(0, 60)
    .map(
      (q) =>
        `<li class="${q.open ? (q.causal ? "c" : "b") : ""}">${esc(D.text(m, q))}<small>${q.causal ? "働きの道" : "裏の道など"}: ${esc(why(q))}</small></li>`,
    )
    .join("")}</ul>${P.length > 60 ? `<p class="note">道が多いので、最初の60本だけを示しています。</p>` : ""}`;
}
const nSel = () =>
  `<label>流す人数 <select id="nn">${[
    [50, "50人"],
    [500, "500人"],
    [2000, "2,000人"],
    [20000, "20,000人"],
  ]
    .map(([v, t]) => `<option value="${v}" ${S.N === v ? "selected" : ""}>${t}</option>`)
    .join("")}</select></label>`;

// 道は開いているのに、数がほとんどずれないときの注意(矢印の強さの組み合わせで、偏りが小さいか打ち消し合っている)
function near(m, Z) {
  if (D.check(m, Z).ok || m.nodes.length > 13) return "";
  const b = D.adjust(m, D.enumerate(m), Z).d - D.truth(m).d;
  return Math.abs(b) < 0.04
    ? `<p class="note">この図の矢印の強さでは、数のずれは${Math.abs(b * 100).toFixed(1)}ポイントと小さく出ます。偏りが弱いか、いくつかの偏りが打ち消し合っているためで、道は開いたままです。実際のデータでは、数だけを見てもこれに気づけません。</p>`
    : "";
}
// 論文の値と、この図で無限に流した値を並べる
function litBox(p) {
  const v = p.lit.map(([t, Z, a]) => {
      const sel = typeof Z === "string",
        m = sel ? D.paper(G.i, Z).m : D.paper(G.i).m,
        E = D.enumerate(m),
        z = sel ? [] : Z;
      return [t, a, p.or ? D.odds(m, E, z) : D.adjust(m, E, z).d * 100];
    }),
    f = (x) => (p.or ? x.toFixed(2) : (x < 0 ? "−" : "+") + Math.abs(x).toFixed(1));
  return `<div class="step" id="lit"><h3 style="margin-top:0">論文の値と比べる(${p.u})</h3><div class="ov"><table><tr><th></th><th>論文</th><th>この図</th></tr>${v.map(([t, a, b]) => `<tr><td>${esc(t)}</td><td>${f(a)}</td><td>${f(b)}</td></tr>`).join("")}</table></div><p class="note">${p.or ? "オッズ比は、起こりやすさの比です。1なら差がなく、1より小さいほど予防の働きが強いことを表します。" : ""}矢印の強さは論文の表から決めたので、値が近いことは予測が当たったという意味ではありません。${p.nt ? esc(p.nt) : ""}</p><h3>出典</h3>${Refs.list(p.src)}</div>`;
}
// ---------- 問題 ----------
const SC = store.get("score", {}),
  LV = { 1: "やさしい", 2: "ふつう", 3: "難しい" };
function open(kind, i, lv = G.lv) {
  stop();
  Object.assign(G, {
    kind,
    i,
    lv,
    p: kind === "s" ? D.stage(i) : kind === "p" ? D.paper(i) : D.gen(i, lv),
    sub: false,
    Z: [],
    pred: null,
    imp: false,
    tries: 0,
    hint: false,
    show: false,
    res: null,
    solved: false,
    last: null,
    rct: false,
    pts: 0,
    prob: false,
  });
  S.pr = null;
  if (kind === "p") S.N = 20000;
  else if (S.N === 20000 && S.was === "p") S.N = 2000;
  S.was = kind;
  G.key = kind === "r" ? "r" + lv + "-" + i : kind + i;
  G.dir = D.direction(G.p.m).dir;
  G.sets = D.minimalSets(G.p.m);
  draw();
  ui();
}
function judge() {
  const m = G.p.m,
    c = D.check(m, G.Z),
    first = !G.tries;
  G.tries++;
  const ok = G.imp ? G.p.imp : c.ok;
  if (first) G.predOk = G.pred === G.dir;
  let why = "";
  if (ok) {
    const min = G.sets.length ? G.sets[0].length : 0,
      extra = G.imp ? 0 : G.Z.length - min,
      base = [70, 40, 20][G.tries - 1] ?? 10;
    G.solved = true;
    G.pts = Math.max(0, (G.predOk ? 30 : 0) + base - extra * 10 - (G.hint ? 20 : 0) - (G.prob ? 10 : 0));
    G.brk = `予想 ${G.predOk ? 30 : 0} + 合わせ方 ${base}${extra ? ` − 余分な変数 ${extra * 10}` : ""}${G.hint ? " − ヒント 20" : ""}${G.prob ? " − 探り玉 10" : ""}`;
    why = G.imp
      ? "そのとおりです。測った変数だけでは、裏の道を閉じきれません。"
      : extra
        ? `正しく合わせられました。ただ、もっと少ない変数で足ります(${esc(
            G.sets
              .filter((s) => s.length === min)
              .map((s) => names(m, s))
              .join("、または "),
          )})。`
        : "正しく合わせられました。変数の数も最小です。";
    if (!(SC[G.key] >= G.pts)) {
      SC[G.key] = G.pts;
      store.set("score", SC);
    }
  } else if (G.imp) why = "測った変数の中に、偏りを消せる組があります。";
  else {
    const bad = c.bad.map((b) => name(m, b));
    why = [
      bad.length
        ? `「${bad.join("」「")}」は、薬の働きの途中か、その先にある変数です。合わせると働きが消えたり、偏りが入ったりします。`
        : "",
      c.badS.length ? "記録に残る条件が、薬の働きの途中にあります。" : "",
      c.open ? "偏りの流れる道が、まだ開いています(図の点線)。" : "",
    ]
      .filter(Boolean)
      .join("");
  }
  G.last = { ok, why };
  G.show = true;
}
function uiGame() {
  const p = G.p,
    m = p.m,
    busy = !!AN,
    sum = Array.from({ length: D.stages }, (_, i) => SC["s" + i] || 0).reduce((a, b) => a + b, 0),
    meas = D.by(m, "m");
  let o = `<div class="box"><h2>問題を選ぶ</h2><div class="st">${Array.from({ length: D.stages }, (_, i) => `<button data-s="${i}" class="${G.kind === "s" && G.i === i ? "on" : ""}" aria-label="第${i + 1}問">${i + 1}<small>${SC["s" + i] != null ? SC["s" + i] + "点" : "―"}</small></button>`).join("")}</div><p class="note">12問の合計 ${sum} / ${D.stages * 100}点</p><div class="row"><span class="note">新しい問題を作る</span>${[1, 2, 3].map((l) => `<button data-r="${l}" class="${G.kind === "r" && G.lv === l ? "on" : ""}">${LV[l]}</button>`).join("")}</div><div class="row"><span class="note">論文の例</span>${Array.from({ length: D.papers }, (_, i) => `<button data-l="${i}" class="${G.kind === "p" && G.i === i ? "on" : ""}">${esc(D.paper(i).t)}${SC["p" + i] != null ? ` ${SC["p" + i]}点` : ""}</button>`).join("")}</div></div>`;
  o += `<div class="box"><h2>${G.kind === "s" ? `第${G.i + 1}問 ` : ""}${esc(p.t)}${G.kind === "r" ? `(${LV[G.lv]})` : ""}</h2>${p.s ? `<p style="margin:2px 0 8px">${esc(p.s)}</p>` : ""}<p style="margin:2px 0">「${esc(name(m, D.X(m)))}」が「${esc(name(m, D.Y(m)))}」に及ぼす本当の働きを知りたい。</p>`;
  o += Refs.origin(p);
  o += `<div class="step"><b>1 予想する</b><p class="note">何も合わせずに比べた差(観察の差)は、本当の差と比べてどうなりますか。${G.tries ? "" : "矢印の + と − をたどって考えてください。"}</p><div class="row">${[
    [1, "大きく出る"],
    [0, "ほぼ同じ"],
    [-1, "小さく出る"],
  ]
    .map(
      ([v, t]) =>
        `<button data-p="${v}" class="${G.pred === v ? "on" : ""}" ${G.tries || busy ? "disabled" : ""}>${t}</button>`,
    )
    .join(
      "",
    )}</div>${G.tries && !busy ? `<p class="note">${G.predOk ? "予想は当たりです(+30点)。" : `予想は外れです。答えは「${{ 1: "大きく出る", 0: "ほぼ同じ", "-1": "小さく出る" }[G.dir]}」。`}</p>` : `<p class="note">大きい・小さいは、プラスの向きで考えます(−10 は −20 より大きい)。</p>`}</div>`;
  o += `<div class="step"><b>2 戸を立てる変数を選ぶ</b><p class="note">図の部品を押すと、その変数で合わせます。出る樋に戸が立ち、受け皿が仕切られて、同じ条件の人どうしを比べます。必要な変数だけを選んでください。何も選ばないことも答えになります。</p><div class="row">${meas.map((i) => `<button data-z="${i}" class="${G.Z.includes(i) ? "on" : ""}" aria-pressed="${G.Z.includes(i)}" ${G.solved || G.imp || busy ? "disabled" : ""}>${esc(name(m, i))}</button>`).join("") || `<span class="note">測った変数がありません</span>`}</div><div class="row"><button id="imp" class="${G.imp ? "on" : ""}" ${G.solved || busy ? "disabled" : ""}>どう合わせても消せない</button></div></div>`;
  o += `<div class="step row">${G.solved ? "" : `<button class="main" id="go" ${G.pred == null || busy ? "disabled" : ""}>玉を流して確かめる</button>`}${busy ? `<button id="skip">早送り</button>` : ""}${G.solved || busy ? "" : `<button id="prb">探り玉を転がす${G.prob || G.tries ? "" : "(−10点)"}</button><button id="hint" ${G.hint ? "disabled" : ""}>ヒント(−20点)</button>`}${nSel()}</div>${G.pred == null && !G.tries ? `<p class="note">先に、予想を選んでください。</p>` : ""}${G.hint && !G.solved ? `<p><b>ヒント:</b> ${esc(p.h)}</p>` : ""}${prText()}`;
  if (G.last && G.res && G.res.fin) {
    o += `<div class="step" aria-live="polite"><p id="ans" class="vd ${G.last.ok ? "ok" : "no"}">${G.last.ok ? `正解 ${G.pts}点` : "まだ偏りがあります"}</p><p style="margin:2px 0">${esc(G.last.why)}</p>${G.last.ok ? `<p class="note">${G.brk}</p><p>${esc(p.d)}</p>` : `${G.imp ? "" : near(m, G.Z)}<p class="note">選び直して、もう一度流せます。</p>`}${resBox(m, G.res)}`;
    if (G.solved && p.lit) o += litBox(p);
    if (G.solved)
      o += `<div class="row">${G.i + 1 >= { s: D.stages, p: D.papers }[G.kind] ? "" : `<button class="main" id="next">${G.kind === "p" ? "次の論文の例" : "次の問題"}</button>`}${p.key === "obesity" ? `<button id="sub" class="${G.sub ? "on" : ""}" ${busy ? "disabled" : ""}>病気の人だけを記録に残す</button>` : ""}<button id="rct" class="${G.rct ? "on" : ""}" ${busy ? "disabled" : ""}>くじで配って流す</button><button id="prb" ${busy ? "disabled" : ""}>探り玉を転がす</button><button id="again">もう一度解く</button><button id="edit">この図を描き変える</button></div>${G.rct ? `<p class="note">くじで配る(無作為化)と、薬に入る矢印が消えます。${D.by(m, "s").length ? "ただし、記録に残る条件で生じる偏りは、くじでも消えません。" : "合わせなくても、差が本当の差に近づきます。"}</p>` : ""}`;
    o += `</div>`;
  }
  o += `</div>`;
  if (G.show && !busy && G.res && G.res.fin)
    o += `<div class="box"><h2>薬と結果をつなぐ道</h2>${pathList(m, G.imp ? [] : G.Z, G.rct)}</div>`;
  $("side").innerHTML = o;
  const on = (i, f) => {
      const e = $(i);
      if (e) e.onclick = f;
    },
    all = (a, f) =>
      $("side")
        .querySelectorAll(`[data-${a}]`)
        .forEach((e) => (e.onclick = () => f(e.dataset[a])));
  all("s", (v) => open("s", +v));
  all("l", (v) => open("p", +v));
  all("r", (v) => open("r", 1 + Math.floor(Math.random() * 90000), +v));
  all("p", (v) => {
    G.pred = +v;
    ui();
  });
  all("z", tapG);
  on("imp", () => {
    G.imp = !G.imp;
    if (G.imp) G.Z = [];
    G.show = false;
    G.last = null;
    G.res = null;
    S.pr = null;
    draw();
    ui();
  });
  on("hint", () => {
    G.hint = true;
    ui();
  });
  on("prb", () => {
    if (!G.tries && !G.solved) G.prob = true;
    probe();
  });
  on("go", () => {
    G.last = null;
    G.show = false;
    pour(judge);
  });
  on("skip", skip);
  on("next", () => (G.kind !== "r" ? open(G.kind, G.i + 1) : open("r", 1 + Math.floor(Math.random() * 90000))));
  on("again", () => open(G.kind, G.i));
  on("sub", () => {
    G.sub = !G.sub;
    G.rct = false;
    G.Z = [];
    G.p = { ...G.p, m: D.paper(G.i, G.sub ? "k" : null).m };
    pour(null);
  });
  on("rct", () => {
    G.rct = !G.rct;
    pour(null);
  });
  on("edit", () => {
    snap();
    T.m = JSON.parse(JSON.stringify(m));
    T.Z = [...G.Z];
    T.sel = null;
    T.res = null;
    T.rct = false;
    setMode("t");
  });
  bindN();
}
function tapG(i) {
  if (G.solved || AN || G.imp) return;
  if (!D.by(G.p.m, "m").includes(i)) return;
  G.Z = G.Z.includes(i) ? G.Z.filter((z) => z !== i) : [...G.Z, i];
  G.show = false;
  G.last = null;
  G.res = null;
  S.pr = null;
  draw();
  ui();
}
const bindN = () => {
  const e = $("nn");
  if (e)
    e.onchange = () => {
      S.N = +e.value;
    };
};

// ---------- 自由に描く ----------
const snap = () => {
  if (T.m) {
    T.undo.push(JSON.stringify({ m: T.m, Z: T.Z }));
    if (T.undo.length > 60) T.undo.shift();
  }
};
function changed(keep) {
  stop();
  T.res = null;
  S.pr = null;
  const ms = D.by(T.m, "m");
  T.Z = T.Z.filter((z) => ms.includes(z));
  store.set("draw", { m: T.m, Z: T.Z });
  draw();
  if (!keep) ui();
}
const nd = (i) => T.m.nodes.find((n) => n.id === i),
  ed = (k) => T.m.edges.find((e) => e.a + ">" + e.b === k),
  auto = (i) => {
    if (!nd(i).man) D.autoBase(T.m, i);
  };
function addNode(x, y) {
  if (T.m.nodes.length >= 30) {
    T.msg = "変数は30個までです。";
    ui();
    return;
  }
  snap();
  let k = 1;
  while (T.m.nodes.some((n) => n.id === "a" + k || n.name === "変数" + k)) k++;
  T.m.nodes.push({
    id: "a" + k,
    name: "変数" + k,
    role: "m",
    x: Math.round(Math.min(680, Math.max(45, x))),
    y: Math.round(Math.min(460, Math.max(28, y))),
    base: 0.5,
  });
  T.sel = "a" + k;
  changed();
}
function addEdge(a, b) {
  T.from = null;
  T.msg = "";
  const old = ed(a + ">" + b);
  if (old) {
    T.sel = a + ">" + b;
    draw();
    ui();
    return;
  }
  if (a === b || D.cyc(T.m, a, b)) {
    T.msg = a === b ? "" : `「${nd(a).name} → ${nd(b).name}」を引くと、矢印が輪になります。DAGでは輪を作れません。`;
    draw();
    ui();
    return;
  }
  snap();
  T.m.edges.push({ a, b, w: 0.3 });
  auto(b);
  T.sel = a + ">" + b;
  changed();
}
function del() {
  if (!T.sel) return;
  const e = ed(T.sel),
    n = nd(T.sel);
  if (n && (n.role === "x" || n.role === "y")) {
    T.msg = "薬と結果は消せません。先に、ほかの変数を薬か結果に決めてください。";
    ui();
    return;
  }
  snap();
  if (e) {
    T.m.edges = T.m.edges.filter((k) => k !== e);
    auto(e.b);
  } else if (n) {
    const ch = T.m.edges.filter((k) => k.a === n.id).map((k) => k.b);
    T.m.nodes = T.m.nodes.filter((k) => k !== n);
    T.m.edges = T.m.edges.filter((k) => k.a !== n.id && k.b !== n.id);
    ch.forEach(auto);
  }
  T.sel = null;
  changed();
}
const ROLE = { x: "薬(曝露)", y: "結果", m: "測った変数", u: "測っていない変数", s: "記録に残る条件" };
function uiTool() {
  const m = T.m,
    Z = T.Z,
    c = D.check(m, Z),
    sets = D.minimalSets(m),
    n = nd(T.sel),
    e = ed(T.sel),
    busy = !!AN,
    cl = D.clamped(m),
    forb = [...D.forbidden(m)].filter((i) => nd(i).role === "m"),
    hasP = D.desc(m, D.X(m)).has(D.Y(m)),
    badS = c.badS.length;
  $("tbar").innerHTML =
    [
      ["move", "選ぶ・動かす"],
      ["edge", "矢印を引く"],
      ["node", "変数を足す"],
    ]
      .map(([k, t]) => `<button data-t="${k}" class="${T.tool === k ? "on" : ""}">${t}</button>`)
      .join("") +
    `<button id="undo" ${T.undo.length ? "" : "disabled"}>元に戻す</button><button id="del" ${T.sel ? "" : "disabled"}>消す</button><span class="note">${{ move: "変数を引っぱると動きます。押すと右の欄で直せます。", edge: T.from ? `「${esc(nd(T.from).name)}」から引く先を押してください。` : "矢印の元、先の順に押してください。", node: "図の空いた所を押してください。" }[T.tool]}</span>`;
  let o = T.msg ? `<div class="box" role="alert"><b>${esc(T.msg)}</b></div>` : "";
  o += `<div class="box"><h2>図を選ぶ</h2><select id="ex"><option value="">例を開く</option><option value="new">薬と結果だけの図</option><optgroup label="問題の図">${Array.from({ length: D.stages }, (_, i) => `<option value="s${i}">${i + 1} ${esc(D.stage(i).t)}</option>`).join("")}</optgroup><optgroup label="論文の例">${Array.from({ length: D.papers }, (_, i) => `<option value="p${i}">${esc(D.paper(i).t)}</option>`).join("")}</optgroup></select></div>`;
  o += `<div class="box"><h2>選んだもの</h2>`;
  if (n)
    o += `<div class="row"><label>名前 <input id="nm" value="${esc(n.name)}" maxlength="16" size="14"></label><label>役割 <select id="rl">${Object.entries(
      ROLE,
    )
      .map(
        ([k, t]) =>
          `<option value="${k}" ${n.role === k ? "selected" : ""} ${(n.role === "x" || n.role === "y") && k !== n.role && k !== "x" && k !== "y" ? "disabled" : ""}>${t}</option>`,
      )
      .join(
        "",
      )}</select></label></div>${n ? `<p class="note">部品: ${GM.KIND[GM.kind(m, n)].join("。")}</p>` : ""}${n.role === "m" ? `<div class="row"><button id="tz" class="${Z.includes(n.id) ? "on" : ""}">この変数で合わせる</button></div>` : ""}<div class="row"><label>基本の割合 <input type="range" id="bs" min="0.1" max="99.9" step="0.1" value="${pt1(n.base)}"></label><label><input type="number" id="bn" min="0.1" max="99.9" step="0.1" value="${pt1(n.base)}" aria-label="基本の割合(数字で入れる)"> %</label></div><p class="note">基本の割合は、入ってくる矢印の元がすべて「なし」のときの割合です。0.1%刻みで入れられます。</p><div class="row"><label>矢印の先 <select id="to">${m.nodes
      .filter((k) => k.id !== n.id && !ed(n.id + ">" + k.id))
      .map((k) => `<option value="${k.id}">${esc(k.name)}</option>`)
      .join("")}</select></label><button id="ae">矢印を足す</button></div>`;
  else if (e)
    o += `<p style="margin:2px 0">${esc(nd(e.a).name)} → ${esc(nd(e.b).name)}</p><div class="row"><label>強さ <input type="range" id="wt" min="-90" max="90" step="1" value="${pt1(e.w)}"></label><label><input type="number" id="wn" min="-90" max="90" step="0.1" value="${pt1(e.w)}" aria-label="矢印の強さ(数字で入れる)"> ポイント</label></div><p class="note">つまみは1ポイント刻み、数字の欄は0.1ポイント刻みです。</p><div class="row"><button id="rev">向きを逆にする</button></div>`;
  else o += `<p class="note">図の変数か矢印を押すと、名前・役割・強さを直せます。</p>`;
  if (cl.length)
    o += `<p class="note">「${cl.map((i) => esc(nd(i).name)).join("」「")}」は割合が0%か100%の近くで頭打ちになり、数が図の判定と少しずれることがあります。</p>`;
  o += `</div><div class="box"><h2>合わせ方の判定</h2><p class="vd ${c.ok ? "ok" : "no"}">今の合わせ方(${esc(names(m, Z))}): ${c.ok ? "偏りなし" : "偏りあり"}</p>${hasP ? "" : `<p class="note">薬から結果への道がないので、本当の差は0です。</p>`}`;
  if (c.bad.length)
    o += `<p>「${c.bad.map((i) => esc(nd(i).name)).join("」「")}」は、薬の働きの途中か、その先にあるので合わせられません。</p>`;
  if (badS) o += `<p>記録に残る条件が薬の働きの途中にあるので、合わせても戻りません。</p>`;
  o += `<h3>最小の組</h3>${sets.length ? `<div class="row">${sets.map((s, i) => `<button data-m="${i}">${esc(names(m, s))}</button>`).join("")}</div>` : `<p>測った変数をどう選んでも、偏りは消えません。</p>`}${forb.length ? `<h3>合わせてはいけない変数</h3><p style="margin:0">${forb.map((i) => esc(nd(i).name)).join("、")}</p>` : ""}`;
  if (m.nodes.length <= 13) {
    const mm = T.rct ? D.cut(m) : m,
      r = D.enumerate(mm);
    o += `<h3>無限に流したときの差</h3>${chart([[T.rct ? "くじの差" : "観察の差", { d: D.adjust(mm, r).d }, "--s2"], ...(Z.length ? [["合わせた差", { d: D.adjust(mm, r, Z).d }, "--ink"]] : []), ["本当の差", D.truth(mm), "--s1"]])}${T.rct ? "" : near(m, Z)}`;
  }
  o += `</div><div class="box"><h2>玉を流す</h2><div class="row"><button class="main" id="go" ${busy ? "disabled" : ""}>人の玉を流す</button><button id="prb" ${busy ? "disabled" : ""}>探り玉を転がす</button>${busy ? `<button id="skip">早送り</button>` : ""}<button id="rct" class="${T.rct ? "on" : ""}" ${busy ? "disabled" : ""} aria-pressed="${T.rct}">くじで配る</button>${nSel()}</div>${T.res && T.res.fin ? `<div id="res">${resBox(m, T.res)}</div>` : `<p class="note">「くじで配る」にすると、薬に入る樋が外れ、薬の三角が天秤に載ります。</p>`}${prText()}</div>`;
  o += `<div class="box"><h2>薬と結果をつなぐ道</h2>${pathList(m, Z, T.rct)}</div><div class="box"><details id="dt" ${T.io ? "open" : ""}><summary>DAGitty の書き方で読み書きする</summary><p class="note">DAGitty(DAGを描いて合わせる変数を調べる無料の道具)の文を貼り付けて読めます。矢印の強さは DAGitty の文には入らないので、読み込むと +30ポイント(矢印が多い変数では小さめ)になります。外部には送りません。</p><textarea id="tx" spellcheck="false" aria-label="DAGittyの文">${esc(D.toDagitty(m, Z))}</textarea><div class="row"><button id="rd">この文を読み込む</button><button id="cp">文をコピー</button><span class="note" id="cm"></span></div></details></div>`;
  $("side").innerHTML = o;
  const on = (i, f, ev = "onclick") => {
    const k = $(i);
    if (k) k[ev] = f;
  };
  $("tbar")
    .querySelectorAll("[data-t]")
    .forEach(
      (b) =>
        (b.onclick = () => {
          T.tool = b.dataset.t;
          T.from = null;
          draw();
          ui();
        }),
    );
  on("undo", () => {
    const u = JSON.parse(T.undo.pop());
    T.m = u.m;
    T.Z = u.Z;
    T.sel = null;
    T.from = null;
    T.msg = "";
    changed();
  });
  on("del", del);
  on(
    "ex",
    (v) => {
      v = v.target.value;
      if (!v) return;
      snap();
      load(
        v === "new"
          ? D.make(
              [
                ["x", "薬", "x", 200, 150],
                ["y", "結果", "y", 500, 360],
              ],
              ["x>y:0.3"],
            )
          : v[0] === "s"
            ? D.stage(+v.slice(1)).m
            : D.paper(+v.slice(1)).m,
      );
    },
    "onchange",
  );
  on(
    "nm",
    (v) => {
      const t = v.target.value.trim();
      if (!t || m.nodes.some((k) => k !== n && k.name === t)) {
        T.msg = t ? "同じ名前の変数があります。" : "名前を入れてください。";
        ui();
        return;
      }
      T.msg = "";
      snap();
      n.name = t;
      changed();
    },
    "onchange",
  );
  on(
    "rl",
    (v) => {
      snap();
      const r = v.target.value;
      if (r === "x" || r === "y") {
        const q = m.nodes.find((k) => k.role === r);
        if (q !== n) q.role = n.role === "x" || n.role === "y" ? n.role : "m";
      }
      n.role = r;
      changed();
    },
    "onchange",
  );
  const num = (v, lo, hi) => {
      const x = parseFloat(v.target.value);
      return Number.isFinite(x) ? Math.round(Math.min(hi, Math.max(lo, x)) * 10) / 1000 : null;
    },
    setB = (v) => {
      const x = num(v, 0.1, 99.9);
      if (x == null) {
        ui();
        return;
      }
      snap();
      n.base = x;
      n.man = true;
      changed();
    },
    setW = (v) => {
      const x = num(v, -90, 90);
      if (x == null) {
        ui();
        return;
      }
      snap();
      e.w = x;
      auto(e.b);
      changed();
    };
  on(
    "bs",
    (v) => {
      $("bn").value = v.target.value;
    },
    "oninput",
  );
  on("bs", setB, "onchange");
  on("bn", setB, "onchange");
  on("tz", () => tz(n.id));
  on("ae", () => {
    if ($("to").value) addEdge(n.id, $("to").value);
  });
  on(
    "wt",
    (v) => {
      $("wn").value = v.target.value;
    },
    "oninput",
  );
  on("wt", setW, "onchange");
  on("wn", setW, "onchange");
  on("rev", () => {
    const k = m.edges.filter((q) => q !== e);
    if (D.cyc({ nodes: m.nodes, edges: k }, e.b, e.a)) {
      T.msg = "向きを逆にすると、矢印が輪になります。";
      ui();
      return;
    }
    snap();
    const { a, b } = e;
    e.a = b;
    e.b = a;
    auto(a);
    auto(b);
    T.sel = b + ">" + a;
    changed();
  });
  $("side")
    .querySelectorAll("[data-m]")
    .forEach(
      (b) =>
        (b.onclick = () => {
          snap();
          T.Z = [...sets[+b.dataset.m]];
          changed();
        }),
    );
  on("go", () => pour(null));
  on("prb", probe);
  on("skip", skip);
  on("rct", () => {
    T.rct = !T.rct;
    T.res = null;
    S.pr = null;
    draw();
    ui();
  });
  on(
    "dt",
    (v) => {
      T.io = v.target.open;
    },
    "ontoggle",
  );
  on("rd", () => {
    try {
      const r = D.fromDagitty($("tx").value);
      snap();
      T.Z = r.Z;
      load(r.m, r.Z);
    } catch (x) {
      $("cm").textContent = "読めませんでした: " + x.message;
    }
  });
  on("cp", async () => {
    try {
      await navigator.clipboard.writeText($("tx").value);
    } catch {
      $("tx").select();
      document.execCommand("copy");
    }
    $("cm").textContent = "コピーしました";
  });
  bindN();
}
function load(m, Z = []) {
  T.m = m;
  T.Z = Z;
  T.sel = null;
  T.from = null;
  T.msg = "";
  T.rct = false;
  changed();
}
const tz = (i) => {
  snap();
  T.Z = T.Z.includes(i) ? T.Z.filter((z) => z !== i) : [...T.Z, i];
  changed();
};

// ---------- 図を押す・引っぱる ----------
const at = (ev) => {
  const r = $("sv").getBoundingClientRect();
  return [(((ev.clientX - r.left) / r.width) * VW()) / KX(), ((ev.clientY - r.top) / r.height) * VH];
};
let drag = null;
$("sv").addEventListener("pointerdown", (ev) => {
  const n = ev.target.closest("[data-n]"),
    e = ev.target.closest("[data-e]");
  if (S.mode === "g" || AN) return;
  const [x, y] = at(ev);
  if (T.tool === "node" && !n) {
    if (y < 480) addNode(x, y);
    T.tool = "move";
    ui();
    return;
  }
  if (T.tool === "edge" && n) {
    if (T.from) addEdge(T.from, n.dataset.n);
    else {
      T.from = n.dataset.n;
      draw();
      ui();
    }
    return;
  }
  if (n) {
    const k = nd(n.dataset.n);
    T.sel = k.id;
    T.msg = "";
    drag = { k, dx: k.x - x, dy: k.y - y, x, y, mv: false };
    $("sv").setPointerCapture(ev.pointerId);
    draw();
    ui();
  } else {
    T.sel = e ? e.dataset.e : null;
    T.from = null;
    draw();
    ui();
  }
});
$("sv").addEventListener("pointermove", (ev) => {
  if (!drag) return;
  const [x, y] = at(ev);
  if (!drag.mv && Math.hypot(x - drag.x, y - drag.y) < 4) return;
  if (!drag.mv) {
    snap();
    drag.mv = true;
    T.res = null;
  }
  drag.k.x = Math.round(Math.min(680, Math.max(45, x + drag.dx)));
  drag.k.y = Math.round(Math.min(460, Math.max(28, y + drag.dy)));
  draw();
});
for (const t of ["pointerup", "pointercancel"])
  $("sv").addEventListener(t, () => {
    if (drag && drag.mv) changed();
    drag = null;
  });
$("sv").addEventListener("click", (ev) => {
  const n = ev.target.closest("[data-n]");
  if (n && S.mode === "g") tapG(n.dataset.n);
});
$("sv").addEventListener("keydown", (ev) => {
  const n = ev.target.closest && ev.target.closest("[data-n]");
  if (!n) return;
  if (ev.key === "Enter" || ev.key === " ") {
    ev.preventDefault();
    if (S.mode === "g") tapG(n.dataset.n);
    else if (T.tool === "edge") {
      if (T.from) addEdge(T.from, n.dataset.n);
      else {
        T.from = n.dataset.n;
        draw();
        ui();
      }
    } else {
      T.sel = n.dataset.n;
      draw();
      ui();
    }
  }
  if (ev.key === "Delete" && S.mode === "t") {
    T.sel = n.dataset.n;
    del();
  }
});

function ui() {
  $("tabG").className = S.mode === "g" ? "on" : "";
  $("tabT").className = S.mode === "t" ? "on" : "";
  $("main").classList.toggle("tool", S.mode === "t");
  $("tbar").hidden = S.mode === "g";
  if (S.mode === "g") uiGame();
  else uiTool();
  const g = S.mode === "g",
    r = RES(),
    pr = S.pr;
  FigJump.bar(
    AN
      ? { text: "玉を流しています。", skip }
      : pr
        ? { text: "探り玉が止まりました。", link: "探り玉の結果を見る", target: () => $("prt") }
        : r && r.fin && (!g || G.last)
          ? {
              target: () => $(g ? "ans" : "res"),
              ...(!g
                ? { text: "流し終わりました。", link: "結果の数を見る" }
                : G.last.ok
                  ? { text: `正解 ${G.pts}点`, link: "解説を読む" }
                  : { text: "まだ偏りがあります。", link: "理由を読む" }),
            }
          : null,
  );
}
function setMode(k) {
  stop();
  S.pr = null;
  if (G.res && !G.res.fin) G.res = null;
  if (T.res && !T.res.fin) T.res = null;
  S.mode = k;
  draw();
  ui();
}
$("tabG").onclick = () => setMode("g");
$("tabT").onclick = () => setMode("t");
let nw = narrow();
addEventListener("resize", () => {
  if (nw !== narrow()) {
    nw = narrow();
    skip();
    draw();
  }
});

// ---------- 参考文献 ----------
Refs.box(
  [
    ...Array.from({ length: D.papers }, (_, i) => [`論文の例「${esc(D.paper(i).t)}」`, D.paper(i).src]),
    ["道具", [["textor", "「自由に描く」で読み書きできる、DAGitty の文の書き方"]]],
  ],
  "12問と「新しい問題を作る」の図と数は、すべて教材用の作りものです。論文の例の矢印の強さは、論文の人数の表に合うように、このページで計算した値です。",
);

// ---------- 自己試験 ----------
function selftest() {
  const ng = [],
    ck = (c, m) => {
      if (!c) ng.push(m);
    },
    keep = { ...SC },
    click = (i) => {
      const e = $(i);
      if (!e || e.disabled) {
        ng.push("押せない " + i);
        return;
      }
      e.click();
    };
  S.fast = true;
  for (let i = 0; i < D.stages; i++) {
    open("s", i);
    ck($("go").disabled, "予想の前に流せる " + i);
    $("side").querySelector(`[data-p="${G.dir}"]`).click();
    if (G.p.imp) click("imp");
    else
      for (const z of G.sets[0])
        $("sv")
          .querySelector(`[data-n="${z}"]`)
          .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    click("go");
    ck(G.solved && G.pts === 100, `第${i + 1}問 満点にならない ${G.pts}`);
    if (!G.p.imp)
      ck(
        Math.abs(G.res.adj.d - G.res.tru.d) < 0.11,
        `第${i + 1}問 合わせた差が離れる ${(G.res.adj.d - G.res.tru.d).toFixed(3)}`,
      );
    ck($("side").querySelector(".pt"), "道の一覧がない");
    if (!D.by(G.p.m, "s").length) {
      click("rct");
      ck(Math.abs(G.res.obs.d - G.res.tru.d) < 0.09, `第${i + 1}問 くじの差 ${(G.res.obs.d - G.res.tru.d).toFixed(3)}`);
    }
  }
  for (let i = 0; i < D.stages; i++) {
    open("s", i);
    for (const Z of [[], ...G.sets]) {
      G.Z = [...Z];
      probe();
      const c = D.check(G.p.m, Z);
      if (!c.bad.length && !c.badS.length) ck((S.pr.b === 0) === !c.open, `第${i + 1}問 探り玉と判定の食い違い`);
    }
  }
  open("s", 1);
  $("side").querySelector(`[data-p="${G.dir}"]`).click();
  tapG("c");
  ck(TR().length === 4, "受け皿の仕切り");
  click("prb");
  click("go");
  ck(G.pts === 90 && G.res.final.reduce((a, q) => a + q[1], 0) === S.N, "探り玉の減点・仕切りの合計 " + G.pts);
  open("s", 1);
  $("side").querySelector('[data-p="1"]').click();
  tapG("m");
  click("go");
  ck(!G.solved && !$("go").disabled, "誤答の扱い");
  tapG("m");
  tapG("c");
  click("hint");
  click("go");
  ck(G.solved && G.pts === 20, "減点 " + G.pts);
  for (const lv of [1, 2, 3]) {
    open("r", 5, lv);
    $("side").querySelector(`[data-p="${G.dir}"]`).click();
    if (G.p.imp) click("imp");
    else G.sets[0].forEach(tapG);
    click("go");
    ck(G.solved && G.pts === 100, "作った問題 " + lv);
  }
  for (let i = 0; i < D.papers; i++) {
    open("p", i);
    $("side").querySelector(`[data-p="${G.dir}"]`).click();
    G.sets[0].forEach(tapG);
    click("go");
    ck(G.solved && G.pts === 100 && $("lit"), "論文の例 " + i);
    if (G.p.key === "obesity") {
      click("sub");
      ck(G.res.obs.d < 0 && G.res.tru.d > 0.05 && D.by(G.p.m, "s").length === 1, "病気の人だけで逆転しない");
      click("sub");
      ck(G.res.obs.d > 0, "全員に戻らない");
    }
  }
  click("edit");
  {
    T.sel = "x>y";
    ui();
    const s0 = nd("y").base,
      set = (i, v) => {
        $(i).value = v;
        $(i).dispatchEvent(new Event("change"));
      };
    set("wn", "5.4");
    ck(ed("x>y").w === 0.054 && nd("y").base === s0, "0.1刻みの矢印");
    set("wn", "999");
    ck(ed("x>y").w === 0.9, "矢印の上限");
    set("wn", "");
    ck(ed("x>y").w === 0.9, "空欄");
    T.sel = "y";
    ui();
    set("bn", "0.1");
    ck(nd("y").base === 0.001, "0.1%の割合");
  }
  setMode("g");
  open("r", 5, 3);
  $("side").querySelector(`[data-p="${G.dir}"]`).click();
  if (G.p.imp) click("imp");
  else G.sets[0].forEach(tapG);
  click("go");
  click("edit");
  ck(S.mode === "t" && T.m.nodes.length === G.p.m.nodes.length, "描き変える");
  load(D.stage(0).m);
  const n0 = T.m.nodes.length;
  addNode(300, 300);
  ck(T.m.nodes.length === n0 + 1, "変数を足す");
  const a = T.sel;
  addEdge(a, "c");
  addEdge("y", a);
  ck(T.msg.includes("輪") && T.m.edges.length === 4, "輪を止める");
  T.sel = a;
  del();
  ck(T.m.nodes.length === n0 && T.m.edges.length === 3, "消す");
  click("undo");
  ck(T.m.edges.length === 4, "元に戻す");
  click("undo");
  click("undo");
  $("side").querySelector("[data-m]").click();
  ck(T.Z.join() === "c", "最小の組を使う");
  click("go");
  ck(T.res.fin && $("side").querySelector("table"), "層の表");
  const t = $("tx").value;
  load(D.stage(8).m);
  $("tx").value = t;
  click("rd");
  ck(T.m.nodes.length === n0 && T.Z.length === 1, "DAGittyを読む");
  $("tx").value = "dag{a->b}";
  click("rd");
  ck($("cm").textContent.includes("読めません"), "読めない文");
  ck($("refs").querySelectorAll("li").length === 8, "参考文献の数");
  ck(document.documentElement.scrollWidth <= innerWidth + 1, "横にはみ出す");
  for (const k of Object.keys(SC)) delete SC[k];
  Object.assign(SC, keep);
  store.set("score", SC);
  document.title = ng.length ? "selftest NG " + ng.join(" / ") : "selftest OK";
}
{
  const d = store.get("draw", null);
  T.m = d && d.m && Array.isArray(d.m.nodes) && D.X(d.m) && D.Y(d.m) ? d.m : D.stage(0).m;
  T.Z = (d && d.Z) || [];
}
legend();
const q0 = Math.min(D.stages, Math.max(1, +Q.get("q") || 1)) - 1;
if (Q.get("r")) open("r", +Q.get("r") || 1, Math.min(3, Math.max(1, +Q.get("lv") || 1)));
else if (Q.get("p")) open("p", Math.min(D.papers, Math.max(1, +Q.get("p") || 1)) - 1);
else open("s", q0);
// ほかの画面から渡された図を開く(?d=)。強さの合計が大きすぎる所は、割合が0〜100%に収まるように縮める
function fromBoard(t) {
  const [N, E] = JSON.parse(t),
    R = "xymus";
  if (
    !Array.isArray(N) ||
    N.length > 12 ||
    N.filter((n) => n[2] === "x").length !== 1 ||
    N.filter((n) => n[2] === "y").length !== 1 ||
    N.some((n) => !R.includes(n[2]))
  )
    throw new Error("形が違います");
  const m = {
    nodes: N.map(([id, nm, role, x, y]) => ({
      id: String(id),
      name: String(nm).slice(0, 16),
      role,
      base: 0.5,
      pos: [+x || 0, +y || 0],
    })),
    edges: [],
  };
  for (const [a, b, w] of E)
    if (!D.cyc(m, a, b) && m.nodes.some((n) => n.id === a) && m.nodes.some((n) => n.id === b))
      m.edges.push({ a, b, w: Math.max(-0.9, Math.min(0.9, w / 100)) });
  for (const n of m.nodes) {
    const k = m.edges.filter((e) => e.b === n.id),
      s = k.reduce((q, e) => q + Math.abs(e.w), 0);
    if (s > 0.9) k.forEach((e) => (e.w = Math.trunc((e.w * 90) / s) / 100));
    D.autoBase(m, n.id);
  }
  D.place(m);
  return m;
}
let got = null;
if (Q.get("d")) {
  try {
    got = fromBoard(Q.get("d"));
  } catch {
    got = null;
  }
}
if (got) {
  S.mode = "t";
  load(got);
  T.msg = "図を読み込みました。割合に収めるため、矢印の強さを縮めた所があります。";
  ui();
  T.msg = "";
} else if (Q.get("m") === "tool") setMode("t");
if (Q.get("demo")) {
  S.fast = Q.get("demo") !== "anim";
  G.pred = G.dir;
  G.Z = (Q.get("z") || "").split(",").filter(Boolean);
  ui();
  if (Q.get("probe")) {
    probe();
    if (AN) {
      cancelAnimationFrame(raf);
      for (let t = 0; t <= Q.get("at") * 1000; t += 100) {
        frameP(t);
        cancelAnimationFrame(raf);
      }
    }
  } else pour(judge);
  if (!Q.get("probe") && Q.get("at") && AN) {
    cancelAnimationFrame(raf);
    frame(0);
    cancelAnimationFrame(raf);
    for (let t = 100; t <= Q.get("at") * 1000; t += 100) {
      frame(t);
      cancelAnimationFrame(raf);
    }
  }
}
if (Q.get("selftest")) {
  try {
    selftest();
  } catch (e) {
    document.title = "selftest NG 例外 " + e.message + " " + String(e.stack).split("\n")[1];
  }
}
