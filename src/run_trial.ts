import {
  set_trial_context,
  type StimBank,
  type TaskSettings,
  type TrialBuilder,
  type TrialSnapshot
} from "psyflow-web";
import type { TrialPlan } from "./utils";

type Settings = TaskSettings & Record<string, unknown>;

const duration = (settings: Settings, key: string, fallback: number) => {
  const value = Number(settings[key]);
  return Number.isFinite(value) ? value : fallback;
};

const triggerMap = (settings: Settings) => {
  const triggers = settings.triggers as Record<string, unknown>;
  return ((triggers?.map && typeof triggers.map === "object")
    ? triggers.map
    : triggers) as Record<string, number>;
};

const responseOf = (snapshot: TrialSnapshot, unitLabel: string) => {
  const value = snapshot.units[unitLabel]?.response;
  return typeof value === "string" && value ? value : null;
};

const problemAsset = (problemId: string) =>
  new URL(`../assets/problems/${problemId}.png`, import.meta.url).href;

const goalAsset = (problemId: string) =>
  new URL(`../assets/problems/${problemId}_goal.png`, import.meta.url).href;

export function runTrial(
  trial: TrialBuilder,
  plan: TrialPlan,
  options: { settings: Settings; stimBank: StimBank }
) {
  const { settings, stimBank } = options;
  const triggers = triggerMap(settings);
  const keys = (settings.key_list as string[]).filter(key => key !== "space");
  Object.entries({ ...plan, problem_phase: plan.phase, subject_id: settings.subject_id, run_mode: settings.preview_mode === "demo" ? "demo" : "human", phase: "choice" }).forEach(([key, value]) =>
    trial.setTrialState(key, value)
  );

  const context = (
    unit: any,
    phase: string,
    deadline: number,
    keys: string[],
    stimId: string
  ) =>
    set_trial_context(unit, {
      trial_id: trial.trial_id,
      phase,
      deadline_s: deadline,
      valid_keys: keys,
      block_id: trial.block_id,
      condition_id: plan.condition_id,
      task_factors: { ...plan, stage: phase },
      stim_id: stimId
    });

  const fixationDuration = duration(settings, "fixation_duration", 0.5);
  const fixation = trial.unit("fixation").addStim(stimBank.get("fixation"));
  context(fixation, "fixation", fixationDuration, [], "fixation");
  fixation.show({
    duration: fixationDuration,
    onset_trigger: triggers.fixation
  }).to_dict();

  const goalDuration = duration(settings, "goal_preview_duration", 5);
  const goal = trial
    .unit("goal_preview")
    .addStim(
      stimBank.rebuild("goal_board", {
        image: goalAsset(plan.problem_id)
      })
    );
  context(
    goal,
    "goal_preview",
    goalDuration,
    [],
    `${plan.problem_id}_goal`
  );
  goal.show({
    duration: goalDuration,
    onset_trigger: triggers.goal_preview
  }).to_dict();

  const planningWindow = duration(settings, "planning_window", 15);
  const planning = trial
    .unit("planning")
    .addStim(
      stimBank.rebuild("problem_board", {
        image: problemAsset(plan.problem_id)
      })
    )
    .addStim(stimBank.get("planning_prompt"));
  context(
    planning,
    "planning",
    planningWindow,
    ["space"],
    plan.problem_id
  );
  planning.captureResponse({
    keys: ["space"],
    duration: planningWindow,
    onset_trigger: triggers.planning,
    response_trigger: { space: triggers.planning_ready },
    timeout_trigger: triggers.planning_timeout,
    terminate_on_response: true
  }).set_state({
    response_trigger: (s: TrialSnapshot) => responseOf(s, "planning") ? triggers.planning_ready : null,
    timeout_trigger: (s: TrialSnapshot) => responseOf(s, "planning") ? null : triggers.planning_timeout
  }).to_dict();

  const choiceWindow = duration(settings, "choice_window", 5);
  const choice = trial
    .unit("choice")
    .addStim(
      stimBank.rebuild("problem_board", {
        image: problemAsset(plan.problem_id)
      })
    )
    .addStim(stimBank.get("choice_prompt"));
  context(
    choice,
    "choice",
    choiceWindow,
    keys,
    `choice_${plan.problem_id}`
  );
  choice.captureResponse({
    keys: keys,
    correct_keys: [plan.correct_key],
    duration: choiceWindow,
    onset_trigger: triggers.choice,
    response_trigger: {
      "2": triggers.response_2,
      "3": triggers.response_3,
      "4": triggers.response_4,
      "5": triggers.response_5
    },
    timeout_trigger: triggers.choice_timeout,
    terminate_on_response: true
  }).set_state({
    response_trigger: (s: TrialSnapshot) => responseOf(s, "choice") ? triggers["response_" + responseOf(s, "choice")] : null,
    timeout_trigger: (s: TrialSnapshot) => responseOf(s, "choice") ? null : triggers.choice_timeout
  }).to_dict();

  if (plan.is_practice) {
    const feedbackDuration = duration(
      settings,
      "practice_feedback_duration",
      0.75
    );
    const feedback = trial.unit("feedback").addStim((snapshot) => {
      const response = responseOf(snapshot, "choice");
      return stimBank.get(
        response === null
          ? "feedback_timeout"
          : response === plan.correct_key
            ? "feedback_correct"
            : "feedback_incorrect"
      );
    });
    context(
      feedback,
      "feedback",
      feedbackDuration,
      [],
      "practice_feedback"
    );
    feedback.show({
      duration: feedbackDuration,
      onset_trigger: triggers.feedback
    }).to_dict();
  }

  const itiDuration = duration(settings, "iti_duration", 0.75);
  const iti = trial.unit("iti").addStim(stimBank.get("blank"));
  context(iti, "iti", itiDuration, [], "blank");
  iti.show({ duration: itiDuration, onset_trigger: triggers.iti }).to_dict();

  trial.finalize((snapshot, _runtime, helpers) => {
    const planningResponse = responseOf(snapshot, "planning");
    const response = responseOf(snapshot, "choice");
    const correct = response === plan.correct_key;
    helpers.setTrialState("timed_out", response === null);
    helpers.setTrialState("planning_timed_out", planningResponse === null);
    helpers.setTrialState("plan_ready", planningResponse === "space");
    helpers.setTrialState(
      "planning_rt",
      planningResponse ? snapshot.units.planning?.rt ?? null : null
    );
    helpers.setTrialState("response_key", response ?? "");
    helpers.setTrialState("choice_rt", response ? snapshot.units.choice?.rt ?? null : null);
    helpers.setTrialState("response_rt", response ? snapshot.units.choice?.rt ?? null : null);
    helpers.setTrialState("correct", correct);
    helpers.setTrialState(
      "outcome",
      response === null ? "timeout" : correct ? "correct" : "incorrect"
    );
  });
  return trial;
}

export { runTrial as run_trial };
export default runTrial;
