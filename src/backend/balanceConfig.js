const fs = require('fs');
const path = require('path');

const DEFAULT_CSV_PATH = path.resolve(__dirname, '..', '..', 'config', 'game_balance.csv');

/**
 * Minimal RFC-4180-compatible CSV line parser supporting quoted fields and commas.
 */
function parseCsvLine(line) {
  const fields = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  fields.push(cur.trim());
  return fields;
}

function parseBalanceCsv(csvText) {
  const rows = [];
  const lines = String(csvText || '').split(/\r?\n/);
  let headerSeen = false;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const cols = parseCsvLine(line);
    if (!headerSeen) {
      headerSeen = true;
      if (cols[0].toLowerCase() === 'section') continue;
    }
    if (cols.length < 4) continue;
    const [section, id, field, value] = cols;
    if (!section || !id || !field) continue;
    rows.push({ section, id, field, value });
  }
  return rows;
}

function parseNum(raw, fallback) {
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function parseTraits(raw) {
  if (!raw) return [];
  return String(raw)
    .split('|')
    .map((t) => t.trim().toLowerCase())
    .filter((t) => ['default', 'fat', 'energetic', 'pampered'].includes(t));
}

function formatDeltasDescription(label, deltas) {
  const parts = [];
  if (deltas.hunger) parts.push(`Hunger ${deltas.hunger > 0 ? `+${deltas.hunger}` : deltas.hunger}`);
  if (deltas.energy) parts.push(`Energy ${deltas.energy > 0 ? `+${deltas.energy}` : deltas.energy}`);
  if (deltas.mood) parts.push(`Mood ${deltas.mood > 0 ? `+${deltas.mood}` : deltas.mood}`);
  return parts.length > 0 ? `${label}: ${parts.join(', ')}` : label;
}

/**
 * Loads overrides from config/game_balance.csv (or a custom path) and mutates
 * the provided default config objects safely.
 */
function applyBalanceCsv(defaults, csvPath = process.env.COZY_CAT_BALANCE_CSV || DEFAULT_CSV_PATH) {
  if (!csvPath || !fs.existsSync(csvPath)) {
    return defaults;
  }

  let rows;
  try {
    rows = parseBalanceCsv(fs.readFileSync(csvPath, 'utf8'));
  } catch {
    return defaults;
  }

  const shopSectionMap = {
    shop_wall: 'walls',
    shop_floor: 'floors',
    shop_couch: 'couches',
    shop_fireplace: 'fireplaces',
    shop_bookshelf: 'bookshelves',
  };

  for (const { section, id, field, value } of rows) {
    if (section === 'economy' && id === 'pp' && field === 'recovery_bars_threshold') {
      defaults.PP_RECOVERY_BARS_THRESHOLD = Math.max(1, Math.round(parseNum(value, defaults.PP_RECOVERY_BARS_THRESHOLD)));
    } else if (section === 'decay' && id === 'global') {
      if (field === 'hunger_per_min') defaults.DECAY_PER_MINUTE.hunger = Math.max(0, parseNum(value, defaults.DECAY_PER_MINUTE.hunger));
      if (field === 'energy_per_min') defaults.DECAY_PER_MINUTE.energy = Math.max(0, parseNum(value, defaults.DECAY_PER_MINUTE.energy));
      if (field === 'mood_per_min') defaults.DECAY_PER_MINUTE.mood = Math.max(0, parseNum(value, defaults.DECAY_PER_MINUTE.mood));
      if (field === 'offline_cap_minutes') defaults.OFFLINE_DECAY_CAP_MINUTES = Math.max(1, parseNum(value, defaults.OFFLINE_DECAY_CAP_MINUTES));
    } else if (section === 'personality' && id === 'rules') {
      if (field === 'window_size') defaults.PERSONALITY_WINDOW_SIZE = Math.max(1, Math.round(parseNum(value, defaults.PERSONALITY_WINDOW_SIZE)));
      if (field === 'min_count') defaults.PERSONALITY_MIN_COUNT = Math.max(1, Math.round(parseNum(value, defaults.PERSONALITY_MIN_COUNT)));
      if (field === 'hysteresis') defaults.PERSONALITY_HYSTERESIS = Math.max(0, Math.round(parseNum(value, defaults.PERSONALITY_HYSTERESIS)));
    } else if (section === 'action' && defaults.ACTIONS[id]) {
      const action = defaults.ACTIONS[id];
      if (field === 'hunger' || field === 'energy' || field === 'mood') {
        const num = parseNum(value, 0);
        if (num === 0) {
          delete action.deltas[field];
        } else {
          action.deltas[field] = num;
        }
      } else if (field === 'duration_ms') {
        action.durationMs = Math.max(300, Math.round(parseNum(value, action.durationMs)));
      } else if (field === 'traits') {
        action.traitTags = parseTraits(value);
      }
    } else if (section === 'toy') {
      const toy = defaults.CUSTOMIZATION_CATALOG.toys.find((t) => t.id === id);
      if (toy) {
        if (field === 'price') {
          toy.price = Math.max(0, Math.floor(parseNum(value, toy.price)));
        } else if (field === 'hunger' || field === 'energy' || field === 'mood') {
          const num = parseNum(value, 0);
          if (num === 0) {
            delete toy.deltas[field];
          } else {
            toy.deltas[field] = num;
          }
        } else if (field === 'traits') {
          toy.traitTags = parseTraits(value);
        }
      }
    } else if (section === 'archetype' && defaults.ARCHETYPES[id]) {
      const arch = defaults.ARCHETYPES[id];
      if (field === 'hunger_decay_mult') arch.decayMultiplier.hunger = Math.max(0, parseNum(value, arch.decayMultiplier.hunger));
      else if (field === 'energy_decay_mult') arch.decayMultiplier.energy = Math.max(0, parseNum(value, arch.decayMultiplier.energy));
      else if (field === 'mood_decay_mult') arch.decayMultiplier.mood = Math.max(0, parseNum(value, arch.decayMultiplier.mood));
      else if (field === 'speed_mult') arch.speedMultiplier = Math.max(0.1, parseNum(value, arch.speedMultiplier));
      else if (field === 'cursor_follow_speed') arch.cursorFollowSpeed = Math.max(0.2, parseNum(value, arch.cursorFollowSpeed));
      else if (field === 'fish_doll_follow_speed') arch.fishDollFollowSpeed = Math.max(0.2, parseNum(value, arch.fishDollFollowSpeed || 2.3));
      else if (field === 'hangry_hunger_threshold') arch.hangryHungerThreshold = parseNum(value, arch.hangryHungerThreshold ?? 2);
      else if (field === 'hangry_mood_mult') arch.hangryMoodMult = Math.max(1, parseNum(value, arch.hangryMoodMult ?? 1.8));
      else if (field === 'refuse_sleep_above_energy') arch.refuseSleepAboveEnergy = parseNum(value, arch.refuseSleepAboveEnergy ?? 7);
      else if (field === 'refuse_feed_at_hunger') arch.refuseFeedAtHunger = parseNum(value, arch.refuseFeedAtHunger ?? 5);
      else if (field === 'teddy_mood_min') arch.teddyMoodMin = parseNum(value, arch.teddyMoodMin ?? 3);
    } else if (shopSectionMap[section] && field === 'price') {
      const cat = defaults.CUSTOMIZATION_CATALOG[shopSectionMap[section]];
      const item = cat && cat.find((entry) => entry.id === id);
      if (item) {
        item.price = Math.max(0, Math.floor(parseNum(value, item.price)));
      }
    }
  }

  // Refresh human-readable descriptions so UI tooltips reflect CSV edits automatically
  for (const action of Object.values(defaults.ACTIONS)) {
    if (action.id !== 'play') {
      action.description = formatDeltasDescription(action.label, action.deltas);
    }
  }
  for (const toy of defaults.CUSTOMIZATION_CATALOG.toys) {
    toy.description = formatDeltasDescription(toy.label, toy.deltas);
  }

  return defaults;
}

module.exports = {
  DEFAULT_CSV_PATH,
  parseBalanceCsv,
  applyBalanceCsv,
};
