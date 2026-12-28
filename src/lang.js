// 日本語と英語のページを行き来するリンク(全ページ共用)。英語ページは i18n/build_en.mjs が X.html から X.en.html を作る
"use strict";
(() => {
  const en = document.documentElement.lang === "en",
    E = (t, a) => Object.assign(document.createElement(t), a);
  const box = E("div", { id: "lang" }),
    a = E("a", {
      textContent: en ? "日本語" : "English",
      lang: en ? "ja" : "en",
      title: en
        ? "日本語に切り替える(遊んでいる途中の盤は最初に戻ります)"
        : "Switch to English (a game in progress starts over)",
    });
  // 今の問題や設定を引き継ぐ
  const query = () => {
    const q = new URLSearchParams(location.search);
    q.delete("selftest");
    try {
      const g = G;
      if (Number.isInteger(g.i)) {
        for (const k of ["q", "r", "p", "lv"]) q.delete(k);
        const k = g.kind === "r" ? "r" : g.kind === "p" ? "p" : "q";
        q.set(k, k === "r" ? g.i : g.i + 1);
        if (k === "r" && g.lv) q.set("lv", g.lv);
      }
    } catch {
      /* 問題のないページ */
    }
    try {
      const o = S.opt;
      for (const k of ["rule", "stage", "mode", "theme", "level", "opp", "noise"])
        if (typeof o[k] === "string") q.set(k, o[k]);
    } catch {
      /* 設定のないページ */
    }
    const s = q.toString();
    return s ? "?" + s : "";
  };
  const href = () => {
    const m = location.pathname.match(/^(.*\/)([^/]*?)(\.en)?(\.html)?$/);
    return m[1] + m[2] + (en ? "" : ".en") + (m[4] || "") + query();
  };
  a.href = href();
  a.addEventListener("click", () => {
    a.href = href();
  });
  document.head.append(
    E("style", {
      textContent:
        "#lang{text-align:right;padding:6px 16px 0;font:15px/1.4 'Segoe UI','Yu Gothic UI',sans-serif}#lang a{display:inline-block;color:inherit;border:1px solid currentColor;border-radius:4px;padding:3px 12px;text-decoration:none}" +
        (en ? "body{font-family:'Segoe UI',system-ui,sans-serif}select{max-width:100%}" : ""),
    }),
  );
  box.append(a);
  document.body.prepend(box);
})();
