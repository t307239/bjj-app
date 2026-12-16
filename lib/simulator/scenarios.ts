/**
 * Sparring Simulator Pro — scenario data.
 *
 * Why: 1 月の検証は「払うかどうか」を最小の形で確かめる。新しい場面は作らず、
 * Wiki のシミュレーターにある5問をそのまま使い、最初の2問を無料、残り3問を Pro にする。
 * 文面は wiki.bjj-app.net/en/sparring-simulator.html から写したもの（12/17 時点）。
 *
 * 形:
 *   - SimScenario.steps は step id → SimStep の辞書。start から辿る。
 *   - SimOption.next があれば次の step へ、なければ outcome で終わる。
 *     いまの5問はすべて1手で終わるが、相手の反応で分かれる局面を後から足せる形にしてある。
 *   - 整合性（next の先がある・終端に outcome がある）は validateScenario() とテストで保証する。
 */

export type SimOutcome = "win" | "draw" | "lose";
export type SimTier = "free" | "pro";

export interface SimOption {
  id: string;
  text: string;
  /** 次の step id。なければこの選択で局面が終わる */
  next?: string;
  /** next がない選択の結果（終端では必須） */
  outcome?: SimOutcome;
  feedback: string;
}

export interface SimStep {
  id: string;
  /** 相手の動き・いまの状況 */
  prompt: string;
  options: SimOption[];
}

export interface SimScenario {
  id: string;
  title: string;
  position: string;
  tier: SimTier;
  start: string;
  steps: Record<string, SimStep>;
}

export const SIM_SCENARIOS: ReadonlyArray<SimScenario> = [
  {
    id: "closed_guard_attack",
    title: "Closed guard: they posture up",
    position: "Closed guard (bottom)",
    tier: "free",
    start: "start",
    steps: {
      start: {
        id: "start",
        prompt: "You're on your back in closed guard. Your opponent is posturing up, trying to pass. They've stacked their weight and broken your grip. Timer: 3 minutes left. Score: tied 0–0.",
        options: [
          {
            id: "triangle_choke",
            text: "Attack a triangle choke — your hips are high and their arm is out",
            outcome: "win",
            feedback: "Perfect read! Their posture created the exact frame you needed. You shoot the triangle, finish with hip angle — tap at 90 seconds. Clean technique wins.",
          },
          {
            id: "hip_bump_sweep",
            text: "Hip bump sweep — get to top position",
            outcome: "win",
            feedback: "Smart move! As they leaned in to post, your hip bump caught them off-balance. 2-point sweep. Now you're in top position with mount.",
          },
          {
            id: "closed_guard",
            text: "Bench press their hips and break their posture",
            outcome: "lose",
            feedback: "They anticipated the push, posted hard, and passed your guard. Lesson: bench press works better as a setup than a standalone move.",
          },
        ],
      },
    },
  },
  {
    id: "half_guard_bottom",
    title: "Half guard: crossface",
    position: "Half guard (bottom)",
    tier: "free",
    start: "start",
    steps: {
      start: {
        id: "start",
        prompt: "You're trapped in bottom half guard. Opponent has crossface, you're getting flattened. They're working to pass to side control. You need to either recover guard or create a sweep. Score: you're down 2 points.",
        options: [
          {
            id: "half_guard",
            text: "Fight for the underhook — try the Old School sweep",
            outcome: "win",
            feedback: "Great instinct! You snuck the deep underhook, they posted wide — classic Old School sweep. 2-point sweep ties the match.",
          },
          {
            id: "deep_half_guard",
            text: "Go to deep half guard and kimura-trap their far arm",
            outcome: "win",
            feedback: "Excellent! The deep half transition caught them off guard. You got to back-take position — 4 points. Now you're winning.",
          },
          {
            id: "half_guard_2",
            text: "Force the Lockdown to stall and neutralize",
            outcome: "draw",
            feedback: "The lockdown worked to prevent the pass, but time ran out before you could sweep. Decision: opponent wins on points. Stalling rarely wins matches.",
          },
        ],
      },
    },
  },
  {
    id: "back_control",
    title: "Back control: they fight the hands",
    position: "Back (attacking)",
    tier: "pro",
    start: "start",
    steps: {
      start: {
        id: "start",
        prompt: "You have back control — both hooks in, seatbelt grip locked. 90 seconds left. This is the most dominant position in BJJ. The opponent is defending hard with a two-on-one grip on your choking arm.",
        options: [
          {
            id: "rear_naked_choke",
            text: "Switch to the rear naked choke — break their grip with a figure-4",
            outcome: "win",
            feedback: "Textbook! You used the figure-4 to break their grip, shim the blade of your arm under the chin — tap at 40 seconds. The most finished submission in BJJ.",
          },
          {
            id: "bow_and_arrow_choke",
            text: "Reach for the bow and arrow choke — more powerful leverage",
            outcome: "win",
            feedback: "Savage choice! You secured the collar, kicked the bottom leg out — absolutely no defense once it's set. Finish in 20 seconds.",
          },
          {
            id: "back_mount",
            text: "Try to roll them to turtle, switch to north-south",
            outcome: "lose",
            feedback: "Risky move — they escaped as you transitioned. You lost back control and ended in a scramble. Never abandon dominant position without a direct submission attempt.",
          },
        ],
      },
    },
  },
  {
    id: "mount_escape",
    title: "Mount: they go high mount",
    position: "Mount (bottom)",
    tier: "pro",
    start: "start",
    steps: {
      start: {
        id: "start",
        prompt: "Opponent has full mount on you. They're high-mount, controlling your arms. 2 minutes left. You're down 4 points. Escape mount for 2 points or get a submission to win.",
        options: [
          {
            id: "mount_escape",
            text: "Bridge and roll — classic upa escape when they reach for your collar",
            outcome: "win",
            feedback: "Perfect timing! They posted to grab your collar — you trapped the arm, bridged explosively and rolled. 2-point reversal now in guard. You escaped!",
          },
          {
            id: "mount_escape_1",
            text: "Elbow-knee escape — shrimp out and recover guard",
            outcome: "win",
            feedback: "Patient and effective. Three shrimps to the side, elbow to knee, you captured half guard then recovered full guard. Solid defensive BJJ.",
          },
          {
            id: "armbar",
            text: "Reach up for their collar — try to armbar from bottom mount",
            outcome: "lose",
            feedback: "Dangerous gamble! They posture-escaped the attempted armbar and now have higher mount with your arms exposed. Some situations call for escape first, attack second.",
          },
        ],
      },
    },
  },
  {
    id: "standing_takedown",
    title: "Standing: first takedown",
    position: "Standing",
    tier: "pro",
    start: "start",
    steps: {
      start: {
        id: "start",
        prompt: "You're standing. Opponent has a collar-and-elbow grip. Competition starts in 3 seconds. First takedown scores 2 points and sets the tone. You need a reliable, low-risk shot.",
        options: [
          {
            id: "double_leg_takedown",
            text: "Level change — blast double leg takedown",
            outcome: "win",
            feedback: "Explosive entry! You penetration stepped before they could sprawl — drove through for 2 points. Aggression and commitment paid off.",
          },
          {
            id: "ankle_pick",
            text: "Ankle pick — hand fights, then snap and pick the ankle",
            outcome: "win",
            feedback: "Crafty! You faked the collar tie, broke their posture forward and grabbed the ankle. Clean sweep takedown. High percentage and low risk — great choice.",
          },
          {
            id: "closed_guard",
            text: "Pull guard immediately — let them come to you",
            outcome: "draw",
            feedback: "Tactical but passive. Guard pull gives your opponent 2 points. You'll have to sweep or submit to win. In competition, pulling guard without a plan often leads to a loss on points.",
          },
        ],
      },
    },
  },
];

