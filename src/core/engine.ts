import { defaultGameConfig } from "./config";
import { generateSharePaths, getWinningColor } from "./randomWalk";
import { SeededRng } from "./rng";
import {
  GameCommand,
  GameConfig,
  GameEvent,
  GameState,
  Order,
  PlayerId,
  PlayerState,
  SHARE_COLORS,
  SettlementResult,
  ShareColor,
  Trade,
} from "./types";

function createHoldings(startingSharesPerColor: number): Record<ShareColor, number> {
  return SHARE_COLORS.reduce(
    (accumulator, color) => {
      accumulator[color] = startingSharesPerColor;
      return accumulator;
    },
    {} as Record<ShareColor, number>,
  );
}

function appendEvent(state: GameState, event: GameEvent): GameState {
  return {
    ...state,
    events: [...state.events, event],
  };
}

function requirePlayer(state: GameState, playerId: PlayerId): PlayerState {
  const player = state.players[playerId];
  if (!player) {
    throw new Error(`Unknown player: ${playerId}`);
  }

  return player;
}

function withUpdatedPlayer(state: GameState, player: PlayerState): GameState {
  return {
    ...state,
    players: {
      ...state.players,
      [player.id]: player,
    },
  };
}

function getReservedBidNotional(state: GameState, playerId: PlayerId): number {
  return state.openOrders
    .filter((order) => order.playerId === playerId && order.side === "bid")
    .reduce((sum, order) => sum + order.price * order.remainingQuantity, 0);
}

function getReservedAskQuantity(state: GameState, playerId: PlayerId, color: ShareColor): number {
  return state.openOrders
    .filter(
      (order) =>
        order.playerId === playerId &&
        order.side === "ask" &&
        order.color === color,
    )
    .reduce((sum, order) => sum + order.remainingQuantity, 0);
}

function isValidTickPrice(price: number, tickSize: number): boolean {
  const scaled = price / tickSize;
  return Number.isInteger(scaled);
}

function assertPlayerIsCollateralized(state: GameState, playerId: PlayerId): void {
  const player = requirePlayer(state, playerId);

  const reservedBidNotional = getReservedBidNotional(state, playerId);
  if (reservedBidNotional > player.cash) {
    throw new Error(`Open bid orders are under-collateralized for player ${playerId}.`);
  }

  for (const color of SHARE_COLORS) {
    const reservedAskShares = getReservedAskQuantity(state, playerId, color);
    if (reservedAskShares > player.holdings[color]) {
      throw new Error(
        `Open ask orders are under-collateralized for player ${playerId} on ${color}.`,
      );
    }
  }
}

function updateTradeParticipants(
  state: GameState,
  buyerId: PlayerId,
  sellerId: PlayerId,
  color: ShareColor,
  quantity: number,
  price: number,
): GameState {
  const buyer = requirePlayer(state, buyerId);
  const seller = requirePlayer(state, sellerId);
  const notional = quantity * price;

  if (seller.holdings[color] < quantity) {
    throw new Error("Seller does not have enough inventory.");
  }
  if (buyer.cash < notional) {
    throw new Error("Buyer does not have enough cash.");
  }

  const nextBuyer: PlayerState = {
    ...buyer,
    cash: buyer.cash - notional,
    holdings: {
      ...buyer.holdings,
      [color]: buyer.holdings[color] + quantity,
    },
  };

  const nextSeller: PlayerState = {
    ...seller,
    cash: seller.cash + notional,
    holdings: {
      ...seller.holdings,
      [color]: seller.holdings[color] - quantity,
    },
  };

  const nextState = withUpdatedPlayer(withUpdatedPlayer(state, nextBuyer), nextSeller);
  assertPlayerIsCollateralized(nextState, buyerId);
  assertPlayerIsCollateralized(nextState, sellerId);
  return nextState;
}

function settle(state: GameState): SettlementResult {
  const winningColor = getWinningColor(state.shares);
  const players = Object.values(state.players) as PlayerState[];
  const payouts = Object.fromEntries(
    players.map((player) => [
      player.id,
      player.holdings[winningColor] * state.config.winnerPayout,
    ]),
  ) as Record<PlayerId, number>;

  return {
    winningColor,
    payouts,
  };
}

export function createGameState(params?: {
  gameId?: string;
  seed?: number;
  config?: Partial<GameConfig>;
}): GameState {
  const config: GameConfig = {
    ...defaultGameConfig,
    ...params?.config,
  };
  const seed = params?.seed ?? 1;
  const rng = new SeededRng(seed);

  return {
    gameId: params?.gameId ?? "local-game",
    seed,
    config,
    phase: "waiting",
    currentRound: 0,
    roundEndsAtMs: null,
    shares: generateSharePaths(config, rng),
    players: {},
    openOrders: [],
    trades: [],
    events: [],
    settlement: null,
  };
}

