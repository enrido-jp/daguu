// 参考文献(dag・board.html・scales.html で共用)。書誌は1か所で管理し、問題の側は [キー, 何を取ったか] だけを持つ
"use strict";
const Refs = (() => {
  const R = {
    charig: [
      "Charig 1986",
      "Charig CR, Webb DR, Payne SR, Wickham JE. Comparison of treatment of renal calculi by open surgery, percutaneous nephrolithotomy, and extracorporeal shockwave lithotripsy. Br Med J (Clin Res Ed). 1986;292:879-882.",
      "https://doi.org/10.1136/bmj.292.6524.879",
    ],
    bonovas: [
      "Bonovas 2023",
      "Bonovas S, Piovani D. Simpson's paradox in clinical research: a cautionary tale. J Clin Med. 2023;12(4):1633.",
      "https://pmc.ncbi.nlm.nih.gov/articles/PMC9960320/",
    ],
    brule: [
      "Brulé 2018",
      "Brulé J. Whittemore: an embedded domain specific language for causal programming. arXiv:1812.11918. 2018(査読前の原稿).",
      "https://arxiv.org/abs/1812.11918",
    ],
    hernan: [
      "Hernán 2002",
      "Hernán MA, Hernández-Díaz S, Werler MM, Mitchell AA. Causal knowledge as a prerequisite for confounding evaluation: an application to birth defects epidemiology. Am J Epidemiol. 2002;155(2):176-184.",
      "https://educa.saludpublica.uchile.cl/espsystem/files/t/asignaturas_bibliografia/4522/archivos/5_Hernan_Hernandez_Causal_Knowledge1.pdf",
    ],
    banack: [
      "Banack 2014",
      "Banack HR, Kaufman JS. The obesity paradox: understanding the effect of obesity on mortality among individuals with cardiovascular disease. Prev Med. 2014;62:96-102.",
      "https://www.jayskaufman.com/uploads/3/0/8/9/30891283/banack__kaufman_obesity_paradox_prev_med_2014.pdf",
    ],
    sperrin: [
      "Sperrin 2016",
      "Sperrin M, Candlish J, Badrick E, Renehan A, Buchan I. Collider bias is only a partial explanation for the obesity paradox. Epidemiology. 2016;27(4):525-530.",
      "https://pmc.ncbi.nlm.nih.gov/articles/PMC4890843",
    ],
    viallon: [
      "Viallon 2016",
      "Viallon V, Dufournet M. Can collider bias fully explain the obesity paradox? arXiv:1612.06547. 2016(査読前の原稿).",
      "https://arxiv.org/abs/1612.06547",
    ],
    luque: [
      "Luque-Fernandez 2019",
      "Luque-Fernandez MA, Schomaker M, Redondo-Sanchez D, Sanchez Perez MJ, Vaidya A, Schnitzer ME. Educational note: Paradoxical collider effect in the analysis of non-communicable disease epidemiological data: a reproducible illustration and web application. Int J Epidemiol. 2019;48(2):640-653.",
      "https://pmc.ncbi.nlm.nih.gov/articles/PMC6469301",
    ],
    greenland: [
      "Greenland 1999",
      "Greenland S, Robins JM, Pearl J. Confounding and collapsibility in causal inference. Stat Sci. 1999;14(1):29-46.",
      "https://doi.org/10.1214/ss/1009211805",
    ],
    muller: [
      "Muller 2014",
      "Muller CJ, MacLehose RF. Estimating predicted probabilities from logistic regression: different methods correspond to different target populations. Int J Epidemiol. 2014;43(3):962-970.",
      "https://pmc.ncbi.nlm.nih.gov/articles/PMC4052139",
    ],
    royston: [
      "Royston 2006",
      "Royston P, Altman DG, Sauerbrei W. Dichotomizing continuous predictors in multiple regression: a bad idea. Stat Med. 2006;25(1):127-141.",
      "https://doi.org/10.1002/sim.2331",
    ],
    knol: [
      "Knol 2012",
      "Knol MJ, VanderWeele TJ. Recommendations for presenting analyses of effect modification and interaction. Int J Epidemiol. 2012;41(2):514-520.",
      "https://pmc.ncbi.nlm.nih.gov/articles/PMC3324457",
    ],
    attia: [
      "Attia 2022",
      "Attia J, Holliday E, Oldmeadow C. A proposal for capturing interaction and effect modification using DAGs. Int J Epidemiol. 2022;51(4):1047-1053.",
      "https://pmc.ncbi.nlm.nih.gov/articles/PMC9365632/",
    ],
    goulooze: [
      "Goulooze 2026",
      "Goulooze SC, Vong C, Hu C, Dumortier T, Mercier F. Causal directed acyclic graphs to mitigate confounding bias in exposure-response analyses. CPT Pharmacometrics Syst Pharmacol. 2026;15(3):e70227.",
      "https://pmc.ncbi.nlm.nih.gov/articles/PMC12962393/",
    ],
    olawore: [
      "Olawore 2025",
      "Olawore O, Stürmer T, Glynn RJ, Lund JL. The healthy user effect in pharmacoepidemiology. Am J Epidemiol. 2025;194(7):2023-2029.",
      "https://doi.org/10.1093/aje/kwae358",
    ],
    wood: [
      "Wood 2018",
      "Wood ME, Lapane KL, van Gelder MMHJ, Rai D, Nordeng HME. Making fair comparisons in pregnancy medication safety studies: an overview of advanced methods for confounding control. Pharmacoepidemiol Drug Saf. 2018;27(2):140-147.",
      "https://pmc.ncbi.nlm.nih.gov/articles/PMC6646901",
    ],
    gatto: [
      "Gatto 2022",
      "Gatto NM, Wang SV, Murk W, Mattox P, Brookhart MA, Bate A, Schneeweiss S, Rassen JA. Visualizations throughout pharmacoepidemiology study planning, implementation, and reporting. Pharmacoepidemiol Drug Saf. 2022;31(11):1140-1152.",
      "https://pmc.ncbi.nlm.nih.gov/articles/PMC9826437/",
    ],
    textor: [
      "Textor 2016",
      "Textor J, van der Zander B, Gilthorpe MS, Liśkiewicz M, Ellison GTH. Robust causal inference using directed acyclic graphs: the R package 'dagitty'. Int J Epidemiol. 2016;45(6):1887-1894.",
      "https://doi.org/10.1093/ije/dyw341",
    ],
  };
  const CSS =
    ".refs{max-width:1240px;margin:0 auto;padding:0 16px 24px}.refs h3{margin-top:12px}.rfl{margin:4px 0;padding-left:20px;font-size:14px;line-height:1.6}.rfl li{margin:6px 0;overflow-wrap:anywhere}.rfl b{font-weight:normal;color:var(--sub);display:block}";
  document.head.appendChild(Object.assign(document.createElement("style"), { textContent: CSS }));
  const A = 'target="_blank" rel="noopener"',
    cite = (k) => `<a href="${R[k][2]}" ${A}>${R[k][0]}</a>`;
  // src: [[キー, 取ったもの], …]
  const list = (src) =>
    `<ul class="rfl">${src.map(([k, w]) => `<li><a href="${R[k][2]}" ${A}>${R[k][1]}</a>${w ? `<b>${w}</b>` : ""}</li>`).join("")}</ul>`;
  // 問題の冒頭に出す1行
  const origin = (p) =>
    `<p class="note" id="org">${p.src ? `この問題の図と数は論文から取りました: ${cite(p.src[0][0])}。くわしくは、ページの最後の<a href="#refs">参考文献</a>にあります。` : "この問題の図と数は教材用の作りもので、特定の論文から取ったものではありません。"}</p>`;
  // 対戦版・DAG盤: 論文から取ったのは因果の形だけ、という断り
  const based = (st) =>
    st.src
      ? `この盤の因果の形は論文を下敷きにしました: ${st.src.map(([k]) => cite(k)).join("、")}。数値と玉の動きは教材用の作りもので、論文の値ではありません。くわしくは、ページの最後の<a href="#refs">参考文献</a>にあります。`
      : "この盤の形と数値は教材用の作りもので、特定の論文から取ったものではありません。";
  // ページの最後の一覧。groups: [[見出し, src], …]
  const box = (groups, note) => {
    document.getElementById("refs").innerHTML =
      `<div class="box"><h2>参考文献</h2>${groups.map(([t, s]) => `<h3>${t}</h3>${list(s)}`).join("")}<p class="note">${note}</p></div>`;
  };
  return { R, cite, list, origin, based, box };
})();
