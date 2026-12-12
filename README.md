# Tower of London Task

Browser-native companion to canonical
`T000074-tower-of-london-task`, implemented for the shared `psyflow-web`
runner.

The port preserves the mental minimum-move judgment variant, four practice
problems, 24 scored problems, 2/3/4/5-move conditions, goal-only preview,
self-paced planning response, move-count choice, practice-only feedback,
timings, trigger meanings, outcome fields, and summary metrics. The problem
CSV and SVG/PNG boards are copied directly from the canonical local task.

The web runtime intentionally replaces the local serial trigger driver with
browser events. The notify workflow expects
`TASKBEACON_ORG_DISPATCH_TOKEN` to have access to `TaskBeacon/psyflow-web`
with Contents read/write permission.

## Audit notes (2026-12-13)

The scored shuffle now matches Python Random(random_seed + 100). Four practice problems precede 24 scored problems, or four scored problems in short tests. A planning timeout still permits a choice. Missing planning times and incorrect or missing choice times do not enter their respective means. Empty RT summaries display N/A. The phase field is choice and problem_phase distinguishes practice from scored.

Each trial includes subject_id and run_mode. Instruction and summary screens are excluded. Use the tests in this repository to verify scoring and scheduling.
