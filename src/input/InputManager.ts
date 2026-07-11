export type Action = "jump" | "pause" | "recenter" | "move";
export const normalizeAxis = (x: number, y: number) => {
  const n = Math.hypot(x, y);
  if (n < 0.2) return { x: 0, y: 0 };
  return n > 1 ? { x: x / n, y: y / n } : { x, y };
};
export class InputManager {
  private now = new Set<Action>();
  private down = new Set<Action>();
  private up = new Set<Action>();
  set(a: Action, on: boolean) {
    if (on && !this.now.has(a)) this.down.add(a);
    if (!on && this.now.has(a)) this.up.add(a);
    if (on) this.now.add(a);
    else this.now.delete(a);
  }
  held(a: Action) {
    return this.now.has(a);
  }
  consumePressed(a: Action) {
    const b = this.down.has(a);
    this.down.delete(a);
    return b;
  }
  consumeReleased(a: Action) {
    const b = this.up.has(a);
    this.up.delete(a);
    return b;
  }
  clear() {
    this.now.clear();
    this.down.clear();
    this.up.clear();
  }
}
