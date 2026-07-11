import { describe, it, expect } from "vitest";
import { collect, createCollection, stepPlayer } from "./Rules";
describe("rules", () => {
  it("collects ids once and unlocks at three shards", () => {
    let c = createCollection();
    c = collect(c, "a", "seed");
    c = collect(c, "a", "seed");
    c = collect(c, "1", "shard");
    c = collect(c, "2", "shard");
    c = collect(c, "3", "shard");
    expect(c).toMatchObject({ seeds: 1, shards: 3, portalUnlocked: true });
  });
  it("supports coyote jumps and fall clamp", () => {
    const p = stepPlayer(
      { vy: 0, coyote: 0.1, buffer: 0, jumps: 0 },
      { dt: 0.01, grounded: false, jump: true },
    );
    expect(p.vy).toBeGreaterThan(0);
    expect(
      stepPlayer(
        { vy: -11, coyote: 0, buffer: 0, jumps: 0 },
        { dt: 10, grounded: false, jump: false },
      ).vy,
    ).toBe(-12);
  });
});
