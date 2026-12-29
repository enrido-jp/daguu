# DAGUU (打偶)

**Draw a causal diagram, let people flow through it, and see what your answer rests on.**

**[Try it in your browser](https://enrido-jp.github.io/daguu/)** | [日本語の説明はこちら](README.ja.md)

DAGUU is a set of small browser tools for learning and planning with causal diagrams (DAGs, directed acyclic
graphs). It runs entirely in your browser, in English and Japanese. Nothing you enter is sent anywhere.

![Study planner](docs/images/plan.png)

## What is inside

| Page | What you do |
|---|---|
| **Study planner** (`plan.en.html`) | Draw your own study. Every arrow the time order allows is present until you rule it out. The planner tells you what to adjust for, which erased arrows the answer depends on, and which arrows are worth checking. Export a document, a table of reasons, a picture or DAGitty code. |
| **Diagram detective** (`quest.en.html`) | Work out a hidden diagram from clues and a limited number of checks in the records, then see the same people with and without the drug. |
| **The mechanical DAG** (`board.en.html`) | Twelve puzzles on confounders, mediators, colliders and selection, drawn as wooden machinery, plus a free drawing mode. |
| **The DAG with scales** (`scales.en.html`) | Twenty puzzles with continuous variables: what remains when age is split into two groups, and when effects differ between people. |

## Try it

Open <https://enrido-jp.github.io/daguu/>. There is nothing to install.

To use it offline, download or clone the repository and open `index.html`.

## What "valid" means here

- **Valid adjustment set:** a set Z of variables with P(y|do(x)) = Σz P(y|x,z)P(z) in every distribution consistent with
  the drawn diagram ([van der Zander et al. 2019](https://arxiv.org/abs/1803.00116)). DAGUU checks an equivalent
  graphical condition, the constructive back-door criterion.
- **"An answer":** at least one valid adjustment set exists among the measured variables. Without one, the effect may
  still be identifiable in other ways, such as the front-door criterion or an instrument.
- **"The answer breaks":** the chosen adjustment set is no longer valid.

All of these are properties of the graph, **given that the drawn diagram is right**. They do not say that the diagram is
right, or that estimation will work in a finite sample (positivity, model misspecification, measurement error).

## Why erased arrows matter

Leaving out an arrow is a strong assumption: no direct effect at all. If a diagram has the right time order and contains
every arrow of the true one, any adjustment set valid in it is also valid in the truth. A diagram with a missing arrow
has no such guarantee.

In 153 teaching diagrams, leaving out one arrow gave an adjustment set that was not valid in the original diagram 33% of
the time. Adding one never did, although 8% were left with no valid set. So the planner starts from every arrow the time
order allows, and asks first for the reasons the current adjustment set depends on. The scripts are in
[`studies/`](studies); the limits of this result are in [docs/validation.md](docs/validation.md).

## How it relates to other tools

| Tool | Use it when |
|---|---|
| [DAGitty](https://dagitty.net/) | You need full analysis of a diagram: testable implications, instruments, equivalent models. Use it to double-check DAGUU. |
| [Causion](https://pedermisager.org/blog/causion-dag-simulator/) | You want to change a value and watch the change travel through a diagram. |
| [daggle](https://pmc.ncbi.nlm.nih.gov/articles/PMC10555701) | You want many random diagrams for practising adjustment sets. |
| [DAGWOOD](https://arxiv.org/abs/2004.04251) | You want the assumptions hidden in a diagram, including reversed arrows and unmeasured causes, laid out as alternative DAGs (demonstration package in R). The planner uses the same idea. |

DAGUU's aim is to join these steps in one place: draw, predict, simulate, compare with the truth, and write down why.

## Contribute a problem

The best way to help is to write a problem from your own field. A problem is one JSON file with a diagram, a few
clues and an explanation. The answer is checked automatically. See [CONTRIBUTING.md](CONTRIBUTING.md) and
[docs/problem-format.md](docs/problem-format.md).

## Limits

- It covers the total effect of one exposure on one outcome. Time-varying treatment, direct effects, instruments and
  survival time are not covered.
- It does not directly handle studies that select people by outcome, such as case-control studies. If you draw that
  selection as a selection node in the free drawing mode of the mechanical DAG, DAGUU reports no valid adjustment set,
  because it checks P(y|do(x)), not the odds ratio. If selection depends only on the outcome and the adjustment
  variables, the odds ratio within levels of those variables is the same as in the source population. You can then draw
  the source population without the selection node to consider what to adjust for. This does not work if selection also
  depends on the exposure.
- In the yes/no pages, effects add up on the risk scale. Real data are not that simple.
- The planner tests assumptions one at a time. It cannot tell you that a variable is missing or that the time order is wrong.
- People, drugs and numbers are made up unless a source is shown. This is not medical advice.
- The content was checked by the author, a pharmacist with a PhD in pharmacy. It has not yet been reviewed by an outside
  epidemiologist, nor the English by a native speaker. Corrections are very welcome.

More in [docs/validation.md](docs/validation.md). To use the calculations in your own page or in Node.js, see [docs/api.md](docs/api.md).

## Development

```
npm install            # formatter, parser and browser for the tests; the pages themselves need nothing
npm run build          # problems/*.json -> src/problems.js, and the English pages
npm test               # calculations
npm run test:browser   # pages (first time: npx playwright install chromium)
npm run check          # built files and formatting are up to date
```

Edit the Japanese originals (`*.html`, `src/**`) and `i18n/en.json`. Never edit `*.en.html`, `src/en/` or `src/problems.js`.

## Use of AI

The code, the texts and the English translation were written with Claude Code (Anthropic), directed by the author.
The calculations are checked by automated tests against brute-force enumeration. For 1,000 randomly generated diagrams,
the list of minimal adjustment sets was identical to DAGitty's (December 2026).

## Licence and citation

Code: [MIT](LICENSE). Problems, texts and pictures: [CC BY 4.0](LICENSE-content.md). The names are not licensed.
To cite DAGUU, use [doi:10.5281/zenodo.25722426](https://doi.org/10.5281/zenodo.25722426), which always leads to the latest version, or see
[CITATION.cff](CITATION.cff). Each version also has its own DOI on Zenodo.

## Contact

DAGUU is made by enrido (円理堂), a pharmacist with a PhD in pharmacy. Please use GitHub Issues for mistakes and new problems. If you do not use GitHub, or would rather not write in public, email info@enrido.jp. Please do not send patient information or unpublished study plans.

This is a personal project and is not connected with the author's employer.
