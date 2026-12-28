# Problem format

One problem is one JSON file in `problems/`. `npm run build` checks it and adds it to the pages.

Texts are written as `{ "en": "...", "ja": "..." }`. One language is enough; the other falls back to it.
The characters `<`, `>`, `` ` `` and `\` are not allowed.

## Fields in every problem

| Field | Meaning |
|---|---|
| `format` | Always `1` |
| `kind` | `"infer"`: the diagram is hidden (Diagram detective). `"read"`: the diagram is shown (The mechanical DAG) |
| `author` | Name or handle shown with the problem |
| `license` | Always `"CC-BY-4.0"` |
| `fictional` | `true` if people, drugs and numbers are made up |
| `sources` | List of `{ "citation": "...", "url": "https://..." }`. Required when `fictional` is `false` |
| `title`, `explanation` | Texts. The explanation appears after the answer |
| `nodes` | 2 to 12 variables, see below |
| `edges` | Arrows: `{ "from": "a", "to": "x", "effect": 0.4 }`. The effect is the change in probability when the cause is present, from -0.95 to 0.95 |
| `expected.minimalSets` | All minimal adjustment sets, by id. `[[]]`: adjust for nothing. `[]`: no set works |

A variable:

| Field | Meaning |
|---|---|
| `id` | `x` for the exposure, `y` for the outcome, otherwise short lower-case letters and digits |
| `name` | Text. Short names read better in the diagram |
| `role` | `exposure`, `outcome`, `measured`, `unmeasured`, or `selection` (only people with this are recorded; `read` only) |
| `x`, `y` | Position in a 720 by 480 picture |
| `stage`, `base` | `infer` only: index into `stages`, and the probability when no cause is present |

## Fields for one kind

| Field | Kind | Meaning |
|---|---|---|
| `hint` | read | Shown on request |
| `question` | infer | What the player must find out |
| `stages` | infer | Names of the time periods, earliest first. Arrows must go to a later stage |
| `clues` | infer | What the player is told. Say how treatment was assigned: records cannot show it |
| `lookups` | infer | How many pairs the player may check, 1 to 9 |

## What the check does

- The diagram has no cycle, and every probability stays between 0.1% and 99.9%.
- `expected.minimalSets` equals what the diagram implies, and each valid set recovers the true effect in an exact calculation.
- The crude difference is either within 1.2 points of the truth or more than 4 points away, so the prediction has a clear answer.

## Tip

If every variable is measured, adjusting for everything before treatment always works and erasing arrows teaches nothing.
A good `infer` problem has at least one unmeasured variable.
