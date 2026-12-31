import { describe, it, expect } from "vitest";
import {
  SIM_SCENARIOS,
  SIM_TOTAL_SCENARIOS,
  isLocked,
  validateScenario,
  type SimScenario,
} from "@/lib/simulator/scenarios";
import { SimEventBodySchema, sanitizeRef } from "@/lib/simulator/events";

describe("simulator scenarios", () => {
  it("every scenario is internally consistent", () => {
    const problems = SIM_SCENARIOS.flatMap(validateScenario);
    expect(problems).toEqual([]);
  });

  it("scenario ids are unique", () => {
    const ids = SIM_SCENARIOS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has both free and pro scenarios", () => {
    expect(SIM_SCENARIOS.some((s) => s.tier === "free")).toBe(true);
    expect(SIM_SCENARIOS.some((s) => s.tier === "pro")).toBe(true);
    expect(SIM_TOTAL_SCENARIOS).toBe(SIM_SCENARIOS.length);
  });

  it("locks pro scenarios only for users without Pro", () => {
    const pro = SIM_SCENARIOS.find((s) => s.tier === "pro")!;
    const free = SIM_SCENARIOS.find((s) => s.tier === "free")!;
    expect(isLocked(pro, false)).toBe(true);
    expect(isLocked(pro, true)).toBe(false);
    expect(isLocked(free, false)).toBe(false);
  });

  it("validateScenario catches a dangling next and a missing outcome", () => {
    const broken: SimScenario = {
      id: "broken",
      title: "x",
      position: "x",
      tier: "free",
      start: "a",
      steps: {
        a: {
          id: "a",
          prompt: "x",
          options: [
            { id: "o1", text: "x", next: "missing", feedback: "x" },
            { id: "o2", text: "x", feedback: "x" },
          ],
        },
      },
    };
    const problems = validateScenario(broken);
    expect(problems.some((p) => p.includes("next \"missing\""))).toBe(true);
    expect(problems.some((p) => p.includes("without an outcome"))).toBe(true);
  });
});

describe("simulator events", () => {
  const anonId = "123e4567-e89b-42d3-a456-426614174000";

  it("accepts a valid event", () => {
    expect(SimEventBodySchema.safeParse({ type: "offer_view", anonId, ref: "wiki_sim" }).success).toBe(true);
  });

  it("keeps list events compatible and accepts a scenario id on result offers", () => {
    for (const type of ["offer_view", "unlock_click", "checkout_start"] as const) {
      const list = SimEventBodySchema.parse({ type, anonId, ref: "wiki_sim" });
      expect(list.scenarioId).toBeUndefined();
      const result = SimEventBodySchema.parse({
        type, anonId, ref: "wiki_sim", scenarioId: "closed_guard_attack",
      });
      expect(result.scenarioId).toBe("closed_guard_attack");
      expect(result.ref).toBe("wiki_sim");
    }
  });

  it("rejects unknown types and non-uuid ids", () => {
    expect(SimEventBodySchema.safeParse({ type: "hack", anonId }).success).toBe(false);
    expect(SimEventBodySchema.safeParse({ type: "page_view", anonId: "abc" }).success).toBe(false);
  });

  it("rejects refs outside [a-z0-9_]", () => {
    expect(SimEventBodySchema.safeParse({ type: "page_view", anonId, ref: "<script>" }).success).toBe(false);
  });

  it("sanitizeRef keeps safe values and drops the rest", () => {
    expect(sanitizeRef("wiki_sim")).toBe("wiki_sim");
    expect(sanitizeRef("WIKI_SIM")).toBe("wiki_sim");
    expect(sanitizeRef("bad-ref")).toBeUndefined();
    expect(sanitizeRef(null)).toBeUndefined();
  });
});
