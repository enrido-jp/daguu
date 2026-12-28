// Opens the pages in a real browser.  node test/browser.mjs
//   BROWSER_CHANNEL=msedge  use an installed Edge (or chrome) instead of Playwright's Chromium
//   OUT=folder              keep screenshots and exported files there
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = process.env.OUT || path.join(ROOT, "test-output");
fs.mkdirSync(OUT, { recursive: true });
const url = (f) => pathToFileURL(path.join(ROOT, f)).href;
const failed = [];
const ck = (ok, msg) => ok || failed.push(msg);
const SIZES = [
  { width: 390, height: 844 },
  { width: 1260, height: 900 },
];
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });

async function open(viewport, file) {
  const context = await browser.newContext({ viewport, acceptDownloads: true });
  const page = await context.newPage();
  const errors = [],
    net = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => /^https?:/.test(r.url()) && net.push(r.url()));
  await page.goto(url(file));
  return {
    page,
    close: async (name) => {
      ck(!errors.length, `${name}: ${errors}`);
      ck(!net.length, `${name}: network ${net}`);
      await context.close();
    },
  };
}

// 1. Built-in self-tests of each page, in both languages and at phone and desktop width
for (const f of ["quest", "board", "scales"])
  for (const lang of ["", ".en"])
    for (const v of SIZES) {
      const name = `${f}${lang} ${v.width}px`;
      const { page, close } = await open(v, `${f}${lang}.html`);
      await page.goto(url(`${f}${lang}.html`) + "?selftest=1", { waitUntil: "commit" });
      await page
        .waitForFunction(() => /^(OK|NG|selftest)/.test(document.title), null, { timeout: 180000 })
        .catch(() => {});
      const title = await page.title();
      ck(title.startsWith("selftest OK"), `${name}: ${title}`);
      console.log(name, title);
      await close(name);
    }

// 2. The study planner, from the first question to the exported files
for (const lang of ["", ".en"])
  for (const v of SIZES) {
    const name = `plan${lang} ${v.width}px`;
    const { page: g, close } = await open(v, `plan${lang}.html`);
    const js = (s) => g.evaluate(s);
    const fits = async (at) =>
      ck(await js("document.documentElement.scrollWidth <= innerWidth"), `${name}: overflow at ${at}`);
    for (const [k, t] of Object.entries({
      who: "older people <b>",
      what: "Drug A",
      versus: "Drug B",
      until: "1 year",
      outcome: "Admission",
    }))
      await g.fill(`[data-ask=${k}]`, t);
    ck((await g.innerText("#qq")).includes("older people <b>"), `${name}: question`);
    await fits("question");
    await g.click("button.main");
    ck(
      (await g.inputValue("[data-name=x]")) === "Drug A" && (await g.inputValue("[data-name=y]")) === "Admission",
      `${name}: names from the question`,
    );
    for (const [n, tier, un] of [
      ["Age", "0"],
      ["Income", "0", true],
      ["Lab value", "0"],
      ["Side effect", "2"],
    ]) {
      await g.fill("#an", n);
      await g.selectOption("#at", tier);
      if (un) await g.check("#au");
      await g.click("#add button");
    }
    await g.fill("#an", "Age");
    await g.click("#add button");
    ck((await js("J.nodes.length")) === 6 && (await g.innerText("#msg")), `${name}: duplicate name`);
    await fits("variables");
    // Typing a name and pressing a button straight away must do both
    await g.fill("[data-name=x]", "Drug A2");
    await g.click("[data-step='2'].main");
    await g.waitForTimeout(80);
    ck(await js("S.step === 2 && K.name(J, 'x') === 'Drug A2'"), `${name}: rename and move on`);
    ck((await js("R.Z")) === null && (await g.locator("#sv .blue").count()) > 0, `${name}: no answer at first`);
    await fits("arrows");
    const k = await js("R.useful[0]");
    await g.click("[data-ls=useful]");
    await g.click(`[data-cur='${k}']`);
    await g.click("[data-st=no]");
    ck(
      (await js("R.Z !== null && R.need.length")) === 1 && (await g.locator("#sv .red").count()) === 1,
      `${name}: erasing gives an answer that needs a reason`,
    );
    await g.screenshot({ path: path.join(OUT, `plan${lang}-${v.width}-arrows.png`) });
    await g.selectOption("#wt", "paper");
    await g.fill("#wx", "=1+1 <img src=x>");
    await g.click("#nx");
    await g.waitForTimeout(80);
    ck((await js("R.need.length")) === 0 && (await js("S.cur")) !== k, `${name}: reason kept`);
    await js("go(3)");
    await fits("conclusion");
    await g.screenshot({ path: path.join(OUT, `plan${lang}-${v.width}-conclusion.png`), fullPage: true });
    const files = {};
    for (const t of ["md", "csv", "json", "svg", "png"]) {
      const [d] = await Promise.all([g.waitForEvent("download"), g.click(`[data-out=${t}]`)]);
      const f = path.join(OUT, `export${lang}.${t}`);
      await d.saveAs(f);
      files[t] = fs.readFileSync(f);
    }
    ck(files.md.includes("Drug A2") && !files.md.includes("undefined"), `${name}: document`);
    ck(files.csv.includes("'=1+1"), `${name}: formulas are defused`);
    ck(files.png.subarray(1, 4).toString() === "PNG" && !files.svg.includes("var(--"), `${name}: images`);
    const saved = await js("K.save(J)");
    await g.reload();
    ck((await js("K.save(J)")) === saved, `${name}: kept after reload`);
    for (let i = 0; i < 2; i++) await g.click("#new");
    ck((await js("J.nodes.length")) === 2, `${name}: start over`);
    await g.setInputFiles("#file", path.join(OUT, `export${lang}.json`));
    await g.waitForTimeout(150);
    ck((await js("K.save(J)")) === saved, `${name}: open a work file`);
    await g.click("#ex");
    ck((await js("J.nodes.length")) === 9 && (await js("R.useful.length")) === 1, `${name}: example`);
    await js("(() => { let i = 0; while (!K.add(J, 'A variable with a long name ' + i++, 0)); go(2); upd(); })()");
    await fits("20 variables");
    console.log(name, "walked through");
    await close(name);
  }

// 3. The start page and its links
for (const v of SIZES) {
  const { page, close } = await open(v, "index.html");
  ck(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "index: overflow");
  for (const h of await page.$$eval("a[href$='.html']", (a) => a.map((x) => x.getAttribute("href"))))
    ck(fs.existsSync(path.join(ROOT, h)), `index: missing ${h}`);
  await page.screenshot({ path: path.join(OUT, `index-${v.width}.png`), fullPage: true });
  await close("index");
}
await browser.close();
console.log(failed.length ? "FAILED\n" + failed.join("\n") : "browser tests OK");
process.exit(failed.length ? 1 : 0);
