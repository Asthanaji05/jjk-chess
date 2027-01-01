import sorcerers from "./data/sorcerers.json" with { type: "json" };

export const LOCAL_PROFILES_STORAGE_KEY = "cursed-clash.local-profiles.v1";
export const PROFILE_ACHIEVEMENTS = [
  { id: "first-match", label: "First Match", description: "Complete your first match." },
  { id: "first-win", label: "First Victory", description: "Win your first match." },
  { id: "first-checkmate", label: "Checkmate", description: "Win a match by checkmate." },
  { id: "ten-matches", label: "Veteran", description: "Complete 10 matches." },
  { id: "ten-captures", label: "Cursed Collector", description: "Make 10 captures." },
];

const sorcererIds = new Set(sorcerers.map(({ id }) => id));
const achievementIds = new Set(PROFILE_ACHIEVEMENTS.map(({ id }) => id));

function isNonNegativeInteger(value) {
  return Number.isInteger(value) && value >= 0;
}

function isLocalProfile(value) {
  const stats = value?.stats;
  return value
    && typeof value.id === "string"
    && value.id.length > 0
    && typeof value.name === "string"
    && value.name.trim().length > 0
    && Array.isArray(value.roster)
    && value.roster.length === 8
    && new Set(value.roster).size === 8
    && value.roster.every((id) => sorcererIds.has(id))
    && stats
    && ["matches", "wins", "losses", "draws", "captures", "summons", "moves", "checkmates"]
      .every((key) => isNonNegativeInteger(stats[key]))
    && value.mastery
    && Object.entries(value.mastery).every(([id, count]) => sorcererIds.has(id) && isNonNegativeInteger(count))
    && Array.isArray(value.achievements)
    && new Set(value.achievements).size === value.achievements.length
    && value.achievements.every((id) => achievementIds.has(id))
    && (value.avatar === undefined
      || (typeof value.avatar === "string" && sorcererIds.has(value.avatar)));
}

function assertStorage(storage) {
  if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function") {
    throw new Error("Browser local storage is unavailable.");
  }
}

export function readLocalProfiles(storage = globalThis.localStorage) {
  assertStorage(storage);
  const serialized = storage.getItem(LOCAL_PROFILES_STORAGE_KEY);
  if (serialized === null) return [];

  let profiles;
  try {
    profiles = JSON.parse(serialized);
  } catch (error) {
    throw new Error("Saved local profiles contain invalid JSON.", { cause: error });
  }

  if (!Array.isArray(profiles) || !profiles.every(isLocalProfile)
    || new Set(profiles.map(({ id }) => id)).size !== profiles.length) {
    throw new Error("Saved local profiles contain an invalid profile.");
  }

  return profiles;
}

export function saveLocalProfile(profile, storage = globalThis.localStorage) {
  assertStorage(storage);
  if (!isLocalProfile(profile)) throw new TypeError("Cannot save an invalid local profile.");

  const profiles = readLocalProfiles(storage);
  const index = profiles.findIndex((savedProfile) => savedProfile.id === profile.id);
  if (index < 0) profiles.push(profile);
  else profiles[index] = profile;
  storage.setItem(LOCAL_PROFILES_STORAGE_KEY, JSON.stringify(profiles));
  return profiles;
}

export function createLocalProfile(name, roster, storage = globalThis.localStorage, avatar = null) {
  const profile = {
    id: `profile-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`,
    name: name.trim(),
    roster: [...roster],
    avatar: avatar || roster[0] || sorcerers[0].id,
    stats: { matches: 0, wins: 0, losses: 0, draws: 0, captures: 0, summons: 0, moves: 0, checkmates: 0 },
    mastery: {},
    achievements: [],
  };
  saveLocalProfile(profile, storage);
  return profile;
}

export function applyLocalProfileSelection(setup, color, profile, rosterById) {
  setup.profileIds[color] = profile?.id ?? null;
  setup.avatars[color] = profile?.avatar ?? null;
  if (profile) {
    setup.names[color] = profile.name;
    setup.rosters[color] = profile.roster.map((id) => rosterById.get(id));
  }
}

function applyMatchToProfile(profile, side, record, roster) {
  const playerStats = record.players[side];
  profile.stats.matches += 1;
  profile.stats.moves += playerStats.moves;
  profile.stats.captures += playerStats.captures;
  profile.stats.summons += playerStats.summons;
  if (record.winnerColor === side) profile.stats.wins += 1;
  else if (record.winnerColor === null) profile.stats.draws += 1;
  else profile.stats.losses += 1;
  if (record.outcome === "checkmate" && record.winnerColor === side) profile.stats.checkmates += 1;

  for (const sorcererId of roster) {
    profile.mastery[sorcererId] = (profile.mastery[sorcererId] || 0) + 1;
  }

  const unlocks = [];
  if (profile.stats.matches >= 1) unlocks.push("first-match");
  if (profile.stats.wins >= 1) unlocks.push("first-win");
  if (profile.stats.checkmates >= 1) unlocks.push("first-checkmate");
  if (profile.stats.matches >= 10) unlocks.push("ten-matches");
  if (profile.stats.captures >= 10) unlocks.push("ten-captures");
  profile.achievements = [...new Set([...profile.achievements, ...unlocks])];
}

export function updateProfilesForMatch(profileIds, record, rosters, storage = globalThis.localStorage) {
  const profiles = readLocalProfiles(storage);
  const selectedIds = Object.values(profileIds).filter(Boolean);
  if (new Set(selectedIds).size !== selectedIds.length) {
    throw new Error("A local profile cannot be used for both players in the same match.");
  }

  for (const side of ["w", "b"]) {
    const profileId = profileIds[side];
    if (!profileId) continue;

    const profileIndex = profiles.findIndex((savedProfile) => savedProfile.id === profileId);
    if (profileIndex < 0) throw new Error("The selected local profile could not be found.");
    const profile = profiles[profileIndex];
    applyMatchToProfile(profile, side, record, rosters[side]);
  }

  if (selectedIds.length) storage.setItem(LOCAL_PROFILES_STORAGE_KEY, JSON.stringify(profiles));
  return profiles;
}
