"use strict";
const D = DagSim,
  C = DagCont,
  $ = (i) => document.getElementById(i),
  Q = new URLSearchParams(location.search),
  esc = D.esc;
const store = {
  get(k, d) {
    try {
      return JSON.parse(localStorage.getItem("daguu-dag3-" + k)) ?? d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem("daguu-dag3-" + k, JSON.stringify(v));
    } catch {
      /* 保存できない環境では記録しない */
    }
  },
};
const G = { i: 0, N: 2000 },
  SC = store.get("score", {});
let seedNo = 1,
  fast = false;
const nd = (i) => G.m.nodes.find((n) => n.id === i),
  names = (z) => (z.length ? z.map((i) => nd(i).name).join("、") : "何も合わせない");
const fv = (v) =>
  Number.isFinite(v) ? (v < -0.004 ? "−" : "+") + Math.abs(v).toFixed(Math.abs(v) >= 100 ? 0 : 2) : "―";
// くじで量を決める: 薬に入る矢印を外し、量のばらつきは元の大きさのままにする
const model = () => {
  if (!G.rct) return G.m;
  const x = D.X(G.m);
  return {
    ...G.m,
    nodes: G.m.nodes.map((n) =>
      n.id === x ? (n.b2 ? { ...n, mean: G.sp[x].m, ctr: n.mean } : { ...n, sd: G.sp[x].s }) : n,
    ),
    edges: G.m.edges.filter((e) => e.b !== x),
  };
};

// ---------- 図 ----------
const narrow = () => innerWidth < 640,
  KX = () => (narrow() ? 0.62 : 1),
  VW = () => (narrow() ? 450 : 720),
  VH = 455,
  HW = () => (narrow() ? 48 : 62),
  HH = 42,
  half = () => [HW(), HH],
  NB = 15;
const view = () => ({
  nodes: G.m.nodes.map((n) => ({ ...n, x: Math.round(Math.min(VW() - HW() - 6, Math.max(HW() + 6, n.x * KX()))) })),
  edges: G.m.edges,
});
const at = (n, v) => (n.b2 ? v / (G.sp[n.id].l * 2.3) : (v - n.mean) / (G.sp[n.id].s * 2.9)); // 値 → −1〜1。あり・なしの板は、0が分かれ目の板
const px = (n, v) => n.x + Math.max(-1, Math.min(1, at(n, v))) * (HW() - 7),
  rest = (n) => px(n, n.b2 ? Math.log(n.mean / (1 - n.mean)) : n.mean),
  BN = (n) => (n.b2 ? 16 : NB);
const yb = () => C.yb(G.m),
  xb = () => C.xb(G.m),
  W1 = () => (yb() ? "差" : "傾き"),
  per = () => G.p.per * (yb() ? 100 : 1),
  pc = (v) => (Number.isFinite(v) ? (v * 100).toFixed(1) + "%" : "―");
const QZ = {
  2: [0],
  3: [-0.4307, 0.4307],
  5: [-0.8416, -0.2533, 0.2533, 0.8416],
  10: [-1.2816, -0.8416, -0.5244, -0.2533, 0, 0.2533, 0.5244, 0.8416, 1.2816],
};
const funnel = (x, y) => `<path class="fn" d="M${x - 8} ${y - 6}h16l-6 8h-4z"/>`;
function draw() {
  const v = view(),
    adj = new Set(G.Z),
    P = G.show ? D.paths(G.rct ? D.cut(v) : v, G.Z, 200) : [],
    K = {},
    x = D.X(v),
    f = (a) => a.toFixed(1);
  let o = "";
  for (const q of P)
    if (q.open)
      q.p.slice(1).forEach((n, i) => {
        const [a, b] = q.fwd[i] ? [q.p[i], n] : [n, q.p[i]],
          k = a + ">" + b,
          c = q.causal ? "causal" : "bias";
        K[k] = !K[k] || K[k] === c ? c : "both";
      });
  for (const e of v.edges) {
    const E = D.edgeGeo(v, e, half),
      k = K[e.a + ">" + e.b] || "",
      p = Array.from({ length: 15 }, (_, i) => E.at(i / 14)),
      d = "M" + p.map((a) => a.map(f).join(" ")).join("L"),
      [a, b] = p[14],
      [u, w] = E.at(0.93),
      L = Math.hypot(a - u, b - w) || 1,
      c = (a - u) / L,
      s = (b - w) / L,
      [gx, gy] = E.at(0.45),
      M = e.g && v.nodes.find((n) => n.id === e.g.m);
    o += `<g class="e ${k} ${G.rct && e.b === x ? "off" : ""}"><path class="c1" d="${d}"/><path class="c2" d="${d}"/>${k === "both" ? `<path class="under" d="${d}"/>` : ""}${k ? `<path class="ln" d="${d}"/>` : ""}<path class="hd" d="M${f(a + 2 * c)} ${f(b + 2 * s)}L${f(a - 13 * c + 7 * s)} ${f(b - 13 * s - 7 * c)}L${f(a - 13 * c - 7 * s)} ${f(b - 13 * s + 7 * c)}Z"/>${M ? `<path class="pc" d="M${M.x} ${M.y}L${f(gx)} ${f(gy)}"/><circle class="pu" cx="${f(gx)}" cy="${f(gy)}" r="17"/>` : ""}<circle class="sg" cx="${f(gx)}" cy="${f(gy)}" r="10"/><text class="sgt" x="${f(gx)}" y="${f(gy + 5)}">${e.q ? (e.q > 0 ? "V" : "Λ") : M && e.w * e.g.k < 0 ? "±" : e.w >= 0 ? "+" : "−"}</text></g>`;
  }
  for (const n of v.nodes) {
    const a = adj.has(n.id),
      H = G.hist && G.hist[n.id],
      w = HW(),
      T = n.y + HH - 4,
      mx = H ? Math.max(1, ...H) : 1,
      bw = (2 * (w - 5)) / BN(n),
      tap = n.role === "m";
    o += `<g class="n r-${n.role} ${n.b2 ? "b2" : ""} ${a ? "adj" : ""}" data-n="${n.id}" ${tap ? `tabindex="0" role="button" aria-pressed="${a}"` : ""} aria-label="${esc(n.name)}"><title>${esc(n.name)}: ${n.b2 ? "あり・なしの変数" : `平均 ${+n.mean.toFixed(1)} ${n.unit}`}${tap ? "。押すと、この変数で合わせます" : n.role === "u" ? "。測っていない変数" : ""}</title><rect class="bd" x="${n.x - w}" y="${n.y - HH}" width="${2 * w}" height="${2 * HH}" rx="6"/>`;
    for (let r = 0; r < 3; r++)
      for (let j = 0; j < 9 - (r % 2); j++)
        o += `<circle class="nl" cx="${f(n.x + (j - (r % 2 ? 3.5 : 4)) * (w / 5.2))}" cy="${n.y - 5 + r * 7}" r="1.7"/>`;
    if (H)
      H.forEach((c, j) => {
        const h = (22 * c) / mx;
        if (h > 0.2)
          o += `<rect class="hb ${j < 8 ? "no" : ""}" x="${f(n.x - w + 5 + j * bw + 0.5)}" y="${f(T - h)}" width="${f(bw - 1)}" height="${f(h)}"/>`;
      });
    if (a && !n.b2) {
      if (G.K)
        for (const z of QZ[G.K]) {
          const X = px(n, n.mean + z * G.sp[n.id].s);
          o += `<path class="sp" d="M${f(X)} ${T}V${T - 25}"/>`;
        }
      else o += `<path class="sp" d="M${n.x - w + 6} ${T - 2}L${n.x + w - 6} ${T - 22}"/>`;
    }
    if (n.b2) {
      const t = H ? H.reduce((p, q) => p + q, 0) : 0;
      o += `<path class="wl" d="M${n.x} ${T}V${T - 27}"/>${t ? `<text class="yn" x="${n.x}" y="${n.y + HH + (a ? 20 : 15)}">あり ${Math.round((100 * H.slice(8).reduce((p, q) => p + q, 0)) / t)}%</text>` : ""}`;
    }
    const fs = Math.min(14, (2 * w - 12) / [...n.name].reduce((q, c) => q + (c < "\x80" ? 0.58 : 1), 0));
    o += `<path class="bs" d="M${n.x - w + 4} ${T - 8}V${T}H${n.x + w - 4}V${T - 8}"/><rect class="fd" x="${n.x - w + 3}" y="${n.y - HH + 2}" width="${2 * w - 6}" height="18" rx="3"/><text x="${n.x}" y="${n.y - HH + 15.5}" style="font-size:${f(fs)}px">${esc(n.name)}</text>${AN ? "" : funnel(+f(rest(n)), n.y - 13)}${a ? `<rect class="cond" x="${n.x - w - 5}" y="${n.y - HH - 5}" width="${2 * w + 10}" height="${2 * HH + 10}"/>` : ""}</g>`;
  }
  const fc = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.n : null;
  $("sv").setAttribute("viewBox", `0 0 ${VW()} ${VH}`);
  $("sv").innerHTML = o;
  if (fc) {
    const e = $("sv").querySelector(`[data-n="${fc}"]`);
    if (e) e.focus({ preventScroll: true });
  }
}
const zero = () => Object.fromEntries(G.m.nodes.map((n) => [n.id, new Array(BN(n)).fill(0)]));
const addH = (H, rows) => {
  for (const r of rows)
    G.m.nodes.forEach((n, i) => {
      const b = BN(n),
        k = Math.floor((at(n, r.l[i]) + 1) * (b / 2));
      H[n.id][Math.max(0, Math.min(b - 1, k))]++;
    });
  return H;
};

// ---------- 玉を流す ----------
let AN = null,
  raf = 0;
