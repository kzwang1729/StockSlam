import { Order, ShareColor } from "./types";

function isBetterBid(left: Order, right: Order): boolean {
  return left.price > right.price || (left.price === right.price && left.timestampMs < right.timestampMs);
}

function isBetterAsk(left: Order, right: Order): boolean {
  return left.price < right.price || (left.price === right.price && left.timestampMs < right.timestampMs);
}

export function sortBook(orders: Order[]): Order[] {
  return [...orders].sort((left, right) => {
    if (left.color !== right.color) {
      return left.color.localeCompare(right.color);
    }
    if (left.side !== right.side) {
      return left.side === "bid" ? -1 : 1;
    }
    if (left.side === "bid") {
      if (left.price !== right.price) {
        return right.price - left.price;
      }
    } else if (left.price !== right.price) {
      return left.price - right.price;
    }
    return left.timestampMs - right.timestampMs;
  });
}

export function bestBidForColor(orders: Order[], color: ShareColor): Order | null {
  const bids = orders.filter((order) => order.color === color && order.side === "bid" && order.remainingQuantity > 0);
  if (bids.length === 0) {
    return null;
  }
  return bids.reduce((best, current) => (isBetterBid(current, best) ? current : best));
}

export function bestAskForColor(orders: Order[], color: ShareColor): Order | null {
  const asks = orders.filter((order) => order.color === color && order.side === "ask" && order.remainingQuantity > 0);
  if (asks.length === 0) {
    return null;
  }
  return asks.reduce((best, current) => (isBetterAsk(current, best) ? current : best));
}
