import { describe, expect, it } from "vitest";
import { applyScore, completionBonus, createScoreState } from "./Scoring";

describe("scoring", () => {
  it("awards points for gameplay events and counts defeated enemies", () => {
    let score = createScoreState();
    score = applyScore(score, "seed");
    score = applyScore(score, "shard");
    score = applyScore(score, "enemy");
    score = applyScore(score, "reward-block");

    expect(score).toEqual({ points: 850, enemiesDefeated: 1 });
  });

  it("does not mutate the previous score state", () => {
    const original = createScoreState();
    const next = applyScore(original, "enemy");

    expect(original).toEqual({ points: 0, enemiesDefeated: 0 });
    expect(next).not.toBe(original);
  });

  it("gives a bounded completion bonus that rewards faster runs", () => {
    expect(completionBonus(30)).toBe(2000);
    expect(completionBonus(120)).toBe(1100);
    expect(completionBonus(999)).toBe(500);
  });
});