export function applyCommand(state: GameState, command: GameCommand): GameState {
  switch (command.type) {
    case "join_player": {
      if (state.phase !== "waiting") {
        throw new Error("Players can only join before the game starts.");
      }
      if (state.players[command.playerId]) {
        throw new Error(`Player already exists: ${command.playerId}`);
      }

      const player: PlayerState = {
        id: command.playerId,
        displayName: command.displayName,
        cash: state.config.startingCash,
        holdings: createHoldings(state.config.startingSharesPerColor),
      };

      return appendEvent(
        {
          ...state,
          players: {
            ...state.players,
            [player.id]: player,
          },
        },
        {
          type: "player_joined",
          timestampMs: Date.now(),
          payload: { playerId: player.id, displayName: player.displayName },
        },
      );
    }

    case "start_round": {
      if (state.phase !== "waiting" && state.phase !== "revealed") {
        throw new Error("Round can only start from waiting or revealed state.");
      }
      if (state.currentRound >= state.config.totalRounds) {
        throw new Error("All rounds have already been played.");
      }

      return appendEvent(
        {
          ...state,
          phase: "trading",
          currentRound: state.currentRound + 1,
          roundEndsAtMs: command.nowMs + state.config.roundDurationSeconds * 1000,
        },
        {
          type: "round_started",
          timestampMs: command.nowMs,
          payload: { round: state.currentRound + 1 },
        },
      );
    }

    case "reveal_round": {
      if (state.phase !== "trading") {
        throw new Error("Round can only be revealed from trading state.");
      }

      const shares = { ...state.shares };
      for (const color of SHARE_COLORS) {
        const share = state.shares[color];
        shares[color] = {
          ...share,
          revealedRounds: Math.min(share.revealedRounds + 1, state.currentRound),
        };
      }

      return appendEvent(
        {
          ...state,
          phase: "revealed",
          roundEndsAtMs: null,
          shares,
        },
        {
          type: "round_revealed",
          timestampMs: command.nowMs,
          payload: { round: state.currentRound },
        },
      );
    }

    case "record_otc_trade": {
      if (state.phase !== "trading") {
        throw new Error("Trades can only be recorded during a live round.");
      }
      if (command.quantity <= 0) {
        throw new Error("Trade quantity must be positive.");
      }
      if (command.price < 0) {
        throw new Error("Trade price cannot be negative.");
      }

      const nextState = updateTradeParticipants(
        state,
        command.buyerId,
        command.sellerId,
        command.color,
        command.quantity,
        command.price,
      );

      const trade: Trade = {
        id: command.tradeId,
        round: state.currentRound,
        color: command.color,
        price: command.price,
        quantity: command.quantity,
        buyerId: command.buyerId,
        sellerId: command.sellerId,
        source: "otc",
        timestampMs: command.nowMs,
      };

      return appendEvent(
        {
          ...nextState,
          trades: [...nextState.trades, trade],
        },
        {
          type: "trade_recorded",
          timestampMs: command.nowMs,
          payload: {
            tradeId: trade.id,
            buyerId: trade.buyerId,
            sellerId: trade.sellerId,
            color: trade.color,
            quantity: trade.quantity,
            price: trade.price,
          },
        },
      );
    }

    case "place_limit_order": {
      if (state.phase !== "trading") {
        throw new Error("Orders can only be placed during a live round.");
      }
      if (command.quantity <= 0) {
        throw new Error("Order quantity must be positive.");
      }
      if (command.price < 0) {
        throw new Error("Order price cannot be negative.");
      }
      if (command.quantity > state.config.maxOrderQuantity) {
        throw new Error(`Order quantity exceeds max of ${state.config.maxOrderQuantity}.`);
      }
      if (!isValidTickPrice(command.price, state.config.priceTickSize)) {
        throw new Error(`Order price must align to tick size ${state.config.priceTickSize}.`);
      }
      requirePlayer(state, command.playerId);
      if (state.openOrders.some((order) => order.id === command.orderId)) {
        throw new Error(`Order already exists: ${command.orderId}`);
      }
      const player = requirePlayer(state, command.playerId);
      if (command.side === "bid") {
        const reservedNotional = getReservedBidNotional(state, command.playerId);
        const incomingNotional = command.price * command.quantity;
        if (reservedNotional + incomingNotional > player.cash) {
          throw new Error("Insufficient available cash after reserving open bid orders.");
        }
      } else {
        const reservedShares = getReservedAskQuantity(state, command.playerId, command.color);
        if (reservedShares + command.quantity > player.holdings[command.color]) {
          throw new Error("Insufficient available inventory after reserving open ask orders.");
        }
      }

      let nextState: GameState = state;
      let incomingOrder: Order = {
        id: command.orderId,
        playerId: command.playerId,
        round: state.currentRound,
        color: command.color,
        side: command.side,
        price: command.price,
        quantity: command.quantity,
        remainingQuantity: command.quantity,
        timestampMs: command.nowMs,
      };

      const sortedOrders = [...state.openOrders].sort((left, right) => left.timestampMs - right.timestampMs);

      for (const restingOrder of sortedOrders) {
        if (incomingOrder.remainingQuantity === 0) {
          break;
        }
        if (restingOrder.playerId === incomingOrder.playerId) {
          continue;
        }
        if (restingOrder.color !== incomingOrder.color) {
          continue;
        }
        if (restingOrder.side === incomingOrder.side) {
          continue;
        }

        const crosses =
          incomingOrder.side === "bid"
            ? incomingOrder.price >= restingOrder.price
            : incomingOrder.price <= restingOrder.price;
        if (!crosses) {
          continue;
        }

        const fillQuantity = Math.min(incomingOrder.remainingQuantity, restingOrder.remainingQuantity);
        const executionPrice = restingOrder.price;
        const buyerId = incomingOrder.side === "bid" ? incomingOrder.playerId : restingOrder.playerId;
        const sellerId = incomingOrder.side === "bid" ? restingOrder.playerId : incomingOrder.playerId;

        const trade: Trade = {
          id: `${command.orderId}-fill-${nextState.trades.length + 1}`,
          round: state.currentRound,
          color: incomingOrder.color,
          price: executionPrice,
          quantity: fillQuantity,
          buyerId,
          sellerId,
          source: "book",
          timestampMs: command.nowMs,
        };
        const preTradeState: GameState = {
          ...nextState,
          openOrders: nextState.openOrders.map((order) =>
            order.id === restingOrder.id
              ? { ...order, remainingQuantity: order.remainingQuantity - fillQuantity }
              : order,
          ),
        };
        nextState = updateTradeParticipants(
          preTradeState,
          buyerId,
          sellerId,
          incomingOrder.color,
          fillQuantity,
          executionPrice,
        );
        nextState = {
          ...nextState,
          trades: [...nextState.trades, trade],
        };
        incomingOrder = {
          ...incomingOrder,
          remainingQuantity: incomingOrder.remainingQuantity - fillQuantity,
        };
      }

      const postMatchOrders = nextState.openOrders.filter((order) => order.remainingQuantity > 0);
      if (incomingOrder.remainingQuantity > 0) {
        postMatchOrders.push(incomingOrder);
      }

      nextState = {
        ...nextState,
        openOrders: postMatchOrders,
      };

      return appendEvent(nextState, {
        type: "order_placed",
        timestampMs: command.nowMs,
        payload: {
          orderId: incomingOrder.id,
          playerId: incomingOrder.playerId,
          side: incomingOrder.side,
          color: incomingOrder.color,
          quantity: incomingOrder.quantity,
          remainingQuantity: incomingOrder.remainingQuantity,
          price: incomingOrder.price,
        },
      });
    }

    case "cancel_order": {
      const order = state.openOrders.find((openOrder) => openOrder.id === command.orderId);
      if (!order) {
        throw new Error(`Unknown order: ${command.orderId}`);
      }
      if (order.playerId !== command.playerId) {
        throw new Error("Only the owner can cancel this order.");
      }

      return appendEvent(
        {
          ...state,
          openOrders: state.openOrders.filter((openOrder) => openOrder.id !== command.orderId),
        },
        {
          type: "order_cancelled",
          timestampMs: command.nowMs,
          payload: {
            orderId: command.orderId,
            playerId: command.playerId,
          },
        },
      );
    }

    case "settle_game": {
      if (state.phase === "settled") {
        return state;
      }
      if (state.currentRound !== state.config.totalRounds || state.phase !== "revealed") {
        throw new Error("Game can only settle after the final round is revealed.");
      }

      const settlement = settle(state);
      const playerStates = Object.values(state.players) as PlayerState[];
      const players = Object.fromEntries(
        playerStates.map((player) => [
          player.id,
          {
            ...player,
            cash: player.cash + settlement.payouts[player.id],
          },
        ]),
      ) as Record<PlayerId, PlayerState>;

      return appendEvent(
        {
          ...state,
          phase: "settled",
          players,
          settlement,
        },
        {
          type: "game_settled",
          timestampMs: command.nowMs,
          payload: {
            winningColor: settlement.winningColor,
            payouts: settlement.payouts,
          },
        },
      );
    }
  }
}
