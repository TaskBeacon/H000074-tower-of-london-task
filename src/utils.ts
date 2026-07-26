import type { ReducedTrialRow } from "psyflow-web";

const CAPACITIES = [3, 2, 1] as const;
const COLORS = new Set(["R", "G", "B"]);

export type MoveLoad = 2 | 3 | 4 | 5;
export type ProblemPhase = "practice" | "scored";

export interface ProblemRow {
  phase: string;
  problem_id: string;
  min_moves: string;
  start_state: string;
  goal_state: string;
}

export interface Problem {
  phase: ProblemPhase;
  problem_id: string;
  min_moves: MoveLoad;
  start_state: string;
  goal_state: string;
}

export interface TrialPlan extends Problem {
  condition: string;
  condition_id: string;
  correct_key: string;
  goal_image: string;
  problem_image: string;
  is_practice: boolean;
  trial_index_in_block: number;
}

function parseState(value: string): string[][] {
  const pegs = String(value)
    .split("|")
    .map((peg) => [...peg]);
  if (pegs.length !== 3) {
    throw new Error(`Tower state must contain three pegs: ${value}`);
  }
  if (pegs.some((peg, index) => peg.length > CAPACITIES[index])) {
    throw new Error(`Tower state exceeds peg capacity: ${value}`);
  }
  const balls = pegs.flat();
  if (
    balls.length !== 3 ||
    new Set(balls).size !== COLORS.size ||
    balls.some((ball) => !COLORS.has(ball))
  ) {
    throw new Error(`Tower state must contain R, G, and B once: ${value}`);
  }
  return pegs;
}

function stateKey(pegs: string[][]): string {
  return pegs.map((peg) => peg.join("")).join("|");
}

function neighbors(value: string): string[] {
  const pegs = parseState(value);
  const result: string[] = [];
  for (let source = 0; source < pegs.length; source += 1) {
    if (!pegs[source].length) continue;
    for (let destination = 0; destination < pegs.length; destination += 1) {
      if (
        source === destination ||
        pegs[destination].length >= CAPACITIES[destination]
      ) {
        continue;
      }
      const moved = pegs.map((peg) => [...peg]);
      moved[destination].push(moved[source].pop()!);
      result.push(stateKey(moved));
    }
  }
  return result;
}

export function distanceAndPathCount(
  start: string,
  goal: string
): { distance: number; pathCount: number } {
  parseState(start);
  parseState(goal);
  const distance = new Map<string, number>([[start, 0]]);
  const pathCount = new Map<string, number>([[start, 1]]);
  const queue = [start];
  for (let index = 0; index < queue.length; index += 1) {
    const state = queue[index];
    for (const neighbor of neighbors(state)) {
      const nextDistance = distance.get(state)! + 1;
      if (!distance.has(neighbor)) {
        distance.set(neighbor, nextDistance);
        pathCount.set(neighbor, pathCount.get(state)!);
        queue.push(neighbor);
      } else if (distance.get(neighbor) === nextDistance) {
        pathCount.set(
          neighbor,
          pathCount.get(neighbor)! + pathCount.get(state)!
        );
      }
    }
  }
  const resultDistance = distance.get(goal);
  if (resultDistance === undefined) {
    throw new Error(`Goal is unreachable from start: ${start} -> ${goal}`);
  }
  return {
    distance: resultDistance,
    pathCount: pathCount.get(goal) ?? 0
  };
}

