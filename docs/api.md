# Using the calculations

The files in `src/` work in a browser (`<script src>`) and in Node.js (`require`). They have no dependencies.

```js
const D = require("./src/dagsim.js");

// Older age affects both the drug and recovery.
const m = D.make(
  [
    ["age", "Age", "m", 0, 0], // id, name, role, x, y
    ["x", "Drug", "x", 0, 0],
    ["y", "Recovery", "y", 0, 0],
  ],
  ["age>x:0.4", "age>y:-0.4", "x>y:0.2"], // from>to:effect
);

D.minimalSets(m); // [["age"]]
D.check(m, []).ok; // false: a biasing path is open

const people = D.simulate(m, 10000, 1); // number of people, seed
D.adjust(m, people, []).d; // crude risk difference
D.adjust(m, people, ["age"]).d; // adjusted for age
D.truth(m).d; // 0.2, the true effect
D.toDagitty(m); // text for DAGitty
```

| File | Contents |
|---|---|
| `src/dagsim.js` | Yes/no variables: diagrams, adjustment sets, exact and simulated results, DAGitty code, drawing |
| `src/dagcont.js` | Continuous variables: slopes, splitting into groups, regression |
| `src/dagplan.js` | The study planner without its page: arrows, assumptions, exports |
| `src/dagquest.js` | The rules and scoring of Diagram detective |

Functions meant for use from outside carry a comment in English. Other comments are in Japanese. Until version 1.0, names may change.
