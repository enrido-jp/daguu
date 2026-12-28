# Contributing

Thank you for helping. One person maintains this project, so replies can take about two weeks.
English and Japanese are both fine. 日本語でもかまいません(下に説明があります)。

## Never post

- Data about real patients, even anonymised
- Unpublished research plans, or anything your employer or a journal has not made public
- Figures or tables copied from papers

## Write a problem

1. Copy a file in `problems/` and rename it: `infer-04-short-name.json` (hidden diagram) or `read-13-short-name.json` (given diagram).
2. Fill it in. The fields are explained in [docs/problem-format.md](docs/problem-format.md). One language is enough; we can translate it.
3. Run `npm run build`. It tells you what is wrong, including whether the answer matches the diagram.
4. Open a pull request, or paste the file into a "New problem" issue if you do not use git.

Your name or handle in `author` is shown with the problem. By contributing you agree to share the problem under CC BY 4.0
and code under MIT.

A good problem has one lesson, a reason a player can work out from the clues, and no real drug names with invented results.

## Report a mistake

Wrong statements about epidemiology matter most. Please say which page, what it says, and what it should say, with a reference if you have one.

## Change the code

Run `npm run format`, `npm run build`, `npm test` and `npm run test:browser` before a pull request. Calculations need a test that compares
them with brute force or a known result. The pages must keep working when opened as local files, without a network connection.

---

## 日本語の説明

**載せないでください:** 実在の患者のデータ(匿名でも)、未発表の研究計画、所属先が公開していない情報、論文から写した図や表。

**問題の書き方:**
1. `problems/` のファイルを1つ写し、`infer-04-短い英語名.json`(隠れた図)か `read-13-短い英語名.json`(図を読む)という名前にします
2. 中身を書きます。日本語だけでもかまいません。項目の説明は [docs/problem-format.md](docs/problem-format.md) にあります
3. `npm run build` を動かすと、書き方の誤りや、答えと図の食い違いを教えてくれます
4. プルリクエストを送るか、「New problem」の書き込みに中身を貼ってください。gitを使わなくても参加できます

`author` に書いた名前(活動名でかまいません)が、問題と一緒に表示されます。問題は CC BY 4.0、プログラムは MIT で公開することに同意したものとします。返事には2週間ほどかかることがあります。
