export type ScoreEvent = "seed" | "shard" | "enemy" | "reward-block";

export type ScoreState = {
  points: number;
  enemiesDefeated: number;
};

const POINTS: Record<ScoreEvent, number> = {
  seed: 50,
  shard: 500,
  enemy: 200,
  "reward-block": 100,
};

export const createScoreState = (): ScoreState => ({
  points: 0,
  enemiesDefeated: 0,
});

export function applyScore(state: ScoreState, event: ScoreEvent): ScoreState {
  return {
    points: state.points + POINTS[event],
    enemiesDefeated: state.enemiesDefeated + (event === "enemy" ? 1 : 0),
  };
}

export function completionBonus(elapsedSeconds: number): number {
  return Math.max(500, 2300 - Math.floor(Math.max(0, elapsedSeconds)) * 10);
}
