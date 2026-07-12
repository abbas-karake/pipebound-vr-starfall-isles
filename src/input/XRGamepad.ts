export type XRButtonLike = { pressed: boolean; value: number };
export type XRGamepadLike = {
  axes: readonly number[];
  buttons: readonly XRButtonLike[];
};

export type QuestInput = {
  moveX: number;
  moveY: number;
  jump: boolean;
  snapAxis: number;
  bothGrips: boolean;
};

const axis = (pad: XRGamepadLike | undefined, index: number) =>
  pad?.axes[index] ?? 0;
const pressed = (pad: XRGamepadLike | undefined, index: number) =>
  pad?.buttons[index]?.pressed ?? false;

export function readQuestGamepads(
  left: XRGamepadLike | undefined,
  right: XRGamepadLike | undefined,
): QuestInput {
  return {
    moveX: axis(left, 2),
    moveY: axis(left, 3),
    jump: pressed(right, 4),
    snapAxis: axis(right, 2),
    bothGrips: pressed(left, 1) && pressed(right, 1),
  };
}

export type XRControlState = {
  snapArmed: boolean;
  gripSeconds: number;
  recenterArmed: boolean;
};

export const createXRControlState = (): XRControlState => ({
  snapArmed: true,
  gripSeconds: 0,
  recenterArmed: true,
});

export function stepXRControls(
  state: XRControlState,
  input: Pick<QuestInput, "snapAxis" | "bothGrips">,
  dt: number,
): { state: XRControlState; snap: -1 | 0 | 1; recenter: boolean } {
  let snap: -1 | 0 | 1 = 0;
  let snapArmed = state.snapArmed;
  if (Math.abs(input.snapAxis) < 0.35) snapArmed = true;
  if (snapArmed && Math.abs(input.snapAxis) > 0.75) {
    snap = input.snapAxis < 0 ? -1 : 1;
    snapArmed = false;
  }

  const gripSeconds = input.bothGrips ? state.gripSeconds + dt : 0;
  let recenterArmed = input.bothGrips ? state.recenterArmed : true;
  const recenter = recenterArmed && gripSeconds >= 1;
  if (recenter) recenterArmed = false;

  return {
    state: { snapArmed, gripSeconds, recenterArmed },
    snap,
    recenter,
  };
}
