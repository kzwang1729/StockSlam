import React, { useMemo, useState } from "react";

type ShareColor =
  | "Red"
  | "Blue"
  | "Purple"
  | "Yellow"
  | "Pink"
  | "Green"
  | "Orange"
  | "Gray";

type ShareState = {
  name: ShareColor;
  score: number;
  rank: number;
  history: number[];
  bid: number;
  ask: number;
  position: number;
};

const palette: Record<ShareColor, string> = {
  Red: "#ff4d5a",
  Blue: "#5a6cff",
  Purple: "#b267ff",
  Yellow: "#f0c94d",
  Pink: "#ff7ecf",
  Green: "#58d26a",
  Orange: "#ff9a3c",
  Gray: "#b8bcc7",
};

const seedShares: ShareState[] = [
  { name: "Red", score: 84, rank: 8, history: [100, 102, 101, 100, 100, 100, 40, 68, 75, 84], bid: 11, ask: 15, position: 4 },
  { name: "Blue", score: 121, rank: 5, history: [100, 118, 130, 145, 138, 136, 150, 151, 134, 121], bid: 18, ask: 23, position: 4 },
  { name: "Purple", score: 175, rank: 1, history: [100, 101, 115, 128, 124, 126, 155, 175, 175, 175], bid: 61, ask: 68, position: 4 },
  { name: "Yellow", score: 32, rank: 7, history: [100, 84, 70, 70, 53, 32, 32, 32, 32, 32], bid: 2, ask: 5, position: 4 },
  { name: "Pink", score: 145, rank: 4, history: [100, 100, 100, 118, 120, 125, 130, 145, 145, 145], bid: 28, ask: 34, position: 4 },
  { name: "Green", score: 148, rank: 3, history: [100, 100, 100, 126, 121, 121, 138, 148, 148, 148], bid: 30, ask: 37, position: 4 },
  { name: "Orange", score: 96, rank: 6, history: [100, 99, 100, 121, 120, 120, 127, 133, 113, 96], bid: 7, ask: 10, position: 4 },
  { name: "Gray", score: 95, rank: 2, history: [100, 98, 96, 92, 95, 113, 120, 128, 112, 95], bid: 8, ask: 12, position: 4 },
];

function miniY(value: number) {
  const min = 20;
  const max = 200;
  const pct = 1 - (value - min) / (max - min);
  return 24 + pct * 220;
}

function sparkPath(values: number[]) {
  return values
    .map((value, idx) => {
      const x = 20 + idx * 82;
      const y = miniY(value);
      return `${idx === 0 ? "M" : "L"} ${x} ${y}`;
    })
    .join(" ");
}

function sortedByRank(shares: ShareState[]) {
  return [...shares].sort((a, b) => a.rank - b.rank);
}

