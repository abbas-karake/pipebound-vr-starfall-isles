import { describe, it, expect } from "vitest";
import { InputManager, normalizeAxis } from "./InputManager";
describe("input", () => {
  it("normalizes and clears semantic actions", () => {
    expect(normalizeAxis(0.1, 0.1)).toEqual({ x: 0, y: 0 });
    const a = normalizeAxis(1, 1);
    expect(Math.hypot(a.x, a.y)).toBeLessThanOrEqual(1);
    const i = new InputManager();
    i.set("jump", true);
    expect(i.consumePressed("jump")).toBe(true);
    i.clear();
    expect(i.held("jump")).toBe(false);
  });
});
