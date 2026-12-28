// 図と結果のあいだの行き来(quest・board・scales で共用)
// 携帯の幅では「流す」ボタンが図のずっと下にあるため、流したら図へ戻り、図の下のリンクで解説へ進めるようにする
"use strict";
const FigJump = (() => {
  const CSS =
    ".jp{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;font-size:15px}.jp[hidden]{display:none}.jp a{display:inline-flex;align-items:center;min-height:44px;padding:4px 14px;border:1px solid var(--shu);border-radius:4px;color:var(--shu);font-weight:bold}.jp button{min-height:44px}.jp-to{outline:none;scroll-margin-top:12px}";
  document.head.appendChild(Object.assign(document.createElement("style"), { textContent: CSS }));
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    move = (e) => e.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" });
  // 図へ戻る。動いているあいだに玉が流れ始めないよう、待つ秒数を返す(もう見えていれば動かず 0)
  function toFig(e) {
    const r = e.getBoundingClientRect(),
      H = innerHeight;
    if (r.top >= 0 && (r.bottom <= H || r.top <= H * 0.15)) return 0;
    e.style.scrollMarginTop = "8px";
    move(e);
    return calm() ? 0 : 0.7;
  }
  // 解説へ進む。読み上げソフトやキーボードでも続きから読めるよう、焦点も移す
  function to(e) {
    if (!e) return;
    e.classList.add("jp-to");
    e.tabIndex = -1;
    e.focus({ preventScroll: true });
    move(e);
  }
  // 図の下の欄。同じ内容なら書き換えない(押している途中でリンクが消えないように)
  let was = "",
    f = {};
  function bar(o) {
    const b = document.getElementById("jp"),
      h = !o
        ? ""
        : `<span>${o.text || ""}</span>${o.skip ? `<button type="button">早送り</button>` : ""}${o.link ? `<a href="#">${o.link}</a>` : ""}`;
    f = o || {};
    if (h === was) return;
    was = h;
    b.hidden = !h;
    b.innerHTML = h;
    const a = b.querySelector("a"),
      s = b.querySelector("button");
    if (a)
      a.onclick = (ev) => {
        ev.preventDefault();
        to(f.target());
      };
    if (s) s.onclick = () => f.skip();
  }
  return { toFig, bar };
})();
