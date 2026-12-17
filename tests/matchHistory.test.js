import test from "node:test";
import assert from "node:assert/strict";
import {
  MATCH_HISTORY_LIMIT,
  MATCH_HISTORY_STORAGE_KEY,
  readMatchHistory,
  saveMatchRecord,
} from "../src/matchHistory.js";

function createStorage() {
  const values = new Map();
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
}

function createRecord(index) {
  return {
    id: `match-${index}`,
    completedAt: new Date(Date.UTC(2026, 0, index + 1)).toISOString(),
    outcome: "checkmate",
    result: "White wins by checkmate",
    winnerColor: "w",
    totalPlies: 1,
    captureCount: 0,
    players: {
      w: { name: "Alpha", moves: 1, captures: 0, summons: 0, remainingCe: 1 },
      b: { name: "Beta", moves: 0, captures: 0, summons: 0, remainingCe: 0 },
    },
    moves: [{ color: "w", san: "Qh5#" }],
  };
}

test("match history persists completed records and reads an empty archive", () => {
  const storage = createStorage();
  assert.deepEqual(readMatchHistory(storage), []);

  const saved = saveMatchRecord(createRecord(1), storage);

  assert.deepEqual(saved, [createRecord(1)]);
  assert.deepEqual(readMatchHistory(storage), [createRecord(1)]);
});

test("match history accepts a resignation result with a winner", () => {
  const storage = createStorage();
  const resignation = {
    ...createRecord(9),
    outcome: "resignation",
    result: "Beta resigned",
    winnerColor: "w",
  };

  assert.deepEqual(saveMatchRecord(resignation, storage), [resignation]);
});

test("match history retains only the newest 50 records", () => {
  const storage = createStorage();

  for (let index = 0; index < MATCH_HISTORY_LIMIT + 3; index += 1) {
    saveMatchRecord(createRecord(index), storage);
  }

  const records = readMatchHistory(storage);
  assert.equal(records.length, MATCH_HISTORY_LIMIT);
  assert.equal(records[0].id, "match-52");
  assert.equal(records.at(-1).id, "match-3");
});

test("corrupt or malformed saved history is reported instead of hidden", () => {
  const storage = createStorage();
  storage.setItem(MATCH_HISTORY_STORAGE_KEY, "{");

  assert.throws(() => readMatchHistory(storage), /invalid JSON/);

  storage.setItem(MATCH_HISTORY_STORAGE_KEY, JSON.stringify([{ id: "incomplete" }]));
  assert.throws(() => readMatchHistory(storage), /invalid record/);
});
