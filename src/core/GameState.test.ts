import { describe, expect, it } from "vitest";
import { createInitialState, reduceGame } from "./GameState";
describe("game state", () => {
  it("runs title through completion and restart", () => {
    let s = reduceGame(createInitialState(), { type: "START" });
    s = reduceGame(s, { type: "TICK", seconds: 4 });
    s = reduceGame(s, { type: "COLLECT_SEED" });
    s = reduceGame(s, { type: "COMPLETE" });
    expect(s.phase).toBe("completed");
    expect(s.finalStats?.seeds).toBe(1);
    expect(reduceGame(s, { type: "RESTART" }).phase).toBe("playing");
  });
});