export function validateProblems(rows: ProblemRow[]): Problem[] {
  const problems = rows.map((row) => {
    const minMoves = Number(row.min_moves);
    if (row.phase !== "practice" && row.phase !== "scored") {
      throw new Error(`Invalid problem phase: ${row.phase}`);
    }
    if (![2, 3, 4, 5].includes(minMoves)) {
      throw new Error(`Invalid move load: ${row.min_moves}`);
    }
    return {
      phase: row.phase as ProblemPhase,
      problem_id: row.problem_id,
      min_moves: minMoves as MoveLoad,
      start_state: row.start_state,
      goal_state: row.goal_state
    };
  });
  if (problems.length !== 28) {
    throw new Error(`Expected 28 Tower problems, found ${problems.length}`);
  }
  if (new Set(problems.map((row) => row.problem_id)).size !== problems.length) {
    throw new Error("Problem IDs must be unique");
  }
  for (const problem of problems) {
    const result = distanceAndPathCount(
      problem.start_state,
      problem.goal_state
    );
    if (result.distance !== problem.min_moves) {
      throw new Error(
        `${problem.problem_id} is labeled ${problem.min_moves} moves but is ${result.distance}`
      );
    }
    if (result.pathCount !== 1) {
      throw new Error(
        `${problem.problem_id} must have one optimal path, found ${result.pathCount}`
      );
    }
  }
  const practice = problems.filter((row) => row.phase === "practice");
  const scored = problems.filter((row) => row.phase === "scored");
  if (
    practice
      .map((row) => row.min_moves)
      .sort((left, right) => left - right)
      .join(",") !== "2,3,4,5"
  ) {
    throw new Error("Practice must contain one problem per move load");
  }
  for (const load of [2, 3, 4, 5] as MoveLoad[]) {
    if (scored.filter((row) => row.min_moves === load).length !== 6) {
      throw new Error(`Scored load ${load} must contain six problems`);
    }
  }
  const stateCounts = new Map<string, number>();
  for (const row of scored) {
    for (const state of [row.start_state, row.goal_state]) {
      stateCounts.set(state, (stateCounts.get(state) ?? 0) + 1);
    }
  }
  if (
    stateCounts.size !== 36 ||
    Math.max(...stateCounts.values()) > 2
  ) {
    throw new Error(
      "Scored problems must cover all 36 legal states at most twice"
    );
  }
  return problems;
}

function seededShuffle<T>(items: T[], seed: number): T[] {
  let state = seed >>> 0;
  const random = () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [
      shuffled[swapIndex],
      shuffled[index]
    ];
  }
  return shuffled;
}

export function plans(
  rows: Problem[],
  options: {
    practice: boolean;
    seed: number;
    scoredPerLoadLimit?: number;
  }
): TrialPlan[] {
  let selected = rows.filter(
    (row) => row.phase === (options.practice ? "practice" : "scored")
  );
  if (options.practice) {
    selected = [...selected].sort(
      (left, right) => left.min_moves - right.min_moves
    );
  } else {
    const limit = Number(options.scoredPerLoadLimit ?? 6);
    selected = ([2, 3, 4, 5] as MoveLoad[]).flatMap((load) =>
      selected.filter((row) => row.min_moves === load).slice(0, limit)
    );
    selected = seededShuffle(selected, options.seed + 100);
  }
  return selected.map((row, index) => {
    const condition = `moves${row.min_moves}`;
    return {
      ...row,
      condition,
      condition_id: condition,
      correct_key: String(row.min_moves),
      goal_image: `assets/problems/${row.problem_id}_goal.png`,
      problem_image: `assets/problems/${row.problem_id}.png`,
      is_practice: options.practice,
      trial_index_in_block: index
    };
  });
}

const truthy = (value: unknown) =>
  value === true || String(value).toLowerCase() === "true";

function mean(rows: ReducedTrialRow[], field: string): number {
  const values = rows
    .map((row) => Number(row[field]))
    .filter(Number.isFinite);
  return values.length
    ? values.reduce((total, value) => total + value, 0) / values.length
    : 0;
}

export function summary(rows: ReducedTrialRow[]) {
  const scored = rows.filter((row) => !truthy(row.is_practice));
  const accuracy = (items: ReducedTrialRow[]) =>
    items.length
      ? items.filter((item) => truthy(item.correct)).length / items.length
      : 0;
  const result: Record<string, number> = {
    accuracy: accuracy(scored),
    planning_rt: mean(scored, "planning_rt"),
    choice_rt: mean(
      scored.filter((row) => truthy(row.correct)),
      "choice_rt"
    )
  };
  for (const load of [2, 3, 4, 5] as MoveLoad[]) {
    result[`moves${load}_accuracy`] = accuracy(
      scored.filter((row) => Number(row.min_moves) === load)
    );
  }
  return result;
}
