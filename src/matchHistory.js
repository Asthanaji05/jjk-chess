export const MATCH_HISTORY_STORAGE_KEY = "cursed-clash.match-history.v1";
export const MATCH_HISTORY_LIMIT = 50;

function isPlayerStats(value) {
  return value
    && typeof value.name === "string"
    && ["moves", "captures", "summons", "remainingCe"].every((key) => Number.isInteger(value[key]) && value[key] >= 0);
}

function isMatchRecord(value) {
  return value
    && typeof value.id === "string"
    && typeof value.completedAt === "string"
    && Number.isFinite(Date.parse(value.completedAt))
    && ["checkmate", "resignation", "draw"].includes(value.outcome)
    && typeof value.result === "string"
    && (value.winnerColor === "w" || value.winnerColor === "b" || value.winnerColor === null)
    && Number.isInteger(value.totalPlies)
    && value.totalPlies >= 0
    && Number.isInteger(value.captureCount)
    && value.captureCount >= 0
    && isPlayerStats(value.players?.w)
    && isPlayerStats(value.players?.b)
    && Array.isArray(value.moves)
    && value.moves.every((move) => move && (move.color === "w" || move.color === "b") && typeof move.san === "string")
    && value.moves.length === value.totalPlies
    && value.captureCount === value.players.w.captures + value.players.b.captures
    && value.players.w.moves + value.players.b.moves === value.totalPlies
    && (value.outcome === "draw" ? value.winnerColor === null : value.winnerColor !== null);
}

function assertStorage(storage) {
  if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function") {
    throw new Error("Browser local storage is unavailable.");
  }
}

export function readMatchHistory(storage = globalThis.localStorage) {
  assertStorage(storage);
  const serialized = storage.getItem(MATCH_HISTORY_STORAGE_KEY);
  if (serialized === null) return [];

  let records;
  try {
    records = JSON.parse(serialized);
  } catch (error) {
    throw new Error("Saved match history contains invalid JSON.", { cause: error });
  }

  if (!Array.isArray(records) || !records.every(isMatchRecord)) {
    throw new Error("Saved match history has an invalid record.");
  }

  return records.slice(0, MATCH_HISTORY_LIMIT);
}

export function saveMatchRecord(record, storage = globalThis.localStorage) {
  assertStorage(storage);
  if (!isMatchRecord(record)) throw new TypeError("Cannot save an invalid match record.");

  const records = readMatchHistory(storage);
  const updated = [record, ...records.filter((savedRecord) => savedRecord.id !== record.id)]
    .slice(0, MATCH_HISTORY_LIMIT);
  storage.setItem(MATCH_HISTORY_STORAGE_KEY, JSON.stringify(updated));
  return updated;
}
