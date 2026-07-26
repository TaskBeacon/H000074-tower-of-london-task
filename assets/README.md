# Stimulus Assets

`problems.csv` is the canonical 28-problem schedule. State strings list the
red (`R`), green (`G`), and blue (`B`) balls bottom-to-top on the capacity
3, 2, and 1 pegs, separated by `|`.

`generate_problem_assets.mjs` deterministically renders a goal-only preview
and a paired start/goal board for each problem. Matching PNG files are
browser-rendered copies used by both PsychoPy and the web port. The selected
pairs were independently verified
against the complete 36-state legal graph: shortest distances are 2-5 moves,
every problem has one optimal path, and all legal states occur in the scored
set no more than twice.
