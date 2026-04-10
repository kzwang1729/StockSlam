import { describe, expect, it } from "vitest";
import { applyCommand, createGameState } from "./engine";
import { SHARE_COLORS } from "./types";

function totalCash(state: ReturnType<typeof createGameState>): number {
  return Object.values(state.players).reduce((sum, player) => sum + player.cash, 0);
}

function totalSharesByColor(state: ReturnType<typeof createGameState>): Record<string, number> {
  const totals = Object.fromEntries(SHARE_COLORS.map((color) => [color, 0])) as Record<string, number>;
  for (const player of Object.values(state.players)) {
    for (const color of SHARE_COLORS) {
      totals[color] += player.holdings[color];
    }
  }
  return totals;
}

function withTwoPlayers() {
  let state = createGameState({ seed: 7 });
  state = applyCommand(state, {
    type: "join_player",
    playerId: "p1",
    displayName: "Player 1",
  });
  state = applyCommand(state, {
    type: "join_player",
    playerId: "p2",
    displayName: "Player 2",
  });
  return state;
}

describe("game engine", () => {
  it("advances rounds and reveals scores", () => {
    let state = withTwoPlayers();
    state = applyCommand(state, { type: "start_round", nowMs: 1000 });
    expect(state.phase).toBe("trading");
    expect(state.currentRound).toBe(1);

    state = applyCommand(state, { type: "reveal_round", nowMs: 1100 });
    expect(state.phase).toBe("revealed");

    for (const color of SHARE_COLORS) {
      expect(state.shares[color].revealedRounds).toBe(1);
    }
  });

  it("records otc trades and updates holdings and cash", () => {
    let state = withTwoPlayers();
    state = applyCommand(state, { type: "start_round", nowMs: 1000 });
    state = applyCommand(state, {
      type: "record_otc_trade",
      nowMs: 1050,
      tradeId: "otc-1",
      buyerId: "p1",
      sellerId: "p2",
      color: "red",
      quantity: 2,
      price: 10,
    });

    expect(state.players.p1.holdings.red).toBe(6);
    expect(state.players.p2.holdings.red).toBe(2);
    expect(state.players.p1.cash).toBe(9980);
    expect(state.players.p2.cash).toBe(10020);
    expect(state.trades).toHaveLength(1);
  });

  it("matches a crossing book order against resting liquidity", () => {
    let state = withTwoPlayers();
    state = applyCommand(state, { type: "start_round", nowMs: 1000 });

    state = applyCommand(state, {
      type: "place_limit_order",
      nowMs: 1010,
      orderId: "ask-1",
      playerId: "p2",
      color: "blue",
      side: "ask",
      quantity: 3,
      price: 20,
    });
    expect(state.openOrders).toHaveLength(1);

    state = applyCommand(state, {
      type: "place_limit_order",
      nowMs: 1020,
      orderId: "bid-1",
      playerId: "p1",
      color: "blue",
      side: "bid",
      quantity: 2,
      price: 21,
    });

    expect(state.trades).toHaveLength(1);
    expect(state.trades[0].source).toBe("book");
    expect(state.trades[0].price).toBe(20);
    expect(state.players.p1.holdings.blue).toBe(6);
    expect(state.players.p2.holdings.blue).toBe(2);
    expect(state.openOrders).toHaveLength(1);
    expect(state.openOrders[0].id).toBe("ask-1");
    expect(state.openOrders[0].remainingQuantity).toBe(1);
  });

  it("rejects bid orders that exceed available cash after reservations", () => {
    let state = withTwoPlayers();
    state = applyCommand(state, { type: "start_round", nowMs: 1000 });

    state = applyCommand(state, {
      type: "place_limit_order",
      nowMs: 1010,
      orderId: "bid-1",
      playerId: "p1",
      color: "green",
      side: "bid",
      quantity: 100,
      price: 99,
    });

    expect(() =>
      applyCommand(state, {
        type: "place_limit_order",
        nowMs: 1020,
        orderId: "bid-2",
        playerId: "p1",
        color: "blue",
        side: "bid",
        quantity: 2,
        price: 60,
      }),
    ).toThrow("Insufficient available cash");
  });

  it("rejects ask orders that exceed available inventory after reservations", () => {
    let state = withTwoPlayers();
    state = applyCommand(state, { type: "start_round", nowMs: 1000 });

    state = applyCommand(state, {
      type: "place_limit_order",
      nowMs: 1010,
      orderId: "ask-1",
      playerId: "p1",
      color: "red",
      side: "ask",
      quantity: 3,
      price: 20,
    });

    expect(() =>
      applyCommand(state, {
        type: "place_limit_order",
        nowMs: 1020,
        orderId: "ask-2",
        playerId: "p1",
        color: "red",
        side: "ask",
        quantity: 2,
        price: 21,
      }),
    ).toThrow("Insufficient available inventory");
  });

  it("rejects prices that do not align to the configured tick size", () => {
    let state = createGameState({
      seed: 7,
      config: { priceTickSize: 5 },
    });
    state = applyCommand(state, {
      type: "join_player",
      playerId: "p1",
      displayName: "Player 1",
    });
    state = applyCommand(state, {
      type: "join_player",
      playerId: "p2",
      displayName: "Player 2",
    });
    state = applyCommand(state, { type: "start_round", nowMs: 1000 });

    expect(() =>
      applyCommand(state, {
        type: "place_limit_order",
        nowMs: 1010,
        orderId: "bad-tick",
        playerId: "p1",
        color: "gray",
        side: "bid",
        quantity: 1,
        price: 12,
      }),
    ).toThrow("tick size");
  });

  it("rejects otc trades that would under-collateralize seller ask orders", () => {
    let state = withTwoPlayers();
    state = applyCommand(state, { type: "start_round", nowMs: 1000 });

    state = applyCommand(state, {
      type: "place_limit_order",
      nowMs: 1010,
      orderId: "ask-locked",
      playerId: "p2",
      color: "red",
      side: "ask",
      quantity: 4,
      price: 30,
    });

    expect(() =>
      applyCommand(state, {
        type: "record_otc_trade",
        nowMs: 1020,
        tradeId: "otc-break-ask-collateral",
        buyerId: "p1",
        sellerId: "p2",
        color: "red",
        quantity: 1,
        price: 10,
      }),
    ).toThrow("under-collateralized");
  });

  it("rejects otc trades that would under-collateralize buyer bid orders", () => {
    let state = withTwoPlayers();
    state = applyCommand(state, { type: "start_round", nowMs: 1000 });

    state = applyCommand(state, {
      type: "place_limit_order",
      nowMs: 1010,
      orderId: "bid-fully-reserved",
      playerId: "p1",
      color: "green",
      side: "bid",
      quantity: 100,
      price: 100,
    });

    expect(() =>
      applyCommand(state, {
        type: "record_otc_trade",
        nowMs: 1020,
        tradeId: "otc-break-bid-collateral",
        buyerId: "p1",
        sellerId: "p2",
        color: "blue",
        quantity: 1,
        price: 10,
      }),
    ).toThrow("under-collateralized");
  });

  it("conserves total cash and shares across otc and book trading", () => {
    let state = withTwoPlayers();
    const initialCash = totalCash(state);
    const initialShares = totalSharesByColor(state);

    state = applyCommand(state, { type: "start_round", nowMs: 1000 });
    state = applyCommand(state, {
      type: "record_otc_trade",
      nowMs: 1010,
      tradeId: "otc-c1",
      buyerId: "p1",
      sellerId: "p2",
      color: "orange",
      quantity: 2,
      price: 13,
    });
    state = applyCommand(state, {
      type: "place_limit_order",
      nowMs: 1020,
      orderId: "ask-c1",
      playerId: "p1",
      color: "blue",
      side: "ask",
      quantity: 2,
      price: 22,
    });
    state = applyCommand(state, {
      type: "place_limit_order",
      nowMs: 1030,
      orderId: "bid-c1",
      playerId: "p2",
      color: "blue",
      side: "bid",
      quantity: 1,
      price: 23,
    });

    expect(totalCash(state)).toBe(initialCash);
    expect(totalSharesByColor(state)).toEqual(initialShares);
  });

  it("changes total cash only by settlement payout", () => {
    let state = withTwoPlayers();
    const initialCash = totalCash(state);

    for (let round = 1; round <= state.config.totalRounds; round += 1) {
      state = applyCommand(state, { type: "start_round", nowMs: 1000 + round * 10 });
      if (round === 1) {
        state = applyCommand(state, {
          type: "record_otc_trade",
          nowMs: 1002,
          tradeId: "otc-cash-check",
          buyerId: "p1",
          sellerId: "p2",
          color: "red",
          quantity: 1,
          price: 25,
        });
      }
      state = applyCommand(state, { type: "reveal_round", nowMs: 1005 + round * 10 });
    }

    const preSettlementCash = totalCash(state);
    expect(preSettlementCash).toBe(initialCash);

    state = applyCommand(state, { type: "settle_game", nowMs: 9999 });
    const payoutTotal = Object.values(state.settlement!.payouts).reduce((sum, amount) => sum + amount, 0);
    expect(totalCash(state)).toBe(initialCash + payoutTotal);
  });

  it("settles winner-takes-all after final reveal", () => {
    let state = withTwoPlayers();

    for (let round = 1; round <= state.config.totalRounds; round += 1) {
      state = applyCommand(state, { type: "start_round", nowMs: 1000 + round * 10 });
      state = applyCommand(state, { type: "reveal_round", nowMs: 1005 + round * 10 });
    }

    state = applyCommand(state, { type: "settle_game", nowMs: 9999 });
    expect(state.phase).toBe("settled");
    expect(state.settlement).not.toBeNull();

    const winningColor = state.settlement!.winningColor;
    const expectedPayout = state.config.startingSharesPerColor * state.config.winnerPayout;
    expect(state.settlement!.payouts.p1).toBe(expectedPayout);
    expect(state.settlement!.payouts.p2).toBe(expectedPayout);
    expect(state.players.p1.cash).toBe(state.config.startingCash + state.settlement!.payouts.p1);
    expect(state.players.p2.cash).toBe(state.config.startingCash + state.settlement!.payouts.p2);
    expect(SHARE_COLORS).toContain(winningColor);
  });
});
