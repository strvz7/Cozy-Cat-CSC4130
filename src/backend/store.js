const fs = require('fs');
const path = require('path');
const {
  STAT_MAX,
  PP_RECOVERY_BARS_THRESHOLD,
  PERSONALITY_WINDOW_SIZE,
  ARCHETYPES,
  DEFAULT_STATS,
  DEFAULT_SETTINGS,
  DEFAULT_ROOM,
  DEFAULT_OVERLAY,
  DEFAULT_PERSONALITY,
  DEFAULT_NATURAL_DECAY,
  DEFAULT_UNLOCKED,
  DEFAULT_PROGRESSION,
  ROOM_KEY_TO_CATALOG,
  CUSTOMIZATION_CATALOG,
} = require('./constants');

function cloneUnlocked(unlocked = DEFAULT_UNLOCKED) {
  return Object.fromEntries(
    Object.keys(CUSTOMIZATION_CATALOG).map((category) => [
      category,
      Array.isArray(unlocked[category]) ? [...unlocked[category]] : [...(DEFAULT_UNLOCKED[category] || [])],
    ])
  );
}

function getDefaultDataDir() {
  if (process.env.COZY_CAT_DATA_DIR) {
    return process.env.COZY_CAT_DATA_DIR;
  }
  const appData = process.env.APPDATA || path.join(require('os').homedir(), '.cozy-cat-app');
  return path.join(appData, 'CozyCatApp');
}

function createInitialState(now = Date.now()) {
  return {
    version: 1,
    pet: {
      ...DEFAULT_STATS,
      naturalDecay: { ...DEFAULT_NATURAL_DECAY },
      lastDecayAt: now,
      lastAction: null,
      lastActionAt: null,
    },
    room: {
      ...DEFAULT_ROOM,
    },
    settings: {
      ...DEFAULT_SETTINGS,
    },
    overlay: {
      ...DEFAULT_OVERLAY,
    },
    progression: {
      pawPoints: DEFAULT_PROGRESSION.pawPoints,
      recoveryProgress: DEFAULT_PROGRESSION.recoveryProgress,
      unlocked: cloneUnlocked(DEFAULT_UNLOCKED),
    },
    personality: {
      current: DEFAULT_PERSONALITY.current,
      history: [...DEFAULT_PERSONALITY.history],
      discovered: [...DEFAULT_PERSONALITY.discovered],
    },
  };
}

class StateStore {
  constructor(dataDir = getDefaultDataDir()) {
    this.dataDir = dataDir;
    this.filePath = path.join(this.dataDir, 'state.json');
  }

  load(now = Date.now()) {
    const base = createInitialState(now);
    try {
      if (!fs.existsSync(this.filePath)) {
        return base;
      }
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);

      const mergedPet = { ...base.pet, ...(parsed.pet || {}) };
      const parsedDecay = parsed.pet && parsed.pet.naturalDecay;
      const naturalDecay = {};
      for (const stat of ['hunger', 'energy', 'mood']) {
        const maxPossible = Math.max(0, STAT_MAX - Number(mergedPet[stat] || 0));
        if (parsedDecay && Number.isFinite(Number(parsedDecay[stat]))) {
          naturalDecay[stat] = Math.max(0, Math.min(maxPossible, Number(parsedDecay[stat])));
        } else {
          naturalDecay[stat] = maxPossible;
        }
      }
      mergedPet.naturalDecay = naturalDecay;

      const mergedRoom = { ...base.room, ...(parsed.room || {}) };

      const parsedProg = parsed.progression || {};
      const pawPoints = Number.isFinite(Number(parsedProg.pawPoints))
        ? Math.max(0, Math.floor(Number(parsedProg.pawPoints)))
        : base.progression.pawPoints;
      const recoveryProgress = Number.isFinite(Number(parsedProg.recoveryProgress))
        ? Math.max(
            0,
            Math.min(
              PP_RECOVERY_BARS_THRESHOLD - 0.0001,
              Number(parsedProg.recoveryProgress)
            )
          )
        : base.progression.recoveryProgress;

      const unlocked = {};
      for (const [category, items] of Object.entries(CUSTOMIZATION_CATALOG)) {
        const validIds = new Set(items.map((item) => item.id));
        const set = new Set(DEFAULT_UNLOCKED[category] || []);
        const savedList = parsedProg.unlocked && parsedProg.unlocked[category];
        if (Array.isArray(savedList)) {
          for (const id of savedList) {
            if (validIds.has(id)) set.add(id);
          }
        }
        unlocked[category] = Array.from(set);
      }

      // Preserve any item already equipped in an older save before the shop existed
      for (const [roomKey, category] of Object.entries(ROOM_KEY_TO_CATALOG)) {
        const equippedId = mergedRoom[roomKey];
        const validIds = new Set(CUSTOMIZATION_CATALOG[category].map((i) => i.id));
        if (equippedId && validIds.has(equippedId) && !unlocked[category].includes(equippedId)) {
          unlocked[category].push(equippedId);
        }
      }

      const parsedPersonality = parsed.personality || {};
      const validArchetypes = new Set(Object.keys(ARCHETYPES));
      const currentArchetype = validArchetypes.has(parsedPersonality.current)
        ? parsedPersonality.current
        : DEFAULT_PERSONALITY.current;
      const history = Array.isArray(parsedPersonality.history)
        ? parsedPersonality.history.filter((t) => validArchetypes.has(t)).slice(-PERSONALITY_WINDOW_SIZE)
        : [];
      const discoveredSet = new Set(['default', currentArchetype]);
      if (Array.isArray(parsedPersonality.discovered)) {
        for (const d of parsedPersonality.discovered) {
          if (validArchetypes.has(d)) discoveredSet.add(d);
        }
      }

      return {
        version: 1,
        pet: mergedPet,
        room: mergedRoom,
        settings: { ...base.settings, ...(parsed.settings || {}) },
        overlay: { ...base.overlay, ...(parsed.overlay || {}) },
        progression: {
          pawPoints,
          recoveryProgress,
          unlocked,
        },
        personality: {
          current: currentArchetype,
          history,
          discovered: Array.from(discoveredSet),
        },
      };
    } catch {
      return base;
    }
  }

  save(state) {
    fs.mkdirSync(this.dataDir, { recursive: true });
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
  }
}

module.exports = {
  StateStore,
  createInitialState,
  getDefaultDataDir,
};
