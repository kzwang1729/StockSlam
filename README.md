# StockSlam

Simulation-first scaffold for a multiplayer mock trading game described by Kris Abdelmessih (https://moontowermeta.com/mock-trading/)

## Setup

### Prerequisites

- Node.js `>= 20` (project currently tested on Node `25`)
- npm `>= 10`

### Install dependencies

```bash
npm install
```

## Run commands

- Start the single-player visual simulator (local web app):

```bash
npm run dev
```

- Type-check the code:

```bash
npm run typecheck
```

- Run unit tests:

```bash
npm test
```

- Run tests in watch mode:

```bash
npm run test:watch
```

- Run the sample simulation:

```bash
npm run sim
```

Then open the localhost URL shown by Vite (usually `http://localhost:5173`).

## Current structure

- `src/core/types.ts`: domain types and command definitions
- `src/core/config.ts`: default game configuration
- `src/core/rng.ts`: deterministic seeded RNG
- `src/core/randomWalk.ts`: random walk generation and winner selection
- `src/core/engine.ts`: authoritative command-based game state transitions
- `src/examples/simulateGame.ts`: small local runner for engine smoke testing

## Design principles

- Pure game-state logic first
- Deterministic outcomes from a seed
- No UI concerns inside the engine
- No networking concerns inside the engine
- Commands in, state/events out

## Next engine steps

- Add cash/inventory reservation checks for open orders
- Add stricter price-time priority matching helpers
- Add valuation helpers based on win probability
- Add host/admin controls for round calibration
- Add replay/event-log utilities for multiplayer diagnostics
