# Rubik's Cube solver — make.fun bounty entry

Entry for make.fun's "Build the best Rubik's Cube solver, 6 December 2026"
(rubiks-cube-solver-01-run-20261206). `main.ts` at the repository root is the program the grader runs as
`node /bot/main.ts`:

- `main.ts` — entry point: reads `/input/<id>/cube.txt` (or `$MAKEFUN_INPUT_DIR`), writes
  `/output/<id>/solution.txt` (or `$MAKEFUN_OUTPUT_DIR`).
- `cube.mjs` — the cubie cube model, whole-cube view transforms and cube inversion.
- `solver.mjs` — the solver (below).
- `LICENSE` — MIT.

## How it works

A Kociemba two-phase solver (phase 1 into the subgroup <U, D, R2, F2, L2, B2>, phase 2 inside it), with
coordinate move tables and exact-distance pruning tables generated at startup — no files read, Node standard
library only. Three things take it past a plain two-phase (which stops at its first ≤22-move solution):

1. **It keeps searching.** After the first solution, the length bound tightens and the search continues until
   a fixed node budget is spent, returning the shortest solution reached.
2. **Six views.** Each cube is also solved under the other two subgroup axes (the cube conjugated by whole-cube
   rotations) and as its own inverse — six searches in all; the shortest answer wins.
3. **Self-verification.** Every candidate is replayed on the original cube before being accepted.

All budgets are node counts, never the wall clock, so two executions write byte-identical outputs.

## Measured on this run's kit practice set

| | score (of 1,000,000) | solution lengths | total run time |
|---|---|---|---|
| This entry | **700,906** | 19, 20, 20, 19, 19, 19, 20, 19, 20, 16 (avg 19.1) | ≈ 9.1 s |
| House baseline (two-phase 1.0.0) | 585,405 | 21–22 | ≈ 2 s |

Verified with the kit's own scorer: all 10 practice instances answered (passed = 1), and two executions
produce byte-identical outputs. Repository size ≈ 27 KB of the 1 MiB cap.
