import test from "node:test";
import assert from "node:assert/strict";
import {
  LOCAL_PROFILES_STORAGE_KEY,
  applyLocalProfileSelection,
  createLocalProfile,
  readLocalProfiles,
  updateProfilesForMatch,
} from "../src/localProfiles.js";
import sorcerers from "../src/data/sorcerers.json" with { type: "json" };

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

function createRecord(profileId, outcome = "checkmate", winnerColor = "w") {
  return {
    outcome,
    winnerColor,
    players: {
      w: { profileId, name: "Player One", moves: 3, captures: 2, summons: 1 },
      b: { profileId: "opponent", name: "Player Two", moves: 2, captures: 0, summons: 0 },
    },
  };
}

test("local profiles preserve a name, roster, and initialized progression data", () => {
  const storage = createStorage();
  const roster = sorcerers.slice(0, 8).map(({ id }) => id);

  const profile = createLocalProfile("  Player One  ", roster, storage);

  assert.equal(profile.name, "Player One");
  assert.deepEqual(profile.roster, roster);
  assert.equal(profile.stats.matches, 0);
  assert.deepEqual(readLocalProfiles(storage), [profile]);
});

test("switching profiles restores each avatar and clears stale selections for legacy and temporary players", () => {
  const storage = createStorage();
  const rosterById = new Map(sorcerers.map((sorcerer) => [sorcerer.id, sorcerer]));
  const roster = sorcerers.slice(0, 8).map(({ id }) => id);
  const first = createLocalProfile("First Player", roster, storage, "gojo");
  const second = createLocalProfile("Second Player", roster, storage, "mahito");
  const legacy = { ...second, id: "legacy", name: "Legacy Player" };
  delete legacy.avatar;
  const setup = { names: {}, profileIds: {}, rosters: {}, avatars: { b: "yuki" } };

  applyLocalProfileSelection(setup, "w", first, rosterById);
  assert.equal(setup.avatars.w, "gojo");
  applyLocalProfileSelection(setup, "w", second, rosterById);
  assert.equal(setup.avatars.w, "mahito");
  assert.equal(setup.names.w, second.name);
  assert.deepEqual(setup.rosters.w, sorcerers.slice(0, 8));
  applyLocalProfileSelection(setup, "w", legacy, rosterById);
  assert.equal(setup.avatars.w, null);
  assert.equal(setup.profileIds.w, legacy.id);

  applyLocalProfileSelection(setup, "w", second, rosterById);
  applyLocalProfileSelection(setup, "w", undefined, rosterById);
  assert.equal(setup.profileIds.w, null);
  assert.equal(setup.avatars.w, null);
  assert.equal(setup.avatars.b, "yuki");
});

test("completed matches update lifetime stats, character mastery, and achievements", () => {
  const storage = createStorage();
  const roster = sorcerers.slice(0, 8).map(({ id }) => id);
  const profile = createLocalProfile("Player One", roster, storage);

  updateProfilesForMatch({ w: profile.id, b: null }, createRecord(profile.id), { w: roster, b: [] }, storage);

  const saved = readLocalProfiles(storage)[0];
  assert.deepEqual(saved.stats, {
    matches: 1,
    wins: 1,
    losses: 0,
    draws: 0,
    captures: 2,
    summons: 1,
    moves: 3,
    checkmates: 1,
  });
  assert.equal(saved.mastery[roster[0]], 1);
  assert.deepEqual(saved.achievements, ["first-match", "first-win", "first-checkmate"]);
});

test("draws update the matching profile without assigning a win or loss", () => {
  const storage = createStorage();
  const roster = sorcerers.slice(0, 8).map(({ id }) => id);
  const profile = createLocalProfile("Player One", roster, storage);

  updateProfilesForMatch(
    { w: profile.id, b: null },
    createRecord(profile.id, "draw", null),
    { w: roster, b: [] },
    storage,
  );

  const saved = readLocalProfiles(storage)[0];
  assert.equal(saved.stats.draws, 1);
  assert.equal(saved.stats.wins, 0);
  assert.equal(saved.stats.losses, 0);
  assert.deepEqual(saved.achievements, ["first-match"]);
});

test("profile milestones award the ten-match and ten-capture achievements", () => {
  const storage = createStorage();
  const roster = sorcerers.slice(0, 8).map(({ id }) => id);
  const profile = createLocalProfile("Player One", roster, storage);
  const record = createRecord(profile.id, "draw", null);
  record.players.w.captures = 1;

  for (let index = 0; index < 10; index += 1) {
    updateProfilesForMatch({ w: profile.id, b: null }, record, { w: roster, b: [] }, storage);
  }

  const saved = readLocalProfiles(storage)[0];
  assert.equal(saved.stats.matches, 10);
  assert.equal(saved.stats.captures, 10);
  assert.deepEqual(saved.achievements, ["first-match", "ten-matches", "ten-captures"]);
});

test("corrupt local profile data is reported", () => {
  const storage = createStorage();
  storage.setItem(LOCAL_PROFILES_STORAGE_KEY, "not-json");

  assert.throws(() => readLocalProfiles(storage), /invalid JSON/);
});
