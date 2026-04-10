import { GameConfig } from "./types";

export const defaultGameConfig: GameConfig = {
  totalRounds: 10,
  roundDurationSeconds: 45,
  startingCash: 10_000,
  startingSharesPerColor: 4,
  maxOrderQuantity: 100,
  priceTickSize: 1,
  winnerPayout: 100,
  initialScore: 100,
  minScore: 1,
  maxScore: 250,
  perRoundVolatility: 22,
};
