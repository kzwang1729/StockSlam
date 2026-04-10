import { randomInt, RandomSource } from "./rng";
import { GameConfig, SHARE_COLORS, ShareColor, ShareState } from "./types";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function generateSharePaths(
  config: GameConfig,
  rng: RandomSource,
): Record<ShareColor, ShareState> {
  const shares = {} as Record<ShareColor, ShareState>;

  for (const color of SHARE_COLORS) {
    const scores = [config.initialScore];

    for (let round = 1; round <= config.totalRounds; round += 1) {
      const step = randomInt(rng, -config.perRoundVolatility, config.perRoundVolatility);
      const nextScore = clamp(scores[round - 1] + step, config.minScore, config.maxScore);
      scores.push(nextScore);
    }

    shares[color] = {
      color,
      scores,
      revealedRounds: 0,
    };
  }

  return shares;
}

export function getWinningColor(shares: Record<ShareColor, ShareState>): ShareColor {
  const ordered = Object.values(shares).sort((left, right) => {
    const leftScore = left.scores[left.scores.length - 1];
    const rightScore = right.scores[right.scores.length - 1];

    if (rightScore !== leftScore) {
      return rightScore - leftScore;
    }

    return left.color.localeCompare(right.color);
  });

  return ordered[0].color;
}
