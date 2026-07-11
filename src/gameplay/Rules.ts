export type Collection = {
  ids: Set<string>;
  seeds: number;
  shards: number;
  portalUnlocked: boolean;
};
export const createCollection = (): Collection => ({
  ids: new Set(),
  seeds: 0,
  shards: 0,
  portalUnlocked: false,
});
export function collect(c: Collection, id: string, type: "seed" | "shard") {
  if (c.ids.has(id)) return c;
  const ids = new Set(c.ids);
  ids.add(id);
  const seeds = c.seeds + (type === "seed" ? 1 : 0),
    shards = c.shards + (type === "shard" ? 1 : 0);
  return { ids, seeds, shards, portalUnlocked: shards >= 3 };
}
export type PlayerRule = {
  vy: number;
  coyote: number;
  buffer: number;
  jumps: number;
};
export function stepPlayer(
  p: PlayerRule,
  o: { dt: number; grounded: boolean; jump: boolean },
) {
  let { vy, coyote, buffer, jumps } = p;
  coyote = o.grounded ? 0.12 : Math.max(0, coyote - o.dt);
  buffer = o.jump ? 0.15 : Math.max(0, buffer - o.dt);
  if (buffer > 0 && coyote > 0) {
    vy = 5.8;
    buffer = 0;
    coyote = 0;
    jumps++;
  } else vy = Math.max(-12, vy - 14 * o.dt);
  return { vy, coyote, buffer, jumps };
}
