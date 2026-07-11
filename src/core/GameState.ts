export type Phase = "title" | "playing" | "paused" | "completed";
export type Stats = {
  seeds: number;
  shards: number;
  damage: number;
  elapsed: number;
};
export type State = { phase: Phase; stats: Stats; finalStats?: Stats };
export type Event =
  | {
      type:
        | "START"
        | "PAUSE"
        | "RESUME"
        | "COMPLETE"
        | "RESTART"
        | "COLLECT_SEED"
        | "COLLECT_SHARD"
        | "DAMAGE";
    }
  | { type: "TICK"; seconds: number };
export const createInitialState = (): State => ({
  phase: "title",
  stats: { seeds: 0, shards: 0, damage: 0, elapsed: 0 },
});
export function reduceGame(s: State, e: Event): State {
  if (e.type === "RESTART")
    return { ...createInitialState(), phase: "playing" };
  if (e.type === "START" && s.phase === "title")
    return { ...s, phase: "playing" };
  if (e.type === "PAUSE" && s.phase === "playing")
    return { ...s, phase: "paused" };
  if (e.type === "RESUME" && s.phase === "paused")
    return { ...s, phase: "playing" };
  if (e.type === "COMPLETE" && s.phase === "playing")
    return { ...s, phase: "completed", finalStats: { ...s.stats } };
  if (s.phase !== "playing") return s;
  const stats = { ...s.stats };
  if (e.type === "TICK") stats.elapsed += e.seconds;
  if (e.type === "COLLECT_SEED") stats.seeds++;
  if (e.type === "COLLECT_SHARD") stats.shards++;
  if (e.type === "DAMAGE") stats.damage++;
  return { ...s, stats };
}
