import {
  StimBank,
  SubInfo,
  TaskSettings,
  TrialBuilder,
  mountTaskApp,
  next_trial_id,
  parseCsvRows,
  parsePsyflowConfig,
  reset_trial_counter,
  set_trial_context,
  type CompiledTrial,
  type ReducedTrialRow
} from "psyflow-web";
import { runTrial } from "./src/run_trial";
import {
  plans,
  summary,
  validateProblems,
  type Problem,
  type ProblemRow,
  type TrialPlan
} from "./src/utils";

type Settings = TaskSettings & Record<string, unknown>;
const TASK_ID = "H000074-tower-of-london-task";

async function loadText(url: URL, label: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to load ${label}`);
  return response.text();
}

function waitScreen(
  stimBank: StimBank,
  id: string,
  stimId: string,
  index: number,
  values?: (rows: ReducedTrialRow[]) => Record<string, unknown>
): CompiledTrial {
  const trial = new TrialBuilder({
    trial_id: id,
    block_id: id,
    trial_index: index,
    condition: id
  });
  trial.excludeFromReduced();
  const unit = trial.unit(id).addStim(
    values
      ? (_snapshot, runtime) =>
          stimBank.get_and_format(stimId, values(runtime.getReducedRows()))
      : stimBank.get(stimId)
  );
  set_trial_context(unit, {
    trial_id: id,
    phase: id,
    valid_keys: ["space"],
    block_id: id,
    condition_id: id,
    task_factors: { stage: id },
    stim_id: stimId
  });
  unit.waitAndContinue({ keys: ["space"] });
  return trial.build();
}

function compileTrial(
  settings: Settings,
  stimBank: StimBank,
  plan: TrialPlan,
  blockId: string
) {
  const trial = new TrialBuilder({
    trial_id: next_trial_id(),
    block_id: blockId,
    trial_index: plan.trial_index_in_block,
    condition: plan.condition
  });
  runTrial(trial, plan, { settings, stimBank });
  return trial.build();
}

function buildTrials(
  settings: Settings,
  stimBank: StimBank,
  problems: Problem[]
) {
  reset_trial_counter();
  const seed = Number(settings.random_seed ?? 74074);
  const practice = plans(problems, { practice: true, seed });
  const scored = plans(problems, {
    practice: false,
    seed,
    scoredPerLoadLimit: Number(settings.scored_per_load_limit ?? 6)
  });
  const trials = [
    waitScreen(stimBank, "instruction", "instruction", -2),
    ...practice.map((plan) =>
      compileTrial(settings, stimBank, plan, "practice")
    ),
    waitScreen(stimBank, "practice_summary", "practice_summary", -1),
    ...scored.map((plan) => compileTrial(settings, stimBank, plan, "scored"))
  ];
  trials.push(
    waitScreen(stimBank, "good_bye", "good_bye", 9999, (rows) => {
      const result = summary(rows);
      const seconds = (value: number) => Number.isFinite(value) ? value.toFixed(2) + " s" : "N/A";
      const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
      return {
        accuracy: percent(result.accuracy),
        moves2_accuracy: percent(result.moves2_accuracy),
        moves3_accuracy: percent(result.moves3_accuracy),
        moves4_accuracy: percent(result.moves4_accuracy),
        moves5_accuracy: percent(result.moves5_accuracy),
        planning_rt: seconds(result.planning_rt),
        choice_rt: seconds(result.choice_rt)
      };
    })
  );
  return trials;
}

export async function main(root: HTMLElement) {
  const [yamlText, csvText] = await Promise.all([
    loadText(
      new URL("./config/config.yaml", import.meta.url),
      "./config/config.yaml"
    ),
    loadText(
      new URL("./assets/problems.csv", import.meta.url),
      "./assets/problems.csv"
    )
  ]);
  const parsed = parsePsyflowConfig(yamlText, import.meta.url);
  const problems = validateProblems(parseCsvRows<ProblemRow>(csvText));
  const settings = TaskSettings.from_dict(parsed.task_config) as Settings;
  settings.triggers = parsed.trigger_config;
  const stimBank = new StimBank(parsed.stim_config);
  return mountTaskApp({
    root,
    task_id: TASK_ID,
    task_name: "Tower of London Task",
    task_description:
      "Browser companion for canonical T000074 Tower of London task.",
    settings,
    subInfo: new SubInfo(parsed.subform_config),
    stimBank,
    buildTrials: () => buildTrials(settings, stimBank, problems)
  });
}

export default main;
