import { test } from "node:test";
import assert from "node:assert/strict";
import { recordScore } from "./realtime.js";

test("rechaza muestras al llegar al límite aunque el temporizador aún no haya terminado", () => {
  const createMatch = () => ({
    timer: 1,
    endsAt: 1000,
    lastScore: new Map([["player", 700]]),
    scores: new Map([["player", []]]),
  });
  const beforeEnd = createMatch();
  assert.equal(recordScore(beforeEnd, "player", 70, 999), true);
  assert.deepEqual(beforeEnd.scores.get("player"), [70]);

  const atEnd = createMatch();
  assert.equal(recordScore(atEnd, "player", 80, 1000), false);
  assert.equal(recordScore(atEnd, "player", 90, 1200), false);
  assert.deepEqual(atEnd.scores.get("player"), []);
  assert.equal(atEnd.lastScore.get("player"), 700);
});
