import { test, expect } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { Sfx } from "../src/game/audio";
import { Game } from "../src/game/engine";

// Repeatable hint-only baseline. No tools, companion skills or purchased moves.
// The same seeds cover onboarding, harder ice levels and each new obstacle.
test("play 192 seeded rounds using only suggestions", async ({}, testInfo) => {
  const original = Math.random;
  const sound = new Sfx();
  sound.muted = true;
  const results = [];
  try {
    for (const level of [1, 2, 3, 4, 5, 6, 10, 12, 21, 41, 61, 81]) {
      const stats = { level, rounds: 16, wins: 0, swaps: 0, noCollection: 0, longestDrySpell: 0, unmet: 0 };
      for (let run = 1; run <= stats.rounds; run++) {
        let seed = level * 13007 + run * 8191;
        Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
        const g = new Game({ onHud() {} });
        g.reset("level", level);
        const left = () => g.goals.reduce((sum, goal) => sum + (goal.kind === "score" ? 0 : goal.n), 0);
        let streak = 0;
        const budget = g.moves;
        for (let move = 0; move < budget; move++) {
          const pair = g.findHint();
          if (!pair || g.hasMatch()) throw new Error("Invalid board at " + [level, run, move].join("/"));
          const remaining = left();
          const moves = g.moves;
          g.trySwap(pair[0], pair[1], sound);
          stats.swaps++;
          for (let n = 0; n < 120 && g.phase === "busy" && !g.winSettled; n++) g.update(g.time + 1000, 0.01);
          if (remaining > 0 && left() === remaining) {
            stats.noCollection++;
            stats.longestDrySpell = Math.max(stats.longestDrySpell, ++streak);
          } else streak = 0;
          if (g.winSettled || g.overlay === "lose") break;
          if (g.phase !== "idle" || g.moves !== moves - 1) throw new Error("Move failed at " + [level, run, move].join("/"));
        }
        if (g.winSettled) stats.wins++;
        else {
          expect(g.overlay).toBe("lose");
          stats.unmet += left();
        }
      }
      results.push(stats);
    }
  } finally {
    Math.random = original;
  }
  console.table(results);
  console.log("提示通关局数", results.reduce((n, row) => n + row.wins, 0), "/", results.reduce((n, row) => n + row.rounds, 0));
  writeFileSync(testInfo.outputPath("balance.json"), JSON.stringify(results, null, 2));
});
