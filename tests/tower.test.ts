import { parseCsvRows, type ReducedTrialRow } from "psyflow-web";
import csv from "../assets/problems.csv?raw";
import { plans, summary, validateProblems, type ProblemRow } from "../src/utils";

it("validates all distances and matches desktop order", () => {
  const items = validateProblems(parseCsvRows<ProblemRow>(csv));
  const trials = plans(items,{practice:false,seed:74074});
  expect(trials.slice(0,4).map(t => t.problem_id)).toEqual(["M3_05","M2_05","M5_02","M3_01"]);
});
it("excludes timeouts and incorrect choices from the corresponding means", () => {
  const rows = [{correct:false,choice_rt:.1,planning_rt:1.8},{correct:true,choice_rt:.5,planning_rt:null}] as ReducedTrialRow[];
  expect(summary(rows).planning_rt).toBe(1.8);
  expect(summary(rows).choice_rt).toBe(.5);
  expect(summary(rows.slice(0,1)).choice_rt).toBeNaN();
});
