# Skills map

OpenSpec covers explore, propose, apply, archive (`/opsx:*`, installed in `.claude/` by `openspec init --tools claude`).

| Step | Skill | Invoke | Model | Why |
|---|---|---|---|---|
| 2 research | research | Skill tool | sonnet | Primary-source research with every claim cited; fits foundation.md's source rule |
| 5 test-first | tdd | Skill tool | from group size (haiku/sonnet/opus) | Red→green loop at public seams; seams are the module interfaces fixed in the Plan PR |
| 6 review | code-review | Skill tool | sonnet if every group is small, else opus | Spec axis reviews the diff against a spec; spec source is `openspec/changes/<topic>/tasks.md`, one verdict per task |
| PR body | pr | Skill tool | — | House PR body template (summary, evidence, merge danger) |
| retrospective | retro | Skill tool | — | Session retrospective, optional after step 9 |

Fixed models: guess check sonnet; merge check sonnet; fix-loop rounds 4-5 one tier above the group's model.
