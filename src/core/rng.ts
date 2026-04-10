export interface RandomSource {
  next(): number;
}

export class SeededRng implements RandomSource {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  next(): number {
    this.state = (1664525 * this.state + 1013904223) >>> 0;
    return this.state / 0x100000000;
  }
}

export function randomInt(rng: RandomSource, min: number, max: number): number {
  const range = max - min + 1;
  return Math.floor(rng.next() * range) + min;
}