/** 有料の案内で「全部で何問」と出す数。無料の問題も含める。 */
export const SIM_TOTAL_SCENARIOS = SIM_SCENARIOS.length;

/** Pro でなければ遊べない局面か */
export function isLocked(scenario: SimScenario, hasPro: boolean): boolean {
  return scenario.tier === "pro" && !hasPro;
}

/**
 * 分岐の整合性を確かめ、問題の一覧を返す（空なら正常）。
 * Why: 局面を手で書き足すので、行き止まりや存在しない next をテストで必ず落とすため。
 */
export function validateScenario(scenario: SimScenario): string[] {
  const problems: string[] = [];
  if (!scenario.steps[scenario.start]) {
    problems.push(`${scenario.id}: start step "${scenario.start}" is missing`);
  }
  for (const step of Object.values(scenario.steps)) {
    if (step.options.length < 2) {
      problems.push(`${scenario.id}/${step.id}: needs at least 2 options`);
    }
    const ids = new Set<string>();
    for (const opt of step.options) {
      if (ids.has(opt.id)) problems.push(`${scenario.id}/${step.id}: duplicate option "${opt.id}"`);
      ids.add(opt.id);
      if (opt.next !== undefined) {
        if (!scenario.steps[opt.next]) {
          problems.push(`${scenario.id}/${step.id}/${opt.id}: next "${opt.next}" is missing`);
        }
        if (opt.outcome !== undefined) {
          problems.push(`${scenario.id}/${step.id}/${opt.id}: has both next and outcome`);
        }
      } else if (opt.outcome === undefined) {
        problems.push(`${scenario.id}/${step.id}/${opt.id}: ends without an outcome`);
      }
    }
  }
  return problems;
}
