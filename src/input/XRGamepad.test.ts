import { describe, expect, it } from "vitest";
import {
  createXRControlState,
  readQuestGamepads,
  stepXRControls,
  type XRGamepadLike,
} from "./XRGamepad";

const pad = (
  options: {
    axes?: number[];
    pressed?: number[];
  } = {},
): XRGamepadLike => ({
  axes: options.axes ?? [0, 0, 0, 0],
  buttons: Array.from({ length: 8 }, (_, index) => ({
    pressed: options.pressed?.includes(index) ?? false,
    value: options.pressed?.includes(index) ? 1 : 0,
  })),
});

describe("Quest gamepad mapping", () => {
  it("maps left thumbstick movement and right A button jump", () => {
    const input = readQuestGamepads(
      pad({ axes: [0, 0, 0.65, -0.8] }),
      pad({ pressed: [4] }),
    );

    expect(input.moveX).toBeCloseTo(0.65);
    expect(input.moveY).toBeCloseTo(-0.8);
    expect(input.jump).toBe(true);
  });

  it("uses right thumbstick for snap direction and both grips for recenter", () => {
    const input = readQuestGamepads(
      pad({ pressed: [1] }),
      pad({ axes: [0, 0, -0.9, 0], pressed: [1] }),
    );

    expect(input.snapAxis).toBe(-0.9);
    expect(input.bothGrips).toBe(true);
  });

  it("fires snap only on threshold edges and recenter after a hold", () => {
    let state = createXRControlState();
    let output = stepXRControls(state, { snapAxis: 0.9, bothGrips: true }, 0.5);
    state = output.state;
    expect(output.snap).toBe(1);
    expect(output.recenter).toBe(false);

    output = stepXRControls(state, { snapAxis: 0.9, bothGrips: true }, 0.55);
    state = output.state;
    expect(output.snap).toBe(0);
    expect(output.recenter).toBe(true);

    output = stepXRControls(state, { snapAxis: 0, bothGrips: false }, 0.1);
    state = output.state;
    output = stepXRControls(state, { snapAxis: -0.9, bothGrips: false }, 0.1);
    expect(output.snap).toBe(-1);
  });

  it("fails safely when controllers are missing", () => {
    expect(readQuestGamepads(undefined, undefined)).toEqual({
      moveX: 0,
      moveY: 0,
      jump: false,
      snapAxis: 0,
      bothGrips: false,
    });
  });
});
