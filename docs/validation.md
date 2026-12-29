# What was checked, and what was not

Run `npm test` to repeat the checks marked "test". The studies print their numbers with `node studies/<name>.js`.

## What "valid" means

A set is called valid when it satisfies the constructive back-door criterion of
[van der Zander et al. (2019)](https://arxiv.org/abs/1803.00116), which is equivalent to the adjustment criterion of
[Shpitser et al. (2010)](https://arxiv.org/abs/1203.3515) and is sound and complete for covariate adjustment. This is a
property of the drawn graph. It does not show that the graph is right, and it says nothing about estimation in a finite sample.

## Checks

| What | How | Result |
|---|---|---|
| Adjustment sets (test `dagsim`) | 192 diagrams (12 written, 180 generated), all 3,288 choices of measured variables, compared with an exact calculation | Every set judged valid recovers the true effect; minimal sets match brute force |
| Comparison with DAGitty (`studies/compare-dagitty.mjs`) | 1,000 random diagrams with 4 to 9 variables, run on dagitty.net on 28 December 2026 | The list of minimal adjustment sets was identical in all 1,000 (861 had at least one) |
| Short program in the Zenn article (`studies/short-code.js`) | 4,000 random diagrams, all 47,995 candidate sets | No difference from `src/dagsim.js` |
| Sets of 7 or more variables (test `dagsim`) | Diagrams with 6 to 24 confounders | Found. An earlier version wrongly said "no set works" |
| 95% intervals (test `dagsim`) | 300 simulated samples | 94% contain the truth |
| Study planner (test `dagplan`) | 250 random plans, compared with brute force | Conclusions, both kinds of highlighted arrows, saving and loading all match |
| Continuous variables (test `dagcont`) | Theory for five equal groups, published numbers, simulated intervals | Within the tolerances stated in the test |
| Published examples (test `papers`) | Kidney stones, folate, obesity, COVID-19, salt, prophylactic antibiotics | The judgement of what to adjust for agrees with each paper that gives a diagram. Some numbers differ, because effects in this model add up |

## Study: which drawing mistakes matter? (`studies/drawing-errors.js`)

153 of the teaching diagrams (those with a valid set and no selection node; median 6 variables, 9 arrows). One arrow
was changed at a time, and the first minimal set of the changed diagram was judged in the original one, taken as the truth.
That an added arrow never did harm follows from theory: removing an arrow from a DAG never makes a valid set invalid.

| Change | Cases | Set not valid in the original | No valid set exists |
|---|---|---|---|
| Forget an arrow | 1,206 | 33% | 0% |
| Reverse an arrow | 698 | 37% | 1% |
| Add an arrow, in the right time order | 1,236 | 0% | 8% |

## Study: how many assumptions carry the answer? (`studies/assumptions.js`)

300 random diagrams with 12 variables in a fixed time order: seven before the exposure (one of them, chosen at random,
unmeasured), two between exposure and outcome, one after. Each possible arrow was drawn independently with probability
0.46; exposure to outcome was always drawn. 237 had a valid set. Of a median of 35 erased arrows, a
median of 5 (interquartile range 4 to 7) would have made the adjustment set invalid if they existed. Removing an arrow that was drawn never did (0 of 7,067).

## Limits of these results

- The diagrams were written or generated for teaching. They are not a sample of published studies.
- Only one arrow was changed at a time.
- In these pages variables are yes/no and effects add up.
- Selection by outcome (case-control sampling) is judged for P(y|do(x)) only. Whether an odds ratio could still be
  estimated is not checked.

## Not checked yet

- Whether people learn anything. No study of learners has been done.
- Review by outside epidemiologists, and of the English by a native speaker.
- Real phones, and browsers other than Chromium and Edge.