export default function StockSlamMockup() {
  const [round, setRound] = useState(5);
  const [secondsPerRound, setSecondsPerRound] = useState(110);
  const shares = useMemo(() => sortedByRank(seedShares), []);

  const timerText = `${Math.floor(secondsPerRound / 60)}:${String(secondsPerRound % 60).padStart(2, "0")}`;
  const winner = shares[0];
  const left = shares.slice(0, 4);
  const right = shares.slice(4);

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#050505",
        color: "#f2f2f2",
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        padding: 32,
      }}
    >
      <div
        style={{
          maxWidth: 1180,
          margin: "0 auto",
          border: "1px solid #e6e6e6",
          padding: 28,
          background: "linear-gradient(180deg, #050505 0%, #101010 100%)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <div style={{ fontSize: 18, letterSpacing: 2 }}>ROUND {String(round).padStart(2, "0")}</div>
          <div
            style={{
              border: "1px solid #5b2424",
              color: "#ffd5d5",
              padding: "10px 18px",
              borderRadius: 14,
              boxShadow: "0 0 18px rgba(255, 50, 50, 0.45)",
              textAlign: "center",
              minWidth: 300,
            }}
          >
            <div style={{ fontSize: 12, opacity: 0.9 }}>1ST $100 / 2ND $0 / 3RD $0</div>
            <div style={{ marginTop: 6, fontSize: 11, opacity: 0.75 }}>WINNER TAKES ALL</div>
          </div>
          <div style={{ fontSize: 18, border: "1px solid #5b5b5b", borderRadius: 8, padding: "10px 14px" }}>{timerText}</div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 28 }}>
          {[left, right].map((group, groupIdx) => (
            <div key={groupIdx}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "64px 1fr 72px 90px 90px 88px",
                  gap: 8,
                  fontSize: 14,
                  opacity: 0.8,
                  paddingBottom: 8,
                  borderBottom: "1px solid #5a3131",
                }}
              >
                <div>PLACE</div>
                <div>SHARE</div>
                <div>SCORE</div>
                <div>BID</div>
                <div>ASK</div>
                <div>POS</div>
              </div>
              {group.map((share) => (
                <div
                  key={share.name}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "64px 1fr 72px 90px 90px 88px",
                    gap: 8,
                    padding: "12px 0",
                    borderBottom: "1px solid rgba(190, 110, 110, 0.35)",
                    alignItems: "center",
                  }}
                >
                  <div>{share.rank}</div>
                  <div style={{ color: palette[share.name], fontSize: 18 }}>{share.name.toUpperCase()}</div>
                  <div>{share.score}</div>
                  <div style={{ color: "#82f2a4" }}>{share.bid}</div>
                  <div style={{ color: "#ff9e9e" }}>{share.ask}</div>
                  <div>{share.position}</div>
                </div>
              ))}
            </div>
          ))}
        </div>

        <div style={{ marginTop: 28, borderTop: "1px solid #2a2a2a", paddingTop: 20 }}>
          <svg viewBox="0 0 840 280" width="100%" height="280" style={{ background: "#1f1f1f", display: "block" }}>
            {[0, 1, 2, 3, 4].map((row) => (
              <line key={row} x1="0" x2="840" y1={30 + row * 55} y2={30 + row * 55} stroke="#343434" strokeWidth="1" />
            ))}
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((col) => (
              <rect
                key={col}
                x={col * 84}
                y="0"
                width="84"
                height="280"
                fill={col % 2 === 0 ? "rgba(255,255,255,0.015)" : "rgba(255,255,255,0.04)"}
              />
            ))}
            {shares.map((share) => (
              <path key={share.name} d={sparkPath(share.history)} fill="none" stroke={palette[share.name]} strokeWidth="2.25" opacity={0.9} />
            ))}
          </svg>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1fr", gap: 18, marginTop: 24 }}>
          <div style={{ background: "#141414", border: "1px solid #252525", padding: 18 }}>
            <div style={{ marginBottom: 10, fontSize: 14, opacity: 0.82 }}>OPEN OUTCRY + ELECTRONIC QUOTES</div>
            <div style={{ fontSize: 12, opacity: 0.72, lineHeight: 1.6 }}>
              Traders can negotiate OTC verbally, but can also stream two-sided quotes into the book. A simple bot can auto-refresh around fair
              value based on score rank, time remaining, and inventory skew.
            </div>
            <div style={{ marginTop: 16, display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
              <div style={{ background: "#0e0e0e", padding: 12 }}>
                <div style={{ fontSize: 11, opacity: 0.65 }}>BEST BID</div>
                <div style={{ color: "#82f2a4", fontSize: 22 }}>{winner.bid}</div>
              </div>
              <div style={{ background: "#0e0e0e", padding: 12 }}>
                <div style={{ fontSize: 11, opacity: 0.65 }}>BEST ASK</div>
                <div style={{ color: "#ff9e9e", fontSize: 22 }}>{winner.ask}</div>
              </div>
              <div style={{ background: "#0e0e0e", padding: 12 }}>
                <div style={{ fontSize: 11, opacity: 0.65 }}>LEADER</div>
                <div style={{ color: palette[winner.name], fontSize: 22 }}>{winner.name.toUpperCase()}</div>
              </div>
            </div>
          </div>

          <div style={{ background: "#141414", border: "1px solid #252525", padding: 18 }}>
            <div style={{ marginBottom: 10, fontSize: 14, opacity: 0.82 }}>ROUND CALIBRATION</div>
            <div style={{ fontSize: 12, opacity: 0.72 }}>Adjust the live round length to tune urgency and quote refresh behavior.</div>
            <input
              type="range"
              min={20}
              max={180}
              value={secondsPerRound}
              onChange={(event) => setSecondsPerRound(Number(event.target.value))}
              style={{ width: "100%", marginTop: 18 }}
            />
            <div style={{ marginTop: 14, fontSize: 28 }}>{secondsPerRound}s</div>
          </div>

          <div style={{ background: "#141414", border: "1px solid #252525", padding: 18 }}>
            <div style={{ marginBottom: 10, fontSize: 14, opacity: 0.82 }}>GAME LOOP</div>
            <div style={{ fontSize: 12, opacity: 0.72, lineHeight: 1.7 }}>
              1. Initialize 8 paths and starting inventory.
              <br />
              2. Run timed trading round.
              <br />
              3. Reveal next score move.
              <br />
              4. Repeat to round 10.
              <br />
              5. Pay $100 to the top share only.
            </div>
            <button
              onClick={() => setRound((current) => (current === 10 ? 1 : current + 1))}
              style={{
                marginTop: 16,
                width: "100%",
                background: "#c51212",
                color: "#fff",
                border: "none",
                padding: "12px 14px",
                borderRadius: 8,
                fontFamily: "inherit",
                cursor: "pointer",
              }}
            >
              ADVANCE ROUND
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
