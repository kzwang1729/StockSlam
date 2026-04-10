export const SHARE_COLORS = [
  "red",
  "blue",
  "purple",
  "yellow",
  "pink",
  "green",
  "orange",
  "gray",
] as const;

export type ShareColor = (typeof SHARE_COLORS)[number];

export type GamePhase = "waiting" | "trading" | "revealed" | "settled";

export type QuoteSide = "bid" | "ask";

export type PlayerId = string;

export interface GameConfig {
  readonly totalRounds: number;
  readonly roundDurationSeconds: number;
  readonly startingCash: number;
  readonly startingSharesPerColor: number;
  readonly maxOrderQuantity: number;
  readonly priceTickSize: number;
  readonly winnerPayout: number;
  readonly initialScore: number;
  readonly minScore: number;
  readonly maxScore: number;
  readonly perRoundVolatility: number;
}

export interface ShareState {
  readonly color: ShareColor;
  readonly scores: number[];
  readonly revealedRounds: number;
}

export interface PlayerHolding {
  readonly color: ShareColor;
  readonly quantity: number;
}

export interface PlayerState {
  readonly id: PlayerId;
  readonly displayName: string;
  readonly cash: number;
  readonly holdings: Record<ShareColor, number>;
}

export interface Trade {
  readonly id: string;
  readonly round: number;
  readonly color: ShareColor;
  readonly price: number;
  readonly quantity: number;
  readonly buyerId: PlayerId;
  readonly sellerId: PlayerId;
  readonly source: "otc" | "book";
  readonly timestampMs: number;
}

export interface Order {
  readonly id: string;
  readonly playerId: PlayerId;
  readonly round: number;
  readonly color: ShareColor;
  readonly side: QuoteSide;
  readonly price: number;
  readonly quantity: number;
  readonly remainingQuantity: number;
  readonly timestampMs: number;
}

export interface GameEvent {
  readonly type:
    | "player_joined"
    | "round_started"
    | "round_revealed"
    | "order_placed"
    | "order_cancelled"
    | "trade_recorded"
    | "game_settled";
  readonly timestampMs: number;
  readonly payload: Record<string, unknown>;
}

export interface SettlementResult {
  readonly winningColor: ShareColor;
  readonly payouts: Record<PlayerId, number>;
}

export interface GameState {
  readonly gameId: string;
  readonly seed: number;
  readonly config: GameConfig;
  readonly phase: GamePhase;
  readonly currentRound: number;
  readonly roundEndsAtMs: number | null;
  readonly shares: Record<ShareColor, ShareState>;
  readonly players: Record<PlayerId, PlayerState>;
  readonly openOrders: Order[];
  readonly trades: Trade[];
  readonly events: GameEvent[];
  readonly settlement: SettlementResult | null;
}

export type GameCommand =
  | { readonly type: "join_player"; readonly playerId: PlayerId; readonly displayName: string }
  | { readonly type: "start_round"; readonly nowMs: number }
  | { readonly type: "reveal_round"; readonly nowMs: number }
  | {
      readonly type: "record_otc_trade";
      readonly nowMs: number;
      readonly tradeId: string;
      readonly buyerId: PlayerId;
      readonly sellerId: PlayerId;
      readonly color: ShareColor;
      readonly quantity: number;
      readonly price: number;
    }
  | {
      readonly type: "place_limit_order";
      readonly nowMs: number;
      readonly orderId: string;
      readonly playerId: PlayerId;
      readonly color: ShareColor;
      readonly side: QuoteSide;
      readonly quantity: number;
      readonly price: number;
    }
  | {
      readonly type: "cancel_order";
      readonly nowMs: number;
      readonly orderId: string;
      readonly playerId: PlayerId;
    }
  | { readonly type: "settle_game"; readonly nowMs: number };
