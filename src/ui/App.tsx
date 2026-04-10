import { useEffect, useMemo, useRef, useState } from "react";
import { applyCommand, createGameState, SHARE_COLORS } from "../core";
import type { GameState, ShareColor } from "../core";

const COLOR_MAP: Record<ShareColor, string> = {
  red: "#ff4d5a",
  blue: "#5a6cff",
  purple: "#b267ff",
  yellow: "#f0c94d",
  pink: "#ff7ecf",
  green: "#58d26a",
  orange: "#ff9a3c",
  gray: "#b8bcc7",
};

function buildFreshState(seed: number): GameState {
  let state = createGameState({ seed, gameId: "single-player-room" });
  state = applyCommand(state, {
    type: "join_player",
    playerId: "you",
    displayName: "You",
  });
  return state;
}

function getCurrentScore(state: GameState, color: ShareColor): number {
  return state.shares[color].scores[state.currentRound];
}

export default function App() {
  const [seed, setSeed] = useState(42);
  const [minRoundSeconds, setMinRoundSeconds] = useState(3);
  const [maxRoundSeconds, setMaxRoundSeconds] = useState(7);
  const [isAutoPlay, setIsAutoPlay] = useState(false);
  const [state, setState] = useState<GameState>(() => buildFreshState(42));
  const timeoutRef = useRef<number | null>(null);

  const ranking = useMemo(() => {
    return [...SHARE_COLORS]
      .map((color) => ({
        color,
        score: getCurrentScore(state, color),
      }))
      .sort((left, right) => right.score - left.score);
  }, [state]);

  const revealedRound = state.phase === "waiting" ? 0 : state.currentRound;
  const winner = state.settlement?.winningColor ?? ranking[0]?.color;

  function clearAutoTimer() {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }

  function settleIfFinalRound(nextState: GameState): GameState {
    if (
      nextState.currentRound === nextState.config.totalRounds &&
      nextState.phase === "revealed"
    ) {
      return applyCommand(nextState, {
        type: "settle_game",
        nowMs: Date.now(),
      });
    }
    return nextState;
  }

  function stepRound() {
    setState((previous) => {
      if (previous.phase === "settled") {
        return previous;
      }
      if (previous.currentRound >= previous.config.totalRounds && previous.phase !== "trading") {
        return settleIfFinalRound(previous);
      }

      let next = previous;
      if (next.phase === "waiting" || next.phase === "revealed") {
        next = applyCommand(next, { type: "start_round", nowMs: Date.now() });
      }
      if (next.phase === "trading") {
        next = applyCommand(next, { type: "reveal_round", nowMs: Date.now() });
      }
      return settleIfFinalRound(next);
    });
  }

  function resetGame() {
    clearAutoTimer();
    setIsAutoPlay(false);
    setState(buildFreshState(seed));
  }

  useEffect(() => {
    if (!isAutoPlay || state.phase === "settled") {
      clearAutoTimer();
      return;
    }
    const low = Math.max(1, Math.min(minRoundSeconds, maxRoundSeconds));
    const high = Math.max(low, Math.max(minRoundSeconds, maxRoundSeconds));
    const delay = (Math.floor(Math.random() * (high - low + 1)) + low) * 1000;

    timeoutRef.current = window.setTimeout(() => {
      stepRound();
    }, delay);

    return clearAutoTimer;
  }, [isAutoPlay, state.currentRound, state.phase, minRoundSeconds, maxRoundSeconds]);

  useEffect(() => clearAutoTimer, []);

  return (
    <div className="page">
      <header className="header">
        <h1>StockSlam Single Player Simulation</h1>
        <div className="meta">
          <span>Round {state.currentRound}/{state.config.totalRounds}</span>
          <span>Phase: {state.phase}</span>
          <span>Winner takes ${state.config.winnerPayout}</span>
        </div>
      </header>

      <section className="controls">
        <label>
          Seed
          <input
            type="number"
            value={seed}
            onChange={(event) => setSeed(Number(event.target.value))}
          />
        </label>
        <label>
          Min Round Seconds
          <input
            type="number"
            min={1}
            value={minRoundSeconds}
            onChange={(event) => setMinRoundSeconds(Number(event.target.value))}
          />
        </label>
        <label>
          Max Round Seconds
          <input
            type="number"
            min={1}
            value={maxRoundSeconds}
            onChange={(event) => setMaxRoundSeconds(Number(event.target.value))}
          />
        </label>

        <button onClick={stepRound} disabled={state.phase === "settled"}>
          Advance Round
        </button>
        <button
          onClick={() => setIsAutoPlay((current) => !current)}
          disabled={state.phase === "settled"}
        >
          {isAutoPlay ? "Pause Auto" : "Start Auto"}
        </button>
        <button onClick={resetGame}>Reset</button>
      </section>

      <div className="grid">
        <section className="panel">
          <h2>Leaderboard</h2>
          <table>
            <thead>
              <tr>
                <th>Place</th>
                <th>Share</th>
                <th>Score</th>
              </tr>
            </thead>
            <tbody>
              {ranking.map((item, index) => (
                <tr key={item.color}>
                  <td>{index + 1}</td>
                  <td style={{ color: COLOR_MAP[item.color], textTransform: "uppercase" }}>
                    {item.color}
                  </td>
                  <td>{item.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="summary">
            <div>
              Current leader: <strong style={{ color: COLOR_MAP[winner] }}>{winner.toUpperCase()}</strong>
            </div>
            {state.settlement && (
              <div>
                Settled winner: <strong style={{ color: COLOR_MAP[state.settlement.winningColor] }}>{state.settlement.winningColor.toUpperCase()}</strong>
              </div>
            )}
          </div>
        </section>

        <section className="panel">
          <h2>Price Paths</h2>
          <svg viewBox="0 0 900 320" className="chart">
            {[0, 1, 2, 3, 4].map((row) => (
              <line
                key={row}
                x1="40"
                x2="860"
                y1={40 + row * 60}
                y2={40 + row * 60}
                stroke="#2f3338"
              />
            ))}
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((col) => (
              <line
                key={col}
                x1={40 + col * 82}
                x2={40 + col * 82}
                y1="20"
                y2="280"
                stroke="rgba(255,255,255,0.06)"
              />
            ))}
            {SHARE_COLORS.map((color) => {
              const visible = state.shares[color].scores.slice(0, revealedRound + 1);
              const path = visible
                .map((value, idx) => {
                  const x = 40 + idx * 82;
                  const y = 280 - ((value - 1) / (250 - 1)) * 240;
                  return `${idx === 0 ? "M" : "L"} ${x} ${y}`;
                })
                .join(" ");
              return (
                <path
                  key={color}
                  d={path}
                  fill="none"
                  stroke={COLOR_MAP[color]}
                  strokeWidth={2.5}
                  opacity={0.95}
                />
              );
            })}
          </svg>
          <p className="note">
            Revealed through round {revealedRound}. Auto mode chooses a random delay between your min/max seconds each round.
          </p>
        </section>
      </div>
    </div>
  );
}
