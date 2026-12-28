// DAGの図を、木と竹の部品(ギミック)で描く。board.html 用。図の約束は dagsim.js と同じ
// 変数 = 部品 / 矢印 = 竹の樋 / 合わせる = 出る樋に戸を立てる / 合流点 = 升(ふだんは玉をためて止め、条件づけると傾いて漏れる)
(function (root, f) {
  if (typeof module === "object") module.exports = f(require("./dagsim.js"));
  else root.DagGim = f(root.DagSim);
})(this, function (D) {
  const tw = (s) => [...s].reduce((a, c) => a + (c.charCodeAt(0) < 256 ? 8 : 14), 0);
  const half = (n) => [Math.max(33, tw(n.name) / 2 + 9), 33];
  const f = (v) => v.toFixed(1),
    esc = D.esc;
  // 部品の種類: 図の形だけから決める(正解の手がかりにはしない)
  function kind(m, n) {
    if (n.role !== "m") return n.role;
    const i = m.edges.filter((e) => e.b === n.id).length,
      o = m.edges.filter((e) => e.a === n.id).length;
    return i >= 2 ? "masu" : i === 0 ? "split" : o ? "wing" : "ring";
  }
  const KIND = {
    split: ["分かれ板", "矢印の出発点。玉を左右に分け、下の樋へ送る"],
    wing: ["羽", "上から来た玉の向きを変え、次の樋へ送る"],
    masu: ["升", "樋が2本以上集まる所(合流点)。ふだんは玉をためて止める。戸を立てると傾いて漏れる"],
    ring: ["竹の輪", "ここで行き止まり"],
    x: ["薬の三角", "確かめたいもの。くじで配ると、入る樋が外れて天秤になる"],
    y: ["受け皿", "結果。届いた人を数える"],
    u: ["覆いをした箱", "測っていない変数。中が見えず、戸も立てられない"],
    s: ["関所", "ここを通った人だけが記録に残る"],
  };
  // 升が傾くか: 自分か、その先の変数が条件づけられている
  const tilt = (m, id, C) => C.has(id) || [...D.desc(m, id)].some((d) => C.has(d));
  const stick = (a, b, c, d, w, col) =>
      `<path d="M${f(a)} ${f(b)}L${f(c)} ${f(d)}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`,
    ball = (x, y, c = "#dceef2") =>
      `<circle cx="${f(x)}" cy="${f(y)}" r="4.6" fill="${c}" stroke="#4a5a60" stroke-width="1"/>`;
  function gim(m, n, o) {
    const x = n.x,
      y = n.y - 12,
      k = kind(m, n),
      plug = `<circle cx="${x}" cy="${y}" r="10" fill="#c79a5b" stroke="#7a5634" stroke-width="1.4"/>`;
    if (k === "split")
      return (
        stick(x, y - 12, x - 25, y + 9, 6, "#9c7440") +
        stick(x, y - 12, x + 25, y + 9, 6, "#9c7440") +
        ball(x, y - 19 + 1)
      );
    if (k === "wing") return plug + stick(x - 24, y - 10, x + 24, y + 10, 8, "#2b211c") + ball(x - 11, y - 14);
    if (k === "ring")
      return `<circle cx="${x}" cy="${y}" r="15" fill="none" stroke="#a98f4e" stroke-width="5"/><circle cx="${x}" cy="${y}" r="3.5" fill="#bea050" stroke="#7a5634"/>`;
    if (k === "masu") {
      const t = tilt(m, n.id, o.C);
      return `<g ${t ? `transform="rotate(24 ${x} ${y})"` : ""}><path d="M${x - 25} ${y - 9}V${y + 11}H${x + 25}V${y - 9}" fill="#ecd9ae" stroke="#7a5634" stroke-width="3.5" stroke-linejoin="round"/>${ball(x - 11, y + 4)}${ball(x + (t ? 14 : 2), y + 4)}</g>${t ? ball(x + 30, y + 17) : ""}<circle cx="${x}" cy="${y + 14}" r="3.4" fill="#bea050" stroke="#7a5634"/>`;
    }
    if (k === "x") {
      const T = `<path d="M${x - 7} ${y - 19}L${x + 20} ${y + 13}H${x - 18}Z" fill="#f6eed6" stroke="#a8402c" stroke-width="3" stroke-linejoin="round"/>`;
      return o.rct
        ? stick(x - 28, y + 15, x + 28, y + 15, 5, "#96623a") +
            `<path d="M${x} ${y + 14}l7 8h-14z" fill="#bea050" stroke="#7a5634"/>` +
            T
        : T;
    }
    if (k === "y")
      return (
        `<path d="M${x - 29} ${y - 9}V${y + 12}H${x + 29}V${y - 9}" fill="#d9bd86" stroke="#1f6fae" stroke-width="3.5" stroke-linejoin="round"/>` +
        ball(x - 18, y + 5) +
        ball(x - 7, y + 5) +
        ball(x + 4, y + 5)
      );
    if (k === "s")
      return (
        stick(x - 22, y - 15, x - 22, y + 14, 6, "#5a3d24") +
        stick(x + 22, y - 15, x + 22, y + 14, 6, "#5a3d24") +
        stick(x - 29, y - 14, x + 29, y - 14, 6, "#5a3d24") +
        [-11, 0, 11].map((d) => stick(x + d, y - 10, x + d, y + 12, 2.4, "#5a3d24")).join("")
      );
    return `<path d="M${x - 27} ${y + 14}C${x - 27} ${y - 10} ${x - 14} ${y - 18} ${x} ${y - 18}S${x + 27} ${y - 10} ${x + 27} ${y + 14}q-7 -5 -13.5 0t-13.5 0t-13.5 0t-13.5 0Z" fill="#6b6478" stroke="#3b3546" stroke-width="2"/><path d="M${x - 11} ${y - 9}q-5 9 -4 19M${x + 9} ${y - 10}q6 9 5 20" stroke="#8d86a0" stroke-width="2" fill="none"/>`;
  }
  // opt は dagsim.js の svg と同じ(Z, show, sel, rct, bars)
  function svg(m, opt = {}) {
    const Z = opt.Z || [],
      C = new Set([...Z, ...D.by(m, "s")]),
      P = opt.show ? D.paths(opt.rct ? D.cut(m) : m, Z, 400) : [],
      K = {},
      X = D.X(m);
    for (const q of P)
      if (q.open)
        q.p.slice(1).forEach((n, i) => {
          const [a, b] = q.fwd[i] ? [q.p[i], n] : [n, q.p[i]],
            k = a + ">" + b,
            c = q.causal ? "causal" : "bias";
          K[k] = !K[k] || K[k] === c ? c : "both";
        });
    let o = "",
      top = "";
    for (const e of m.edges) {
      const G = D.edgeGeo(m, e, half),
        key = e.a + ">" + e.b,
        k = K[key] || "",
        p = Array.from({ length: 15 }, (_, i) => G.at(i / 14)),
        d = p.map((a) => a.map(f).join(" ")).join("L"),
        dir = (t) => {
          const [a, b] = G.at(Math.max(0, t - 0.03)),
            [c, h] = G.at(Math.min(1, t + 0.03)),
            l = Math.hypot(c - a, h - b) || 1;
          return [(c - a) / l, (h - b) / l];
        },
        off = opt.rct && e.b === X;
      o += `<g class="e ${k} ${off ? "off" : ""} ${opt.sel === key ? "sel" : ""}" data-e="${esc(key)}"><path class="hitp" d="M${d}"/><path class="g1" d="M${d}"/><path class="g2" d="M${d}"/><path class="g3" d="M${d}"/>`;
      for (const t of [0.24, 0.62]) {
        const [x, y] = G.at(t),
          [c, s] = dir(t);
        o += `<path class="fs" d="M${f(x - s * 6.5)} ${f(y + c * 6.5)}L${f(x + s * 6.5)} ${f(y - c * 6.5)}"/>`;
      }
      if (k) o += `${k === "both" ? `<path class="under" d="M${d}"/>` : ""}<path class="ln" d="M${d}"/>`;
      const [x, y] = p[14],
        [c, s] = dir(0.97);
      o += `<path class="hd" d="M${f(x + 2 * c)} ${f(y + 2 * s)}L${f(x - 13 * c + 8 * s)} ${f(y - 13 * s - 8 * c)}L${f(x - 13 * c - 8 * s)} ${f(y - 13 * s + 8 * c)}Z"/>`;
      const [a, b] = G.at(0.43);
      o += `<circle class="sg" cx="${f(a)}" cy="${f(b)}" r="9.5"/><text class="sgt" x="${f(a)}" y="${f(b + 5)}">${e.w >= 0 ? "+" : "−"}</text></g>`;
      if (C.has(e.a) && !off) {
        const [gx, gy] = G.at(0.13),
          [u, v] = dir(0.13);
        top += `<path class="gate" d="M${f(gx - v * 13)} ${f(gy + u * 13)}L${f(gx + v * 13)} ${f(gy - u * 13)}"/><path class="gate2" d="M${f(gx - v * 11)} ${f(gy + u * 11)}L${f(gx + v * 11)} ${f(gy - u * 11)}"/>`;
      }
    }
    o += top;
    for (const n of m.nodes) {
      const [w, h] = half(n),
        a = Z.includes(n.id),
        py = n.y + 10;
      o += `<g class="n r-${n.role} ${a ? "adj" : ""} ${opt.sel === n.id ? "sel" : ""}" data-n="${esc(n.id)}" tabindex="0" role="button" aria-pressed="${a}" aria-label="${esc(n.name)}(${KIND[kind(m, n)][0]})"><title>${KIND[kind(m, n)].join("。")}</title><rect class="pill" x="${n.x - w}" y="${n.y - h}" width="${2 * w}" height="${2 * h}" rx="7"/>${gim(m, n, { C, rct: opt.rct })}<rect class="fuda" x="${n.x - w + 3}" y="${py}" width="${2 * w - 6}" height="20" rx="3"/><text x="${n.x}" y="${py + 15}">${esc(n.name)}</text>`;
      if (C.has(n.id))
        o += `<rect class="cond" x="${n.x - w - 5}" y="${n.y - h - 5}" width="${2 * w + 10}" height="${2 * h + 10}"/>`;
      if (opt.bars && opt.bars[n.id]) {
        const [p, q] = opt.bars[n.id],
          x0 = n.x - 24,
          by = n.y + h + (C.has(n.id) ? 7 : 1);
        o += `<g class="br"><rect class="bg" x="${x0 - 3}" y="${by}" width="54" height="15" rx="2"/><rect class="b1" x="${x0}" y="${by + 2.5}" width="${f(48 * p)}" height="4"/><rect class="b0" x="${x0}" y="${by + 8.5}" width="${f(48 * q)}" height="4"/></g>`;
      }
      o += "</g>";
    }
    return o;
  }
  const CSS = `.e path{fill:none}.e .hitp{stroke:transparent;stroke-width:24}.e .g1{stroke:#6f5a2f;stroke-width:15}.e .g2{stroke:#d3bf83;stroke-width:11.5}.e .g3{stroke:#b39a58;stroke-width:4;opacity:.55}.e .fs{stroke:#8b7238;stroke-width:2}
.e .hd{fill:#5a4420;stroke:#d3bf83;stroke-width:1}.e.causal .ln,.e.both .ln{stroke:var(--s1);stroke-width:4.5}.e.causal .hd,.e.both .hd{fill:var(--s1)}.e.bias .ln{stroke:var(--s2);stroke-width:4.5;stroke-dasharray:9 5}.e.bias .hd{fill:var(--s2)}.e .under{stroke:var(--s2);stroke-width:10;stroke-dasharray:9 5;opacity:.75}
.e.off{opacity:.16}.e.sel .g1{stroke:var(--ink);stroke-width:18}.sg{fill:#f4e6c4;stroke:#6f5a2f;stroke-width:1.5}.sgt{text-anchor:middle;font:bold 15px sans-serif;fill:#2a211b}
.gate{stroke:#2a1c10;stroke-width:9;stroke-linecap:round}.gate2{stroke:#b5763c;stroke-width:5;stroke-linecap:round}
.n .pill{fill:#f1e0b9;stroke:#a98452;stroke-width:1.2}.n .fuda{fill:#fbf4e2;stroke:#a98452;stroke-width:1}.n text{text-anchor:middle;font-size:14px;fill:#2a211b}.n.r-x .fuda{stroke:var(--shu);stroke-width:2}.n.r-y .fuda{stroke:var(--s1);stroke-width:2}.n.r-u .fuda{stroke-dasharray:4 3}
.n .cond{fill:none;stroke:#2a211b;stroke-width:3}.n.adj .fuda{fill:#2a211b}.n.adj text{fill:#fbf4e2}.n.sel .pill{stroke:#2a211b;stroke-width:4}.n:focus{outline:none}.n:focus-visible .pill{stroke:var(--s1);stroke-width:4}
.br .bg{fill:#fbf4e2;stroke:#a98452;stroke-width:.6}.br .b1{fill:var(--shu)}.br .b0{fill:var(--sub)}`;
  // 探り玉の通り道。道の一覧1本を、点の列にする。止まる所があれば、そこまで
  function track(m, q) {
    const pts = [];
    let end = false;
    for (let i = 0; i < q.p.length - 1 && !end; i++) {
      const a = q.p[i],
        b = q.p[i + 1],
        e = m.edges.find((k) => (q.fwd[i] ? k.a === a && k.b === b : k.a === b && k.b === a)),
        G = D.edgeGeo(m, e, half);
      for (let k = 0; k <= 16; k++) pts.push(G.at(q.fwd[i] ? k / 16 : 1 - k / 16));
      const n = m.nodes.find((k) => k.id === b);
      pts.push([n.x, n.y - 12]);
      if (q.stop === b) end = true;
    }
    const L = [0];
    for (let i = 1; i < pts.length; i++)
      L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return {
      pts,
      L,
      len: L[L.length - 1],
      stopped: end,
      q,
      at(s) {
        s = Math.max(0, Math.min(s, this.len));
        let i = 1;
        while (i < L.length - 1 && L[i] < s) i++;
        const t = (s - L[i - 1]) / (L[i] - L[i - 1] || 1);
        return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
      },
    };
  }
  return { svg, CSS, half, kind, KIND, track, tilt };
});