const FIG = () => document.querySelector(".stage"); // 流したら、この図へ画面を戻す
function stop() {
  cancelAnimationFrame(raf);
  AN = null;
  const c = $("cv"),
    g = c.getContext("2d");
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height);
}
function pour(done) {
  stop();
  const m = model(),
    rows = C.simulate(m, G.N, seedNo++),
    Z = [...G.Z],
    r = { rows, m, Z, K: G.K, rct: G.rct, obs: C.slope(m, rows), adj: C.slope(m, rows, Z, G.K), fin: false };
  if (G.p.ask) {
    const a = G.p.ask;
    r.band = C.bandsBy(m, rows, a.m, a.cs, Z);
  }
  G.res = r;
  G.pick = -1;
  if (fast || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    finish(r, done);
    if (!fast) FigJump.toFig(FIG());
    return;
  }
  const v = view(),
    rk = D.ranks({ nodes: v.nodes, edges: m.edges }),
    show = Math.min(150, rows.length),
    st = (i) => (i < 2 ? i * 1.1 : 2.2 + (i - 2) * 0.035);
  G.hist = zero();
  G.show = false;
  AN = {
    r,
    done,
    v,
    rk,
    show,
    st,
    cnt: 0,
    t0: null,
    geo: m.edges.map((e) => ({
      a: rk[e.a],
      b: rk[e.b],
      g: D.edgeGeo(v, e, half),
      e,
      i: e.g ? m.nodes.findIndex((n) => n.id === e.g.m) : -1,
    })),
    end: st(show) + (Math.max(...Object.values(rk)) + 1) * 0.85 + 0.2,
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
  const g = c.getContext("2d"),
    S = 0.85,
    F = 0.5,
    fun = {};
  g.setTransform(k, 0, 0, k, 0, 0);
  g.clearRect(0, 0, VW(), VH);
  for (let i = 0; i < A.show; i++) {
    // 最初の2人はゆっくり、あとは続けて流す
    const u = t - A.st(i);
    if (u < 0) break;
    const w = A.r.rows[i];
    A.v.nodes.forEach((n, j) => {
      const s = u - A.rk[n.id] * S;
      if (s < -0.3) return;
      const x0 = px(n, w.f[j]),
        x1 = px(n, w.l[j]);
      if (s < F) fun[n.id] = x0;
      if (s < 0 || s > F + 0.25) return;
      const p = Math.min(1, s / F),
        zz = p < 1 ? Math.sin(p * 19 + i) * 4 * (1 - p) : 0;
      g.beginPath();
      g.arc(x0 + (x1 - x0) * p + zz, n.y - 9 + (HH - 1) * p * p, i < 2 ? 5 : 3.6, 0, 7);
      g.fillStyle = i < 2 ? "#a8402c" : "#dceef2";
      g.fill();
      g.lineWidth = 1;
      g.strokeStyle = "#4a5a60";
      g.stroke();
    });
    if (i < 14)
      for (const e of A.geo) {
        const s = (u - e.a * S - F) / Math.max(0.2, (e.b - e.a) * S - F);
        if (s > 0 && s < 1) {
          const [x, y] = e.g.at(s);
          g.beginPath();
          g.arc(x, y, 5.5, 0, 7);
          g.fillStyle = "#f4c95a";
          g.fill();
          g.strokeStyle = "#5a4420";
          g.lineWidth = 1.4;
          g.stroke();
        }
      }
  }
  for (const n of A.v.nodes) {
    const x = fun[n.id] ?? rest(n),
      y = n.y - 13;
    g.beginPath();
    g.moveTo(x - 8, y - 6);
    g.lineTo(x + 8, y - 6);
    g.lineTo(x + 2, y + 2);
    g.lineTo(x - 2, y + 2);
    g.closePath();
    g.fillStyle = "#c79a5b";
    g.fill();
    g.strokeStyle = "#5a3d24";
    g.lineWidth = 1.3;
    g.stroke();
  }
  for (const q of A.geo)
    if (q.e.g) {
      let last = -1;
      for (let i = 0; i < A.show && A.st(i) <= t - q.a * S - F * 0.5; i++) last = i;
      if (last >= 0) {
        const ef = (j) => q.e.w + C.extra(q.e.g, A.r.rows[j].v[q.i]),
          w = ef(last),
          mx = (A.mx ??= Math.max(...A.r.rows.slice(0, A.show).map((_, j) => Math.abs(ef(j))))),
          [x, y] = q.g.at(0.45);
        g.beginPath();
        g.arc(x, y, 11 + 14 * Math.abs(w / mx), 0, 7);
        g.fillStyle = "#c79a5b";
        g.fill();
        g.strokeStyle = "#5a3d24";
        g.lineWidth = 2;
        g.stroke();
        g.fillStyle = "#2a211b";
        g.font = "bold 16px sans-serif";
        g.textAlign = "center";
        g.fillText(w >= 0 ? "+" : "−", x, y + 5.5);
      }
    }
  const L = (Math.max(...Object.values(A.rk)) + 0.7) * S;
  let dn = A.cnt;
  while (dn < A.show && A.st(dn) + L < t) dn++;
  if (dn > A.cnt) {
    addH(G.hist, A.r.rows.slice(A.cnt, dn));
    A.cnt = dn;
    draw();
  }
  if (t < A.end) raf = requestAnimationFrame(frame);
  else skip();
}
const skip = () => {
  if (!AN) return;
  const { r, done } = AN;
  stop();
  finish(r, done);
};
function finish(r, done) {
  G.hist = addH(zero(), r.rows.slice(0, 5000));
  r.fin = true;
  if (done) done();
  G.show = true;
  draw();
  ui();
}

// ---------- 散布図と、傾きの図 ----------
const nice = (lo, hi) => {
  const s = (hi - lo) / 4,
    p = 10 ** Math.floor(Math.log10(s)),
    q = [1, 2, 5, 10].find((k) => k * p >= s) * p,
    a = [];
  for (let v = Math.ceil(lo / q) * q; v <= hi + 1e-9; v += q) a.push(+v.toFixed(6));
  return a;
};
function scatter() {
  if (yb()) {
    rates();
    return;
  }
  const r = G.res,
    X = nd(D.X(G.m)),
    Y = nd(D.Y(G.m)),
    sx = G.sp[X.id].s * 3,
    sy = G.sp[Y.id].s * 3.2,
    W = 560,
    H = 300,
    l = 54,
    b = 38,
    lab = (n) => esc(n.name) + (n.unit ? `(${n.unit})` : "");
  if (!r || !r.fin) {
    $("scb").innerHTML =
      `<h2>散布図</h2><p class="note">玉を流すと、横軸に「${esc(X.name)}」、縦軸に「${esc(Y.name)}」をとった点の図が出ます。点の1つが1人です。</p>`;
    return;
  }
  const x0 = X.mean - sx,
    y0 = Y.mean - sy,
    qx = (v) => l + ((v - x0) / (2 * sx)) * (W - l - 10),
    qy = (v) => H - b - ((v - y0) / (2 * sy)) * (H - b - 10),
    f = (v) => v.toFixed(1),
    xi = G.m.nodes.indexOf(X),
    yi = G.m.nodes.indexOf(Y),
    one = r.Z.length === 1 && r.K > 0,
    zi = one ? G.m.nodes.findIndex((n) => n.id === r.Z[0]) : -1,
    two = r.Z.length && !r.rct;
  let o = `<defs><clipPath id="cp"><rect x="${l}" y="10" width="${W - l - 10}" height="${H - b - 10}"/></clipPath></defs>`;
  for (const v of nice(x0, x0 + 2 * sx))
    o += `<path d="M${f(qx(v))} 10V${H - b}" stroke="var(--grid)"/><text x="${f(qx(v))}" y="${H - b + 15}" text-anchor="middle">${v}</text>`;
  for (const v of nice(y0, y0 + 2 * sy))
    o += `<path d="M${l} ${f(qy(v))}H${W - 10}" stroke="var(--grid)"/><text x="${l - 5}" y="${f(qy(v) + 4)}" text-anchor="end">${v}</text>`;
  o += `<text x="${(l + W) / 2}" y="${H - 5}" text-anchor="middle">${lab(X)}</text><text transform="translate(13 ${(H - b) / 2}) rotate(-90)" text-anchor="middle">${lab(Y)}</text><g clip-path="url(#cp)">`;
  for (const q of r.rows.slice(0, 600)) {
    const p = G.pick < 0 ? 0 : C.bin(r.adj.cuts[0], q.v[zi]) === G.pick ? 1 : 2;
    o += `<circle class="pt${p}" cx="${f(qx(q.v[xi]))}" cy="${f(qy(q.v[yi]))}" r="${p === 1 ? 3 : 2.4}"/>`;
  }
  const ln = (d, c, da) =>
    `<path d="M${f(qx(x0))} ${f(qy(r.obs.my + d * (x0 - r.obs.mx)))}L${f(qx(x0 + 2 * sx))} ${f(qy(r.obs.my + d * (x0 + 2 * sx - r.obs.mx)))}" stroke="var(${c})" stroke-width="3" ${da ? `stroke-dasharray="${da}"` : ""} fill="none"/>`;
  if (one)
    r.adj.cells.forEach((q, i) => {
      if (q.n > 2 && (G.pick < 0 || G.pick === i))
        o += `<path d="M${f(qx(q.lo))} ${f(qy(q.y + q.d * (q.lo - q.x)))}L${f(qx(q.hi))} ${f(qy(q.y + q.d * (q.hi - q.x)))}" stroke="var(--ink)" stroke-width="${G.pick === i ? 3 : 1.4}" opacity="${G.pick === i ? 1 : 0.6}"><title>区画${i + 1}: ${q.n}人</title></path>`;
    });
  o += ln(r.obs.d, "--s2", "8 5") + ln(C.truth(G.m), "--s1") + (two ? ln(r.adj.d, "--ink") : "") + "</g>";
  const key = (c, t, da) =>
    `<span><svg width="30" height="10"><path d="M0 5H30" stroke="var(${c})" stroke-width="3" ${da ? `stroke-dasharray="${da}"` : ""}/></svg>${t}</span>`;
  $("scb").innerHTML =
    `<h2>散布図</h2><div class="legend" style="padding:0 0 4px">${key("--s2", r.rct ? "くじの傾き" : "そのままの傾き", "8 5")}${two ? key("--ink", "合わせた傾き") : ""}${key("--s1", "本当の傾き")}${one ? "<span>細い線は、区画ごとの傾き</span>" : ""}</div><svg id="sc" viewBox="0 0 ${W} ${H}" style="width:100%;display:block" role="img" aria-label="${esc(X.name)}と${esc(Y.name)}の散布図">${o}</svg>${one ? `<div class="row"><span class="note">「${esc(nd(r.Z[0]).name)}」の区画だけを見る</span><button data-c="-1" class="${G.pick < 0 ? "on" : ""}">全部</button>${r.adj.cells.map((_, i) => `<button data-c="${i}" class="${G.pick === i ? "on" : ""}">${i + 1}</button>`).join("")}</div>` : ""}${r.rows.length > 600 ? `<p class="note">点は最初の600人だけを描いています。</p>` : ""}`;
  $("scb")
    .querySelectorAll("[data-c]")
    .forEach(
      (e) =>
        (e.onclick = () => {
          G.pick = +e.dataset.c;
          scatter();
        }),
    );
}
// 結果が「あり・なし」のときの図。薬が「使う・使わない」なら、横軸は合わせる候補の変数。薬が量なら、横軸は量
function rates() {
  const r = G.res,
    m = G.m,
    X = nd(D.X(m)),
    Y = nd(D.Y(m)),
    two = xb(),
    lab = (n) => esc(n.name) + (n.unit ? `(${n.unit})` : ""),
    meas = D.by(m, "m"),
    nm = esc(Y.name);
  if (!r || !r.fin) {
    $("scb").innerHTML =
      `<h2>「${nm}」の割合の図</h2><p class="note">${two ? `玉を流すと、薬を使った人と使わなかった人で、「${nm}」の割合がどう違うかを、${meas.map((i) => `「${esc(nd(i).name)}」`).join("や")}の値ごとに見られます。` : `玉を流すと、「${esc(X.name)}」ごとの「${nm}」の割合が出ます。`}</p>`;
    return;
  }
  if (!meas.includes(G.av)) G.av = r.Z[0] || meas[0];
  const V = two ? nd(G.av) : X,
    idx = (n) => m.nodes.findIndex((q) => q.id === n.id),
    vi = idx(V),
    xi = idx(X),
    yi = idx(Y),
    W = 560,
    H = two ? 340 : 280,
    l = 54,
    b = two ? 122 : 40,
    sv = V.b2 ? 1 : G.sp[V.id].s * 2.9,
    x0 = V.b2 ? -0.5 : V.mean - sv,
    qx = (v) => l + (Math.max(0, Math.min(2 * sv, v - x0)) / (2 * sv)) * (W - l - 10),
    f = (v) => v.toFixed(1);
  const NG = G.N >= 2000 ? 10 : G.N >= 300 ? 5 : 3,
    dots = (rows, g) => {
      const c = C.cuts(
          rows.map((q) => q.v[vi]),
          g,
        ),
        a = Array.from({ length: g }, () => [0, 0, 0]);
      for (const q of rows) {
        const k = a[C.bin(c, q.v[vi])];
        k[0]++;
        k[1] += q.v[vi];
        k[2] += q.v[yi];
      }
      return a.filter((k) => k[0] >= 3).map(([n, s, y]) => ({ n, v: s / n, p: y / n }));
    };
  const zj = r.Z.indexOf(V.id),
    one = r.Z.length === 1 && r.K > 0,
    cut = r.K && (two ? zj >= 0 : false) ? r.adj.cuts[zj] : [],
    cell = one && G.pick >= 0 ? r.adj.cells.find((q) => +q.k === G.pick) : null,
    inC = (q) => C.bin(r.adj.cuts[0], q.v[idx(nd(r.Z[0]))]) === G.pick;
  const S = two
    ? [
        [1, r.rows.filter((q) => q.v[xi])],
        [0, r.rows.filter((q) => !q.v[xi])],
      ].map(([t, a]) => ({ t, a, d: dots(a, NG) }))
    : [{ t: 0, d: dots(r.rows, NG) }, ...(cell ? [{ t: 1, d: dots(r.rows.filter(inC), Math.min(4, NG)) }] : [])];
  const cv = two
      ? []
      : Array.from({ length: 9 }, (_, i) => X.mean + (i / 4 - 1) * 2.2 * G.sp[X.id].s).map((v) => [
          v,
          C.risk(m, () => v, 4000),
        ]),
    top = Math.min(1, Math.max(0.1, ...S.flatMap((q) => q.d.map((k) => k.p)), ...cv.map((c) => c[1])) * 1.1),
    qy = (p) => H - b - (Math.min(p, top) / top) * (H - b - 12);
  let o = "";
  for (const v of V.b2 ? [0, 1] : nice(x0, x0 + 2 * sv))
    o += `<path d="M${f(qx(v))} 10V${H - b}" stroke="var(--grid)"/><text x="${f(qx(v))}" y="${H - 22}" text-anchor="middle">${V.b2 ? ["なし", "あり"][v] : v}</text>`;
  for (const v of nice(0, top * 100))
    o += `<path d="M${l} ${f(qy(v / 100))}H${W - 10}" stroke="var(--grid)"/><text x="${l - 5}" y="${f(qy(v / 100) + 4)}" text-anchor="end">${v}%</text>`;
  o += `<text x="${(l + W) / 2}" y="${H - 5}" text-anchor="middle">${lab(V)}</text><text transform="translate(12 ${(H - b) / 2 + 4}) rotate(-90)" text-anchor="middle">${nm}の割合</text>`;
  if (two) {
    const B = 28,
      mid = H - 78,
      bw = (W - l - 10) / B,
      hs = S.map((q) => {
        const h = new Array(B).fill(0);
        for (const k of q.a) h[Math.max(0, Math.min(B - 1, Math.floor(((k.v[vi] - x0) / (2 * sv)) * B)))]++;
        return h.map((c) => c / Math.max(1, q.a.length));
      }),
      mx = Math.max(...hs.flat());
    if (cell)
      o += `<rect x="${f(qx(cut[G.pick - 1] ?? -1e9))}" y="10" width="${f(qx(cut[G.pick] ?? 1e9) - qx(cut[G.pick - 1] ?? -1e9))}" height="${mid + 34 - 10}" fill="var(--s1)" opacity=".13"/>`;
    hs[0].forEach((h, j) => {
      if (h)
        o += `<rect class="h1" x="${f(l + j * bw + 0.5)}" y="${f(mid - (h / mx) * 33)}" width="${f(bw - 1)}" height="${f((h / mx) * 33)}"/>`;
    });
    hs[1].forEach((h, j) => {
      if (h)
        o += `<rect class="h0" x="${f(l + j * bw + 1)}" y="${mid}" width="${f(bw - 2)}" height="${f((h / mx) * 33)}"/>`;
    });
    o += `<text x="${l - 5}" y="${mid - 10}" text-anchor="end">使う</text><text x="${l - 5}" y="${mid + 20}" text-anchor="end" textLength="50" lengthAdjust="spacingAndGlyphs">使わない</text>`;
    for (const c of cut)
      o += `<path d="M${f(qx(c))} 10V${mid + 34}" stroke="var(--ink)" stroke-width="1.6" stroke-dasharray="2 3"/>`;
  } else {
    o += `<path d="M${cv.map(([v, p]) => f(qx(v)) + " " + f(qy(p))).join("L")}" fill="none" stroke="var(--s1)" stroke-width="3"/>`;
    if (one && !cell)
      for (const q of r.adj.cells)
        if (q.n > 2) {
          const y = (v) => Math.max(0, q.y + q.d * (v - q.x));
          o += `<path d="M${f(qx(q.lo))} ${f(qy(y(q.lo)))}L${f(qx(q.hi))} ${f(qy(y(q.hi)))}" stroke="var(--ink)" stroke-width="1.4" opacity=".6"/>`;
        }
  }
  for (const q of S) {
    if (q.d.length > 1)
      o += `<path d="M${q.d.map((k) => f(qx(k.v)) + " " + f(qy(k.p))).join("L")}" fill="none" stroke="var(${q.t ? "--shu" : "--ink"})" stroke-width="2" ${q.t ? "" : 'stroke-dasharray="5 4"'} opacity=".8"/>`;
    for (const k of q.d)
      o += `<circle class="g${q.t}" cx="${f(qx(k.v))}" cy="${f(qy(k.p))}" r="5.5"><title>${esc(V.name)} 平均${f(k.v)}: ${k.n}人中 ${pc(k.p)}</title></circle>`;
  }
  const kd = (t, x) =>
    `<span><svg width="30" height="14"><path d="M0 7H30" stroke="var(${t ? "--shu" : "--ink"})" stroke-width="2" ${t ? "" : 'stroke-dasharray="5 4"'}/><circle cx="15" cy="7" r="5" fill="var(${t ? "--shu" : "--card"})" stroke="var(${t ? "--shu" : "--ink"})" stroke-width="2"/></svg>${x}</span>`;
  const say = !cell
    ? ""
    : two && V.b2
      ? `区画${G.pick + 1}は、「${esc(V.name)}」が${["ない", "ある"][G.pick]}人だけです。この変数による偏りは残りません。`
      : two
        ? cell.c[0] && cell.c[1]
          ? `区画${G.pick + 1}の中の「${esc(V.name)}」の平均は、使う人が${f(cell.z[1][0])}、使わない人が${f(cell.z[0][0])}です。この差の分だけ、偏りが残ります。`
          : `区画${G.pick + 1}には、薬を使う人と使わない人の片方しかいないので、比べられません。`
        : `区画${G.pick + 1}の${cell.n}人だけで見た割合です。`;
  $("scb").innerHTML =
    `<h2>「${nm}」の割合の図</h2><div class="legend" style="padding:0 0 4px">${two ? kd(1, esc(X.name) + "人") + kd(0, "使わない人") : kd(0, "そのままの割合") + (cell ? kd(1, `区画${G.pick + 1}の人だけ`) : "") + `<span><svg width="30" height="10"><path d="M0 5H30" stroke="var(--s1)" stroke-width="3"/></svg>全員をその量にしたときの本当の割合</span>${one && !cell ? "<span>細い線は、区画ごとの傾き</span>" : ""}`}${cut.length ? "<span>点線の縦線は、棚の仕切り</span>" : ""}</div>${two && meas.length > 1 ? `<div class="row"><span class="note">横軸</span>${meas.map((i) => `<button data-v="${i}" class="${G.av === i ? "on" : ""}">${esc(nd(i).name)}</button>`).join("")}</div>` : ""}<svg id="sc" viewBox="0 0 ${W} ${H}" style="width:100%;display:block" role="img" aria-label="${esc(V.name)}ごとの${nm}の割合">${o}</svg>${
      one
        ? `<div class="row"><span class="note">「${esc(nd(r.Z[0]).name)}」の区画だけを見る</span><button data-c="-1" class="${G.pick < 0 ? "on" : ""}">全部</button>${r.adj.cuts[0]
            .concat(0)
            .map((_, i) => `<button data-c="${i}" class="${G.pick === i ? "on" : ""}">${i + 1}</button>`)
            .join("")}</div>`
        : ""
    }${say ? `<p class="note" id="say">${say}</p>` : ""}<p class="note">${two ? `上の点は、${V.b2 ? `${esc(V.name)}のある人・ない人の` : `${esc(V.name)}の近い人をまとめた`}割合です。下の山は、使う人と使わない人の${esc(V.name)}の分布です。山の位置が違えば、もともと違う人を比べています。` : "点は、量の近い人をまとめた割合です。"}</p>`;
  $("scb")
    .querySelectorAll("[data-c]")
    .forEach(
      (e) =>
        (e.onclick = () => {
          G.pick = +e.dataset.c;
          if (two && one && G.pick >= 0) G.av = r.Z[0];
          scatter();
        }),
    );
  $("scb")
    .querySelectorAll("[data-v]")
    .forEach(
      (e) =>
        (e.onclick = () => {
          G.av = e.dataset.v;
          G.pick = -1;
          scatter();
        }),
    );
}
function chart(rows) {
  const W = 420,
    x0 = Math.max(112, ...rows.map(([t]) => (/[^\x00-\xff]/.test(t) ? 0 : t.length * 7.2 + 8))),
    x1 = 340,
    v = rows.flatMap(([, d, c]) => [d - (c || 0), d + (c || 0)]).filter(Number.isFinite),
    mx = Math.max(...v.map(Math.abs), 1e-6) * 1.08,
    X = (d) => x0 + ((d + mx) / (2 * mx)) * (x1 - x0),
    H = rows.length * 34 + 26;
  let o = `<path d="M${X(0)} 2V${H - 20}" stroke="var(--gr)" stroke-width="1.5"/><text class="s" x="${X(0)}" y="${H - 5}" text-anchor="middle">0</text>`;
  rows.forEach(([t, d, c, k], i) => {
    const y = 20 + i * 34;
    o += `<text x="0" y="${y + 5}">${t}</text>`;
    if (c)
      o += `<path d="M${X(d - c).toFixed(1)} ${y}H${X(d + c).toFixed(1)}" stroke="var(${k})" stroke-width="3" opacity=".55"/>`;
    o += `<circle cx="${X(d).toFixed(1)}" cy="${y}" r="6.5" fill="var(${k})" stroke="var(--card)" stroke-width="2"/><text x="${W}" y="${y + 5}" text-anchor="end">${fv(d)}</text>`;
  });
  return `<svg id="ch" viewBox="0 0 ${W} ${H}" style="width:100%;max-width:480px;display:block" role="img" aria-label="${rows.map(([t, d]) => t + " " + fv(d)).join("、")}">${o}</svg>`;
}

// ---------- 効き方の違い: 範囲ごとの差 ----------
const bl = (i) => {
  const { cs, m } = G.p.ask;
  return nd(m).b2
    ? ["なし", "あり"][i]
    : i === 0
      ? `${cs[0]}未満`
      : i === cs.length
        ? `${cs[i - 1]}以上`
        : cs[i - 1] + "〜" + cs[i];
};
const opts = () => {
  const { cs, m, s } = G.p.ask,
    n = cs.length + 1;
  return nd(m).b2
    ? [
        [0, "どちらでもない"],
        [1, "ある人だけ"],
        [-1, "ない人だけ"],
        [2, "どちらも"],
      ]
    : [
        [0, "そういう人はいない"],
        ...Array.from({ length: n - 1 }, (_, i) =>
          s < 0 ? [i + 1, `${cs[i]}未満の人`] : [i + 1, `${cs[cs.length - 1 - i]}以上の人`],
        ),
        [n, "全員"],
      ];
};
function bandChart(done) {
  const b = G.res.band,
    a = G.p.ask,
    T = done ? C.truthBy(G.res.rct ? G.res.m : G.m, a.m, a.cs) : null,
    W = 440,
    H = 240,
    l = 40,
    bt = 42,
    n = b.length,
    w = (W - l - 6) / n,
    v = b
      .flatMap((q) => (Number.isFinite(q.d) ? [Math.max(-1, q.d - q.ci), Math.min(1, q.d + q.ci)] : []))
      .concat(0, a.thr, T ? T.map((q) => q.d) : []),
    lo = Math.min(...v) - 0.02,
    hi = Math.max(...v) + 0.02,
    Y = (d) => 8 + ((hi - Math.max(lo, Math.min(hi, d))) / (hi - lo)) * (H - bt - 8),
    f = (q) => q.toFixed(1);
  let o = "";
  for (const t of nice(lo * 100, hi * 100))
    o += `<path d="M${l} ${f(Y(t / 100))}H${W - 6}" stroke="var(--grid)"/><text class="s" x="${l - 5}" y="${f(Y(t / 100) + 4)}" text-anchor="end">${t}</text>`;
  o += `<path d="M${l} ${f(Y(0))}H${W - 6}" stroke="var(--gr)" stroke-width="1.5"/>${a.thr ? `<path d="M${l} ${f(Y(a.thr))}H${W - 6}" stroke="var(--s2)" stroke-width="2" stroke-dasharray="7 4"/>` : ""}`;
  b.forEach((q, i) => {
    const x = l + (i + 0.5) * w;
    if (Number.isFinite(q.d))
      o += `<path d="M${f(x)} ${f(Y(q.d - q.ci))}V${f(Y(q.d + q.ci))}" stroke="var(--ink)" stroke-width="3" opacity=".5"/><circle cx="${f(x)}" cy="${f(Y(q.d))}" r="6" fill="var(--ink)" stroke="var(--card)" stroke-width="2"><title>${bl(i)}: ${fv(q.d * 100)}</title></circle>`;
    else o += `<text class="s" x="${f(x)}" y="${f(Y(0) - 8)}" text-anchor="middle">人が少ない</text>`;
    if (T)
      o += `<path d="M${f(x - w * 0.36)} ${f(Y(T[i].d))}H${f(x + w * 0.36)}" stroke="var(--s1)" stroke-width="4"/>`;
    o += `<text x="${f(x)}" y="${H - 24}" text-anchor="middle">${bl(i)}</text><text class="s" x="${f(x)}" y="${H - 7}" text-anchor="middle">${q.n}人</text>`;
  });
  return `<svg id="bc" viewBox="0 0 ${W} ${H}" style="width:100%;max-width:520px;display:block" role="img" aria-label="範囲ごとの差 ${b.map((q, i) => bl(i) + " " + fv(q.d * 100)).join("、")}">${o}</svg><div class="legend" style="padding:0"><span>黒い点と縦線: 流した玉から求めた差と95%信頼区間</span>${a.thr ? "<span>赤い点線: 10ポイント</span>" : ""}${T ? "<span>青い横線: 本当の差</span>" : ""}</div>`;
}
function askBox() {
  const p = G.p,
    a = p.ask,
    M = nd(a.m),
    Yn = esc(nd(D.Y(G.m)).name),
    done = G.rk,
    unit = M.unit ? `(${M.unit})` : "",
    x = esc(nd(D.X(G.m)).name);
  let o = `<div class="step" id="ask"><b>4 気をつける範囲を選ぶ</b><p class="note">「${esc(M.name)}」${unit}の範囲ごとに見た、「${Yn}」の割合の${xb() ? "差" : `変化(${x}を${p.per} ${nd(D.X(G.m)).unit}増やしたとき)`}です。単位はポイントです。${G.res.Z.length ? "範囲の中でも、選んだ変数で合わせています(回帰)。" : ""}</p>${bandChart(done)}<p style="margin:6px 0 2px">${a.thr ? `本当の${xb() ? "差" : "変化"}が10ポイント以上になるのは、どの範囲の人ですか。` : `${x.replace("を使う", "")}で「${Yn}」が増えるのは、どの範囲の人ですか。`}</p><div class="row">${opts()
    .map(
      ([k, t]) =>
        `<button data-r="${k}" class="${G.rs === k ? "on" : ""}" ${done || G.rct ? "disabled" : ""}>${t}</button>`,
    )
    .join(
      "",
    )}</div>${G.rs != null ? `<p class="vd ${done ? "ok" : "no"}">${done ? "範囲も正解です" : "範囲が違います"}</p>${done ? "" : `<p class="note">範囲ごとの差を、もう一度見てください。ばらつきが大きいときは、人数を増やして流し直せます。</p>`}` : ""}${a.thr ? `<p class="note">10ポイントは、この問題での線引きです。実際の注意の基準ではありません。</p>` : ""}`;
  if (done) {
    const T = C.truthBy(G.res.rct ? G.res.m : G.m, a.m, a.cs),
      r = G.res,
      od = (q) => q / (1 - q),
      t = (v) => (Number.isFinite(v) ? v.toFixed(2) : "―"),
      pr = (r.prd ??= [false, true].map((q) => C.predBy(r.m, r.rows, a.m, a.cs, r.Z, q)));
    o += `<details open id="sc2"><summary>差で見るか、比で見るか(本当の値)</summary><div class="ov"><table><tr><th>${esc(M.name)}</th><th>${xb() ? "使わない" : "量が少ない"}</th><th>${xb() ? "使う" : "量が多い"}</th><th>差</th><th>割合の比</th><th>オッズ比</th></tr>${T.map((q, i) => `<tr><td>${bl(i)}</td><td>${pc(q.p[0])}</td><td>${pc(q.p[1])}</td><td>${fv(q.d * 100)}</td><td>${t(q.p[1] / q.p[0])}</td><td>${t(od(q.p[1]) / od(q.p[0]))}</td></tr>`).join("")}</table></div><p class="note">効き方の違いが「ある」と言えるかは、差・比のどちらで見るかで変わることがあります。両方を示すことが勧められています。参考: ${Refs.cite("knol")}</p></details><details id="pr"><summary>回帰の式に、掛け算の項を入れるか</summary><div class="ov"><table><tr><th></th>${T.map((_, i) => `<th>${bl(i)}</th>`).join("")}</tr>${[
      ["本当の差", T.map((q) => q.d)],
      ["掛け算の項なし", pr[0]],
      ["掛け算の項あり", pr[1]],
    ]
      .map(([h, q]) => `<tr><td>${h}</td>${q.map((v) => `<td>${fv(v * 100)}</td>`).join("")}</tr>`)
      .join(
        "",
      )}</table></div><p class="note">全員を1本の式にまとめたときの、範囲ごとの差の予測です。掛け算の項(薬×${esc(M.name)})がない式は、オッズ比が全員で同じだと決めつけます。入れても、直線で変わる形しか表せません。</p></details>`;
  }
  return o + "</div>";
}
function answerRange(k) {
  if (G.rk || !G.solved) return;
  G.rs = k;
  if (k === C.answer(G.p)) {
    const q = [30, 20, 10][G.rf] ?? 5;
    G.rk = true;
    G.pts += q;
    G.brk += ` + 範囲 ${q}`;
    if (!(SC[G.i] >= G.pts)) {
      SC[G.i] = G.pts;
      store.set("score", SC);
    }
  } else G.rf++;
  ui();
}

// ---------- 問題 ----------
function open(i) {
  stop();
  const p = C.stage(i);
  Object.assign(G, {
    i,
    p,
    m: p.m,
    Z: [],
    K: 2,
    pred: null,
    imp: false,
    solved: false,
    vf: 0,
    kf: 0,
    tries: 0,
    hint: false,
    last: null,
    res: null,
    show: false,
    hist: null,
    rct: false,
    pick: -1,
    av: null,
    mul: {},
    wd: false,
    rk: false,
    rs: null,
    rf: 0,
    N: p.N || (G.p && G.p.N ? 2000 : G.N),
  });
  G.sp = C.spread(p.m);
  G.dir = C.direction(p.m).dir;
  G.sets = D.minimalSets(p.m);
  draw();
  ui();
}
function judge() {
  const m = G.p.m,
    c = D.check(m, G.Z),
    ok = G.imp ? G.p.imp : c.ok;
  if (!G.tries++) G.predOk = G.pred === G.dir;
  if (!ok) {
    G.vf++;
    G.last = {
      ok: false,
      why: G.imp
        ? "測った変数の中に、偏りを消せる組があります。"
        : (c.bad.length
            ? `「${c.bad.map((b) => esc(nd(b).name)).join("」「")}」は、薬の働きの途中か、その先にある変数です。合わせると働きが消えたり、偏りが入ったりします。`
            : "") + (c.open ? "偏りの流れる道が、まだ開いています(図の点線)。" : ""),
    };
    return;
  }
  const A = G.p.ask,
    L = G.imp ? 0 : C.left(m, G.Z, G.K),
    kp =
      L <= 0.2
        ? ((A ? [20, 14, 8] : [30, 20, 10])[G.kf] ?? 5)
        : L <= 0.4
          ? ((A ? [10, 7, 4] : [15, 10, 5])[G.kf] ?? (A ? 3 : 5))
          : 0;
  if (!kp) {
    G.kf++;
    G.last = {
      ok: false,
      part: true,
      why: `合わせる変数は合っています。ただ、この合わせ方では偏りが${Math.round(L * 100)}%残ります。${G.K ? "同じ区画の中に、まだ違いが残っています。" : yb() ? "1本の直線の項では、この矢印の形を表せていません。" : "直線では、この矢印の形を表せていません。"}`,
    };
    return;
  }
  const min = G.imp || !G.sets.length ? 0 : G.sets[0].length,
    ex = G.imp ? 0 : G.Z.length - min,
    vp = (A ? [30, 20, 10] : [50, 30, 15])[G.vf] ?? 5;
  G.solved = true;
  G.pts = Math.max(0, (G.predOk ? 20 : 0) + vp + kp - ex * 10 - (G.hint ? 15 : 0));
  G.brk = `予想 ${G.predOk ? 20 : 0} + 変数 ${vp} + 分け方 ${kp}${ex ? ` − 余分な変数 ${ex * 10}` : ""}${G.hint ? " − ヒント 15" : ""}`;
  G.last = {
    ok: true,
    why: G.imp
      ? "そのとおりです。測った変数だけでは、裏の道を閉じきれません。"
      : !G.Z.length
        ? "そのとおりです。何も合わせないのが正解です。"
        : `正しい変数で合わせられました。残った偏りは${Math.round(L * 100)}%です。${L > 0.2 ? (A && !G.K ? "この回帰の式は、オッズ比が全員で同じだと決めつけているため、効き方の違いの分がずれます。" : "もっと細かく分けると、さらに減ります。") : ""}${ex ? `もっと少ない変数で足ります(${G.sets.map((s) => esc(names(s))).join("、または ")})。` : ""}`,
  };
  if (!A && !(SC[G.i] >= G.pts)) {
    SC[G.i] = G.pts;
    store.set("score", SC);
  }
  G.wasImp = G.imp;
  G.imp = false; // 正解のあとは自由に試せる
}
const eff = () => {
  const X = nd(D.X(G.m)),
    Y = nd(D.Y(G.m));
  if (yb())
    return xb()
      ? `「${esc(X.name)}」場合と使わない場合の、「${esc(Y.name)}」の割合の差(ポイント)`
      : `「${esc(X.name)}」を${G.p.per} ${X.unit}増やしたときの、「${esc(Y.name)}」の割合の変化(ポイント)`;
  return `「${esc(X.name)}」を${G.p.per} ${X.unit}増やしたときの「${esc(Y.name)}」の変化${Y.unit ? `(${Y.unit})` : ""}`;
};
function pourNow() {
  const f = fast;
  fast = true;
  pour(null);
  fast = f;
}
function touch() {
  if (G.solved) {
    G.rct = false;
    pourNow();
    return;
  }
  G.res = null;
  G.show = false;
  G.hist = null;
  G.last = null;
  draw();
  ui();
}
function tap(i) {
  if (AN || G.imp || nd(i).role !== "m") return;
  G.Z = G.Z.includes(i) ? G.Z.filter((z) => z !== i) : [...G.Z, i];
  touch();
}
function ui() {
  const p = G.p,
    m = G.m,
    busy = !!AN,
    r = G.res,
    k = per(),
    wd = W1(),
    sum = Array.from({ length: C.stages }, (_, i) => SC[i] || 0).reduce((a, b) => a + b, 0),
    meas = D.by(m, "m"),
    done = G.solved && (!p.ask || G.rk),
    changed = Object.keys(G.mul).length > 0,
    cn = G.Z.reduce((a, z) => a * (nd(z).b2 ? 2 : G.K), 1);
  let o = `<div class="box"><h2>問題を選ぶ</h2>${[
    ["結果も目盛り", 0, 8],
    ["結果が「あり・なし」", 8, 14],
    ["人によって効き方が違う", 14, C.stages],
  ]
    .map(
      ([t, a, b]) =>
        `<p class="note">${t}</p><div class="st">${Array.from({ length: b - a }, (_, j) => a + j)
          .map(
            (i) =>
              `<button data-s="${i}" class="${G.i === i ? "on" : ""}" aria-label="第${i + 1}問">${i + 1}<small>${SC[i] != null ? SC[i] + "点" : "―"}</small></button>`,
          )
          .join("")}</div>`,
    )
    .join(
      "",
    )}<p class="note">${C.stages}問の合計 ${sum} / ${C.stages * 100}点。第4問(論文の例)のほかは、数はすべて作りものです。</p></div><div class="box"><h2>第${G.i + 1}問 ${esc(p.t)}</h2><p style="margin:2px 0">${eff()}を知りたい。</p>${Refs.origin(p)}`;
  o += `<div class="step"><b>1 予想する</b><p class="note">何も合わせずに見た${wd}(そのままの${wd})は、本当の${wd}と比べてどうなりますか。</p><div class="row">${[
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
    )}</div><p class="note">${G.tries && !busy ? (G.predOk ? "予想は当たりです(+20点)。" : `予想は外れです。答えは「${{ 1: "大きく出る", 0: "ほぼ同じ", "-1": "小さく出る" }[G.dir]}」。`) : "大きい・小さいは、プラスの向きで考えます(−10 は −20 より大きい)。"}</p></div>`;
  o += `<div class="step"><b>2 合わせる変数を選ぶ</b><p class="note">図の板を押しても選べます。何も選ばないことも答えになります。</p><div class="row">${meas.map((i) => `<button data-z="${i}" class="${G.Z.includes(i) ? "on" : ""}" aria-pressed="${G.Z.includes(i)}" ${busy || G.imp ? "disabled" : ""}>${esc(nd(i).name)}</button>`).join("")}</div><div class="row"><button id="imp" class="${G.imp || (G.solved && G.wasImp && !G.Z.length) ? "on" : ""}" ${G.solved || busy ? "disabled" : ""}>どう合わせても消せない</button></div></div>`;
  o += `<div class="step"><b>3 棚の分け方を選ぶ</b><p class="note">${G.Z.length ? "同じ人数ずつの区画に分けて、同じ区画の人どうしで比べます。" + (yb() ? "「回帰で合わせる」は、棚を分けずに、目盛りの値から「あり」の確率を求める式を作る方法です(ロジスティック回帰)。その式で全員の割合を2通り予測し、差をとります(標準化。参考: " + Refs.cite("muller") + ")。" : "「直線で合わせる」は、棚を分けずに目盛りどおりの直線で差し引く方法です(重回帰)。") : "合わせる変数を選ぶと、分け方を選べます。"}</p><div class="row">${C.KS.map((q) => `<button data-k="${q}" class="${G.K === q && G.Z.length ? "on" : ""}" ${busy || !G.Z.length ? "disabled" : ""}>${q ? (q < 10 ? q + "つ" : q) : yb() ? "回帰で合わせる" : "直線で合わせる"}</button>`).join("")}</div>${G.Z.length > 1 && G.K ? `<p class="note">${G.Z.length}つの変数で分けるので、全部で${cn}区画です。1区画に平均${Math.max(0.1, G.N / cn).toFixed(G.N / cn < 10 ? 1 : 0)}人が入ります。</p>` : ""}${G.Z.some((z) => nd(z).b2) ? `<p class="note">「あり・なし」の変数は、分かれ目の板がそのまま仕切りになります。いくつを選んでも2つに分かれます。</p>` : ""}</div>`;
  o += `<div class="step row"><button class="main" id="go" ${G.pred == null || busy ? "disabled" : ""}>${G.solved ? "もう一度流す" : "玉を流して確かめる"}</button>${busy ? `<button id="skip">早送り</button>` : ""}${G.solved || busy ? "" : `<button id="hint" ${G.hint ? "disabled" : ""}>ヒント(−15点)</button>`}<label>流す人数 <select id="nn" ${busy ? "disabled" : ""}>${[
    [50, "50人"],
    [300, "300人"],
    [2000, "2,000人"],
    [20000, "20,000人"],
  ]
    .map(([v, t]) => `<option value="${v}" ${G.N === v ? "selected" : ""}>${t}</option>`)
    .join(
      "",
    )}</select></label></div>${G.pred == null ? `<p class="note">先に、予想を選んでください。</p>` : ""}${G.hint && !G.solved ? `<p><b>ヒント:</b> ${esc(p.h)}</p>` : ""}`;
  if (r && r.fin && G.last) {
    const two = r.Z.length && !r.rct,
      st = r.adj.cells,
      tm = r.rct ? r.m : m;
    o += `<div class="step" aria-live="polite"><p id="ans" class="vd ${G.last.ok ? "ok" : "no"}">${G.last.ok ? (done ? `正解 ${G.pts}点` : "合わせ方は正解です。最後に、下の4に答えてください") : G.last.part ? "変数は正解。分け方を見直してください" : "まだ偏りがあります"}</p><p style="margin:2px 0">${G.last.why}</p>${done ? `<p class="note">${G.brk}</p><p>${esc(p.d)}${p.rf ? ` 参考: ${Refs.cite(p.rf)}` : ""}</p>` : ""}`;
    o += `<h3>${eff()}</h3>${chart([[(r.rct ? "くじの" : "そのままの") + wd, r.obs.d * k, r.obs.ci * k, "--s2"], ...(two ? [["合わせた" + wd, r.adj.d * k, r.adj.ci * k, "--ink"]] : []), ["本当の" + wd, C.truth(tm) * k, 0, "--s1"]])}<p class="note">横線は95%信頼区間の目安です。玉の数によるばらつきだけを表し、偏りは含みません。${yb() ? (xb() ? `本当の割合は、全員が使わなければ${pc(C.risks(tm)[0])}、全員が使えば${pc(C.risks(tm)[1])}です。` : `一人ひとりの量を${p.per / 2}ずつ減らした場合が${pc(C.risks(tm)[0])}、増やした場合が${pc(C.risks(tm)[1])}で、その差です。`) : ""}</p>${two && r.adj.lost && yb() && xb() ? `<p class="note" id="lost">${r.adj.lost}人は、薬を使う人と使わない人の片方しかいない区画に入ったため、比べるのに使えませんでした。</p>` : ""}`;
    if (two && st.length && yb() && xb())
      o += `<details><summary>区画ごとの数(${st.length}区画)</summary><div class="ov"><table><tr><th>区画</th><th>使う人</th><th>使わない人</th><th>あり(使う)</th><th>あり(使わない)</th><th>差</th></tr>${st
        .slice(0, 25)
        .map(
          (q) =>
            `<tr><td>${q.k
              .split("-")
              .map((a, i) => esc(nd(r.Z[i]).name) + " " + (+a + 1))
              .join(
                "・",
              )}</td><td>${q.c[1]}</td><td>${q.c[0]}</td><td>${pc(q.p[1])}</td><td>${pc(q.p[0])}</td><td>${fv(q.d * 100)}</td></tr>`,
        )
        .join(
          "",
        )}</table></div><p class="note">区画の番号は、目盛りの小さい方から付けています。区画の人数の重みで平均した差が、合わせた差です。${st.length > 25 ? "最初の25区画だけを示しています。" : ""}</p></details>`;
    else if (two && st.length)
      o += `<details><summary>区画ごとの数(${st.length}区画)</summary><div class="ov"><table><tr><th>区画</th><th>人数</th><th>${esc(nd(D.X(m)).name)}の平均</th><th>${esc(nd(D.Y(m)).name)}の${yb() ? "割合" : "平均"}</th><th>傾き</th></tr>${st
        .slice(0, 25)
        .map(
          (q) =>
            `<tr><td>${q.k
              .split("-")
              .map((a, i) => esc(nd(r.Z[i]).name) + " " + (+a + 1))
              .join(
                "・",
              )}</td><td>${q.n}</td><td>${q.x.toFixed(1)}</td><td>${yb() ? pc(q.y) : q.y.toFixed(1)}</td><td>${q.n > 2 ? fv(q.d * k) : "―"}</td></tr>`,
        )
        .join(
          "",
        )}</table></div><p class="note">区画の番号は、目盛りの小さい方から付けています。${st.length > 25 ? "最初の25区画だけを示しています。" : ""}</p></details>`;
    if (p.ask && G.solved) o += askBox();
    if (done) {
      const Zs = r.Z.length ? r.Z : G.sets.find((s) => s.length) || (p.imp ? meas : null);
      if (Zs && !G.rct && C.direction(m).dir && !(p.ask && Zs.every((z) => nd(z).b2)))
        o += `<h3>「${esc(names(Zs))}」の分け方と、残る偏り</h3><div class="bar" id="lb">${C.KS.map((q) => {
          const v = C.left(m, Zs, q);
          return `<span>${q ? (q < 10 ? q + "つ" : q) : yb() ? "回帰" : "直線"}</span><span><i style="width:${Math.min(100, v * 50).toFixed(1)}%"></i></span><b>${v > 2 ? "200%超" : (v * 100).toFixed(0) + "%"}</b>`;
        }).join(
          "",
        )}</div><p class="note">そのままの${wd}の偏りを100%とします。玉を無限に流したときの近似です。${D.check(m, Zs).ok ? "" : "この変数の組では、偏りの道が閉じないか、働きの道をふさぎます。"}</p>`;
      if (p.lit && !changed)
        o += `<h3>論文の値と比べる</h3><div class="ov"><table id="lit"><tr><th></th><th>論文</th><th>この図</th></tr>${p.lit.map(([a, Z, v]) => `<tr><td>${esc(a)}</td><td>${fv(v)}</td><td>${fv(C.exact(p.m, Z, 0))}</td></tr>`).join("")}</table></div><p class="note">${esc(p.nt)}</p><h3>出典</h3>${Refs.list(p.src)}`;
      if (yb() && !G.rct) {
        const z = p.orz || (r.Z.length ? r.Z : Zs) || [],
          q = C.odds(m, z),
          t = (v) => (v == null ? "―" : v.toFixed(2));
        o += `<details id="or" ${p.orz ? "open" : ""}><summary>オッズ比で見る</summary><p class="note">オッズは「あり」の人数を「なし」の人数で割った値で、オッズ比はその比です。${xb() ? "" : `量が${p.per} ${nd(D.X(m)).unit}多いときの値です。`}</p><div class="ov"><table><tr><th></th><th>オッズ比</th></tr><tr><td>そのまま</td><td>${t(q.crude)}</td></tr><tr><td>「${esc(names(z))}」で合わせた(回帰の係数)</td><td>${t(q.adj)}</td></tr><tr><td>本当の値(全員で比べる)</td><td>${t(q.all)}</td></tr>${q.same == null ? "" : `<tr><td>本当の値(ほかの条件が同じ人どうし)</td><td>${t(q.same)}</td></tr>`}</table></div><p class="note">本当のオッズ比は${q.same == null ? "、だれとだれを比べるかで値が変わります" : "2通りあり、どちらも正しい値です"}。割合の差には、このずれは起きません。参考: ${Refs.cite("greenland")}</p></details>`;
      }
      o += `<details id="wd" ${G.wd ? "open" : ""}><summary>矢印の強さを変えて試す</summary><p class="note">もとの強さを100%とします。</p><div class="wt">${m.edges.map((e, i) => `<label for="w${i}">${esc(nd(e.a).name)} → ${esc(nd(e.b).name)}</label><input type="range" id="w${i}" data-w="${i}" min="0" max="200" step="10" value="${G.mul[i] ?? 100}"><span id="wv${i}">${G.mul[i] ?? 100}%</span>`).join("")}${p.ask && m.edges.some((e) => e.g) ? `<label for="wg">効き方の違い(滑車の大きさの変わり方)</label><input type="range" id="wg" data-w="g" min="0" max="200" step="10" value="${G.mul.g ?? 100}"><span id="wvg">${G.mul.g ?? 100}%</span>` : ""}</div><div class="row"><button id="wr">もとの強さに戻す</button></div></details>`;
      o += `<p class="note">正解のあとは、変数や分け方を自由に変えて試せます。点数は変わりません。</p><div class="row">${G.i + 1 < C.stages ? `<button class="main" id="next">次の問題</button>` : ""}<button id="rct" class="${G.rct ? "on" : ""}" aria-pressed="${G.rct}">くじで${xb() ? "薬" : "量"}を決める</button><button id="again">もう一度解く</button></div>${G.rct ? `<p class="note">くじで${xb() ? "薬" : "量"}を決める(無作為化)と、薬の漏斗を引く紐が外れます。何も合わせなくても、本当の${wd}に近づきます。${p.ask && !(yb() && xb()) ? "この問題では、腎機能の低い人にも多い量が当たるようになるので、全員の平均の差そのものも変わります。" : ""}</p>` : ""}`;
    } else if (!G.solved) o += `<p class="note">選び直して、もう一度流せます。</p>`;
    o += `</div>`;
  }
  o += `</div>`;
  if (G.show && r && r.fin && !busy) {
    const P = D.paths(G.rct ? D.cut(m) : m, G.Z, 30),
      why = (q) =>
        q.open
          ? q.causal
            ? "開いている。薬の働きが伝わる"
            : `開いている。偏りが伝わる${q.via ? `(「${esc(nd(q.via).name)}」で合わせたため)` : ""}`
          : `閉じている。「${esc(nd(q.stop).name)}」で${G.Z.includes(q.stop) ? "合わせたため" : "矢印がぶつかるため"}${G.Z.includes(q.stop) && G.K && !nd(q.stop).b2 ? "(区画の中には、まだ違いが残る)" : ""}`;
    o += `<div class="box"><h2>薬と結果をつなぐ道</h2><ul class="pt">${P.map((q) => `<li class="${q.open ? (q.causal ? "c" : "b") : ""}">${esc(D.text(m, q))}<small>${q.causal ? "働きの道" : "裏の道など"}: ${why(q)}</small></li>`).join("")}</ul>${m.edges.some((e) => e.g) ? `<p class="note">滑車と点線の糸は、効き方の違いを表すために足した印です。ふつうのDAGの矢印は「影響があるかどうか」だけを表し、効き方の違いは表しません。合わせる変数を選ぶときは、糸を無視して考えます。参考: ${Refs.cite("attia")}</p>` : ""}</div>`;
  }
  $("side").innerHTML = o;
  const on = (i, f, ev = "onclick") => {
      const e = $(i);
      if (e) e[ev] = f;
    },
    all = (a, f) =>
      $("side")
        .querySelectorAll(`[data-${a}]`)
        .forEach((e) => (e.onclick = () => f(e.dataset[a])));
  all("s", (v) => open(+v));
  all("p", (v) => {
    G.pred = +v;
    ui();
  });
  all("z", tap);
  all("r", (v) => answerRange(+v));
  all("k", (v) => {
    G.K = +v;
    touch();
  });
  on("imp", () => {
    G.imp = !G.imp;
    G.Z = [];
    touch();
  });
  on("hint", () => {
    G.hint = true;
    ui();
  });
  on("go", () => {
    if (G.solved) pour(null);
    else {
      G.last = null;
      pour(judge);
    }
  });
  on("skip", skip);
  on(
    "nn",
    (e) => {
      G.N = +e.target.value;
      ui();
    },
    "onchange",
  );
  on("next", () => open(G.i + 1));
  on("again", () => open(G.i));
  on("rct", () => {
    G.rct = !G.rct;
    if (G.rct) G.Z = [];
    pour(null);
  });
  on(
    "wd",
    (e) => {
      G.wd = e.target.open;
    },
    "ontoggle",
  );
  on("wr", () => {
    G.mul = {};
    G.m = p.m;
    G.sp = C.spread(G.m);
    pourNow();
  });
  $("side")
    .querySelectorAll("[data-w]")
    .forEach((e) => {
      const i = e.dataset.w === "g" ? "g" : +e.dataset.w;
      e.oninput = () => {
        $("wv" + i).textContent = e.value + "%";
      };
      e.onchange = () => {
        G.mul[i] = +e.value;
        if (G.mul[i] === 100) delete G.mul[i];
        G.m = {
          ...p.m,
          edges: p.m.edges.map((q, j) => ({
            ...q,
            w: (q.w * (G.mul[j] ?? 100)) / 100,
            q: (q.q * (G.mul[j] ?? 100)) / 100,
            g: q.g && { ...q.g, k: (q.g.k * (G.mul[j] ?? 100) * (G.mul.g ?? 100)) / 10000 },
          })),
        };
        G.sp = C.spread(G.m);
        pourNow();
        const n = $("w" + i);
        if (n) n.focus({ preventScroll: true });
      };
    });
  scatter();
  FigJump.bar(
    busy
      ? { text: "玉を流しています。", skip }
      : !(r && r.fin && G.last)
        ? null
        : {
            target: () => $("ans"),
            ...(done
              ? { text: `正解 ${G.pts}点`, link: "解説を読む" }
              : G.last.ok
                ? { text: "合わせ方は正解です。", link: "最後の問い(4)へ進む", target: () => $("ask") }
                : {
                    text: G.last.part ? "変数は正解。分け方を見直してください。" : "まだ偏りがあります。",
                    link: "理由を読む",
                  }),
          },
  );
}
$("sv").addEventListener("click", (ev) => {
  const n = ev.target.closest("[data-n]");
  if (n) tap(n.dataset.n);
});
$("sv").addEventListener("keydown", (ev) => {
  const n = ev.target.closest && ev.target.closest("[data-n]");
  if (n && (ev.key === "Enter" || ev.key === " ")) {
    ev.preventDefault();
    tap(n.dataset.n);
  }
});
let nw = narrow();
addEventListener("resize", () => {
  if (nw !== narrow()) {
    nw = narrow();
    skip();
    draw();
  }
});
$("lg").innerHTML =
  `<span><svg width="44" height="30"><path class="fn" d="M14 2h16l-6 8h-4z"/><g fill="#8b6a35">${[8, 15, 22, 29, 36].map((x) => `<circle cx="${x}" cy="15" r="1.7"/><circle cx="${x - 3.5}" cy="21" r="1.7"/>`).join("")}</g><path d="M3 22V28H41V22" stroke="var(--gr)" stroke-width="2.5" fill="none"/></svg>釘の板: 漏斗から落ちた玉が散って、棚に落ちる</span><span><svg width="34" height="10"><path d="M0 5H34" stroke="#5a4420" stroke-width="6"/><path d="M0 5H34" stroke="#e2cd95" stroke-width="3.4" stroke-dasharray="5 3"/></svg>紐(矢印): 前の板で落ちた位置だけ、次の漏斗を引く</span><span>+ は同じ向き、− は逆向きに引く。V と Λ は、平均から離れるほど大きい側、または小さい側へ引く</span><span><svg width="34" height="24"><path d="M2 14V22H32V14" stroke="var(--gr)" stroke-width="2.5" fill="none"/><path d="M12 22V4M22 22V4" stroke="var(--ink)" stroke-width="2.6"/></svg>棚の仕切り: 合わせた変数。斜めの線は、直線や回帰で合わせた印</span><span>紫の板: 測っていない変数</span><span><svg width="34" height="24"><path d="M2 14V22H32V14" stroke="var(--gr)" stroke-width="2.5" fill="none"/><path d="M17 22V3" stroke="#8b5a34" stroke-width="4"/></svg>分かれ目の板: 右に落ちたら「あり」、左なら「なし」。記録に残るのは左右のどちらかだけ</span><span><svg width="46" height="34"><path class="pc" d="M44 2L18 18"/><circle class="pu" cx="17" cy="18" r="14"/><circle class="sg" cx="17" cy="18" r="8"/></svg>滑車: 点線の糸の先の変数で輪の大きさが変わり、薬の効き方が変わる(DAGにはない印)</span><span><svg width="30" height="10"><path d="M0 5H30" stroke="var(--s1)" stroke-width="4"/></svg>薬の働きが伝わる道</span><span><svg width="30" height="10"><path d="M0 5H30" stroke="var(--s2)" stroke-width="4" stroke-dasharray="8 4"/></svg>偏りが伝わる道</span>`;

// ---------- 参考文献 ----------
Refs.box(
  [
    ...Array.from({ length: C.stages }, (_, i) => [i, C.stage(i)])
      .filter(([, p]) => p.src)
      .map(([i, p]) => [`第${i + 1}問「${esc(p.t)}」の図と数`, p.src]),
    [
      "説明の参考にした文献",
      [
        ["royston", "目盛りの変数を2つに分けると、偏りが残ること(第2問など)"],
        ["muller", "回帰の式から全員の割合を予測して差をとる方法(標準化)"],
        ["greenland", "交絡がなくても、オッズ比は合わせると変わること(第13問など)"],
        ["knol", "効き方の違いを、差と比の両方で示すこと(第15〜20問)"],
        ["attia", "ふつうのDAGには、効き方の違い(交互作用)が表れないこと(第15〜20問)"],
      ],
    ],
  ],
  "第4問のほかの図と数は、すべて教材用の作りものです。実際の薬や患者さんの数字ではありません。",
);

// ---------- 自己試験 ----------
function selftest() {
  const ng = [],
    ck = (c, t) => {
      if (!c) ng.push(t);
    },
    keep = { ...SC },
    sel = (q) => {
      const e = $("side").querySelector(q);
      if (!e || e.disabled) {
        ng.push(`押せない ${q} 問${G.i + 1}`);
        return;
      }
      e.click();
    },
    click = (i) => sel("#" + i);
  fast = true;
  for (let i = 0; i < C.stages; i++) {
    open(i);
    ck($("go").disabled, "予想の前に流せる");
    sel(`[data-p="${G.dir}"]`);
    if (G.p.imp) click("imp");
    else {
      for (const z of G.sets[0])
        $("sv")
          .querySelector(`[data-n="${z}"]`)
          .dispatchEvent(new MouseEvent("click", { bubbles: true }));
      if (G.Z.length) sel(`[data-k="${G.m.edges.some((e) => e.q || e.g) ? 10 : 0}"]`);
    }
    click("go");
    if (G.p.ask) {
      ck(G.solved && !$("next") && $("bc") && SC[i] == null, `第${i + 1}問 範囲の前に終わる`);
      sel(`[data-r="${C.answer(G.p)}"]`);
      ck($("sc2") && $("pr"), "差と比の表");
    }
    ck(G.solved && G.pts === 100, `第${i + 1}問 満点にならない ${G.pts}`);
    click("rct");
    ck(Math.abs(G.res.obs.d - C.truth(G.res.m)) < G.res.obs.ci * 2.2, `第${i + 1}問 くじ`);
    ck($("side").querySelector(".pt"), "道の一覧");
  }
  open(7);
  sel('[data-p="' + G.dir + '"]');
  click("imp");
  click("go");
  tap("k");
  ck(G.res.Z.length === 1 && $("lb"), "消せない問題のあとに試せない");
  open(1);
  sel('[data-p="1"]');
  tap("a");
  click("go");
  ck(!G.solved && G.last.part, "2つに分けて通ってしまう");
  sel('[data-k="10"]');
  click("go");
  ck(G.solved && G.pts === 90, "分け方の減点 " + G.pts);
  ck($("lb") && $("scb").querySelectorAll("[data-c]").length === 11, "残る偏りの図・区画");
  $("scb").querySelector('[data-c="3"]').click();
  ck($("scb").querySelectorAll(".pt1").length > 20, "区画を選ぶ");
  {
    const w = $("w0");
    w.value = 0;
    w.dispatchEvent(new Event("change"));
    ck(C.direction(G.m).dir === 0 && !$("lb"), "矢印を0にする");
    click("wr");
    ck(G.m === G.p.m, "強さを戻す");
  }
  open(5);
  sel('[data-p="-1"]');
  tap("b");
  sel('[data-k="0"]');
  click("go");
  ck(!G.solved && G.last.why.includes("直線"), "V字を直線で通す");
  open(2);
  sel('[data-p="0"]');
  tap("m");
  click("go");
  ck(!G.last.ok && G.last.why.includes("途中"), "途中の変数");
  open(3);
  G.pred = 1;
  tap("a");
  G.K = 0;
  ui();
  click("go");
  ck($("lit"), "論文の表");
  open(8);
  sel('[data-p="-1"]');
  tap("r");
  sel('[data-k="2"]');
  click("go");
  ck(!$("side").innerHTML.includes("NaN") && G.last.ok && G.pts === 85, "第9問 2つ " + G.pts);
  $("scb").querySelector('[data-c="1"]').click();
  ck($("say") && $("say").textContent.includes("平均"), "区画の説明");
  ck($("or"), "オッズ比の表");
  {
    const w = $("w0");
    w.value = 0;
    w.dispatchEvent(new Event("change"));
    ck(C.direction(G.m).dir === 0, "第9問 矢印を0に");
    click("wr");
  }
  open(11);
  sel('[data-p="-1"]');
  tap("k");
  sel('[data-k="0"]');
  click("go");
  ck(!G.solved && G.last.why.includes("1本の直線"), "V字を回帰で通す");
  open(12);
  sel('[data-p="0"]');
  tap("a");
  sel('[data-k="0"]');
  click("go");
  ck(G.pts === 90 && $("or").open, "第13問 余分な変数 " + G.pts);
  open(10);
  sel('[data-p="1"]');
  tap("m");
  click("go");
  ck(!G.last.ok && G.last.why.includes("途中"), "第11問 途中");
  open(9);
  sel('[data-p="-1"]');
  tap("r");
  sel('[data-k="5"]');
  click("go");
  $("scb").querySelector('[data-c="2"]').click();
  ck($("scb").querySelectorAll(".g1").length === 4, "第10問 区画");
  open(14);
  ck(G.N === 20000, "人数");
  G.pred = -1;
  tap("r");
  G.K = 0;
  ui();
  click("go");
  ck(
    G.solved && !G.rk && G.last.why.includes("決めつけ") && !$("side").textContent.includes(G.p.d.slice(0, 20)),
    "第15問 回帰",
  );
  sel('[data-r="5"]');
  ck(!G.rk && G.rf === 1, "範囲の間違い");
  sel('[data-r="2"]');
  ck(G.pts === 80, "範囲の減点 " + G.pts);
  {
    const w = $("wg");
    w.value = 0;
    w.dispatchEvent(new Event("change"));
    const T = C.truthBy(G.m, "r", G.p.ask.cs);
    ck(T[0].d < 0.05, "効き方の違いを0に");
    click("wr");
  }
  open(15);
  G.pred = -1;
  tap("b");
  ui();
  click("go");
  ck($("scb").textContent.includes("ある人・ない人"), "横軸があり・なし");
  $("scb").querySelector('[data-c="1"]').click();
  ck(/ある人だけ/.test($("say").textContent), "併用ありの区画");
  ck(G.res.adj.cells.length === 2, "併用の区画の数");
  open(0);
  ck(G.N === 2000, "人数が戻らない");
  G.N = 50;
  open(14);
  G.N = 50;
  G.pred = -1;
  tap("r");
  G.K = 10;
  ui();
  click("go");
  sel('[data-r="2"]');
  ck(!$("side").innerHTML.includes("NaN"), "50人の第15問");
  G.p = {};
  G.N = 50;
  open(8);
  G.pred = -1;
  tap("r");
  G.K = 10;
  ui();
  click("go");
  ck($("lost") && !$("side").innerHTML.includes("NaN") && !$("scb").innerHTML.includes("NaN"), "50人の第9問");
  open(4);
  G.pred = -1;
  tap("r");
  tap("w");
  G.K = 10;
  ui();
  ck($("side").textContent.includes("100区画"), "100区画");
  click("go");
  ck(G.res.fin, "50人で流す");
  G.N = 2000;
  for (let i = 0; i < C.stages; i++) {
    open(i);
    const v = view();
    for (const a of v.nodes)
      for (const b of v.nodes)
        if (a.id < b.id)
          ck(
            Math.abs(a.x - b.x) > 2 * HW() + 2 || Math.abs(a.y - b.y) > 2 * HH + 2,
            `第${i + 1}問 板が重なる ${a.name}・${b.name}`,
          );
    for (const e of v.edges)
      if (e.g) {
        const [x, y] = D.edgeGeo(v, e, half).at(0.45);
        for (const n of v.nodes)
          ck(Math.abs(n.x - x) > HW() + 18 || Math.abs(n.y - y) > HH + 18, `第${i + 1}問 滑車が板に重なる ${n.name}`);
      }
  }
  open(3);
  ck($("org").textContent.includes("Luque"), "出典の1行");
  ck($("refs").querySelectorAll("li").length === 6, "参考文献の数");
  ck(document.documentElement.scrollWidth <= innerWidth + 1, "横にはみ出す");
  for (const k of Object.keys(SC)) delete SC[k];
  Object.assign(SC, keep);
  store.set("score", SC);
  fast = false;
  document.title = ng.length ? "selftest NG " + ng.join(" / ") : "selftest OK";
}
open(Math.min(C.stages, Math.max(1, +Q.get("q") || 1)) - 1);
if (Q.get("selftest")) {
  try {
    selftest();
  } catch (e) {
    document.title = "selftest NG 例外 " + e.message + " " + String(e.stack).split("\n")[1];
  }
}
