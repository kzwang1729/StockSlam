import { PlayerState } from "../core";
import { applyCommand, createGameState, SHARE_COLORS } from "../core";

let state = createGameState({
  gameId: "example-room",
  seed: 42,
});

state = applyCommand(state, {
  type: "join_player",
  playerId: "alice",
  displayName: "Alice",
});

state = applyCommand(state, {
  type: "join_player",
  playerId: "bob",
  displayName: "Bob",
});

for (let round = 1; round <= state.config.totalRounds; round += 1) {
  const nowMs = round * 1_000;

  state = applyCommand(state, {
    type: "start_round",
    nowMs,
  });

  if (round === 1) {
    state = applyCommand(state, {
      type: "record_otc_trade",
      nowMs: nowMs + 50,
      tradeId: "trade-1",
      buyerId: "alice",
      sellerId: "bob",
      color: SHARE_COLORS[0],
      quantity: 2,
      price: 12,
    });
  }

  state = applyCommand(state, {
    type: "reveal_round",
    nowMs: nowMs + 100,
  });
}

state = applyCommand(state, {
  type: "settle_game",
  nowMs: 99_999,
});

console.log(
  JSON.stringify(
    {
      phase: state.phase,
      currentRound: state.currentRound,
      winningColor: state.settlement?.winningColor,
      payouts: state.settlement?.payouts,
      playerCash: Object.fromEntries(
        (Object.values(state.players) as PlayerState[]).map((player) => [player.id, player.cash]),
      ),
    },
    null,
    2,
  ),
);
