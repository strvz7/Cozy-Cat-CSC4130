const EventEmitter = require('events');
const {
  STAT_MIN,
  STAT_MAX,
  PP_RECOVERY_BARS_THRESHOLD,
  OFFLINE_DECAY_CAP_MINUTES,
  PERSONALITY_WINDOW_SIZE,
  PERSONALITY_MIN_COUNT,
  PERSONALITY_HYSTERESIS,
  ARCHETYPES,
  DEFAULT_SETTINGS,
  ROOM_KEY_TO_CATALOG,
  ACTIONS,
  CUSTOMIZATION_CATALOG,
  DECAY_PER_MINUTE,
} = require('./constants');

function clampStat(value) {
  return Math.max(STAT_MIN, Math.min(STAT_MAX, Number(value)));
}

function clampVolume(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 50;
  return Math.max(0, Math.min(100, Math.round(num)));
}

class PetEngine extends EventEmitter {
  constructor({ store, clock = () => Date.now(), startupHandler = null } = {}) {
    super();
    this.store = store;
    this.clock = clock;
    this.startupHandler = startupHandler;
    this.state = this.store.load(this.clock());
    this.activeAction = null; // { actionId, animation, startedAt, endsAt, deltas }
    this._actionTimer = null;
    this._decayTimer = null;
  }

  start() {
    if (!this._decayTimer) {
      this._decayTimer = setInterval(() => {
        this.applyDecay();
      }, 15000);
      if (this._decayTimer.unref) this._decayTimer.unref();
    }
    this.applyDecay();
  }

  stop() {
    if (this._decayTimer) {
      clearInterval(this._decayTimer);
      this._decayTimer = null;
    }
    if (this._actionTimer) {
      clearTimeout(this._actionTimer);
      this._actionTimer = null;
    }
  }

  getSnapshot() {
    const now = this.clock();
    const busy = Boolean(this.activeAction && now < this.activeAction.endsAt);
    const naturalDecay = this.state.pet.naturalDecay || { hunger: 0, energy: 0, mood: 0 };
    const unlockedSnapshot = Object.fromEntries(
      Object.entries(this.state.progression.unlocked || {}).map(([cat, list]) => [cat, [...list]])
    );
    return {
      pet: {
        hunger: Number(this.state.pet.hunger.toFixed(2)),
        energy: Number(this.state.pet.energy.toFixed(2)),
        mood: Number(this.state.pet.mood.toFixed(2)),
        hungerTicks: Math.round(this.state.pet.hunger),
        energyTicks: Math.round(this.state.pet.energy),
        moodTicks: Math.round(this.state.pet.mood),
        naturalDecay: {
          hunger: Number((naturalDecay.hunger || 0).toFixed(2)),
          energy: Number((naturalDecay.energy || 0).toFixed(2)),
          mood: Number((naturalDecay.mood || 0).toFixed(2)),
        },
        lastDecayAt: this.state.pet.lastDecayAt,
        lastAction: this.state.pet.lastAction,
        lastActionAt: this.state.pet.lastActionAt,
      },
      room: { ...this.state.room },
      settings: { ...this.state.settings },
      overlay: { ...this.state.overlay },
      progression: {
        pawPoints: this.state.progression.pawPoints,
        recoveryProgress: Number((this.state.progression.recoveryProgress || 0).toFixed(2)),
        ppRecoveryThreshold: PP_RECOVERY_BARS_THRESHOLD,
        unlocked: unlockedSnapshot,
      },
      personality: {
        current: (this.state.personality && this.state.personality.current) || 'default',
        info: ARCHETYPES[(this.state.personality && this.state.personality.current) || 'default'] || ARCHETYPES.default,
        discovered: (this.state.personality && Array.isArray(this.state.personality.discovered))
          ? [...this.state.personality.discovered]
          : ['default'],
        historyCount: (this.state.personality && Array.isArray(this.state.personality.history))
          ? this.state.personality.history.length
          : 0,
      },
      archetypes: ARCHETYPES,
      activity: busy
        ? { ...this.activeAction, busy: true }
        : { actionId: null, animation: 'idle', busy: false },
      catalog: CUSTOMIZATION_CATALOG,
      actions: ACTIONS,
    };
  }

  persistAndEmit(eventName = 'state:update', payload = {}) {
    this.store.save(this.state);
    const snapshot = this.getSnapshot();
    this.emit('state:update', snapshot);
    if (eventName !== 'state:update') {
      this.emit(eventName, { ...payload, state: snapshot });
    }
    return snapshot;
  }

  /**
   * Applies passive decay based on elapsed time since lastDecayAt.
   * Caps offline catch-up at 120 minutes so returning after days doesn't leave all bars empty immediately.
   */
  applyDecay(now = this.clock()) {
    const elapsedMs = Math.max(0, now - (this.state.pet.lastDecayAt || now));
    if (elapsedMs < 5000) {
      return false;
    }
    const cappedMinutes = Math.min(OFFLINE_DECAY_CAP_MINUTES, elapsedMs / 60000);
    const prev = {
      hunger: this.state.pet.hunger,
      energy: this.state.pet.energy,
      mood: this.state.pet.mood,
    };
    if (!this.state.pet.naturalDecay) {
      this.state.pet.naturalDecay = { hunger: 0, energy: 0, mood: 0 };
    }

    const archetypeId = (this.state.personality && this.state.personality.current) || 'default';
    const archetype = ARCHETYPES[archetypeId] || ARCHETYPES.default;
    const mult = archetype.decayMultiplier || { hunger: 1, energy: 1, mood: 1 };

    for (const stat of ['hunger', 'energy', 'mood']) {
      let rate = DECAY_PER_MINUTE[stat] * (mult[stat] || 1);
      // Chonky (fat) cat gets hangry: mood drops faster when hunger is very low
      const hangryThreshold = archetype.hangryHungerThreshold ?? 2;
      const hangryMult = archetype.hangryMoodMult ?? 1.8;
      if (archetypeId === 'fat' && stat === 'mood' && prev.hunger <= hangryThreshold) {
        rate *= hangryMult;
      }
      const nextVal = clampStat(prev[stat] - rate * cappedMinutes);
      const decayed = Math.max(0, prev[stat] - nextVal);
      this.state.pet[stat] = nextVal;
      if (decayed > 0) {
        const curDecay = Number(this.state.pet.naturalDecay[stat] || 0);
        this.state.pet.naturalDecay[stat] = Math.min(STAT_MAX - nextVal, curDecay + decayed);
      }
    }
    this.state.pet.lastDecayAt = now;

    const changed =
      Math.abs(this.state.pet.hunger - prev.hunger) > 0.001 ||
      Math.abs(this.state.pet.energy - prev.energy) > 0.001 ||
      Math.abs(this.state.pet.mood - prev.mood) > 0.001;

    if (changed) {
      this.persistAndEmit();
    } else {
      this.store.save(this.state);
    }
    return changed;
  }

  performAction(actionId, { source = 'room' } = {}) {
    const now = this.clock();
    this.applyDecay(now);

    const spec = ACTIONS[actionId];
    if (!spec) {
      return { ok: false, reason: 'unknown_action', message: `Unknown action: ${actionId}` };
    }

    // Prevent mid-animation spamming bug documented in Heuristic Evaluation #4
    if (this.activeAction && now < this.activeAction.endsAt) {
      const result = {
        ok: false,
        reason: 'busy',
        message: 'Cozy Cat is busy right now!',
        state: this.getSnapshot(),
      };
      this.emit('action:blocked', result);
      return result;
    }

    if (spec.room !== 'any' && source !== 'overlay' && this.state.room.currentRoom !== spec.room) {
      return {
        ok: false,
        reason: 'wrong_room',
        message: `Switch to the ${spec.room} to do ${spec.label}.`,
        state: this.getSnapshot(),
      };
    }

    // Check full-bar guards (Heuristic Evaluation #4: show message instead of fake animation)
    if (spec.fullCheckStat && this.state.pet[spec.fullCheckStat] >= STAT_MAX) {
      const result = {
        ok: false,
        reason: 'stat_full',
        stat: spec.fullCheckStat,
        message: spec.fullMessage,
        state: this.getSnapshot(),
      };
      this.emit('action:blocked', result);
      return result;
    }

    if (spec.fullCheckAll && spec.fullCheckAll.every((s) => this.state.pet[s] >= STAT_MAX)) {
      const result = {
        ok: false,
        reason: 'stat_full',
        message: spec.fullMessage,
        state: this.getSnapshot(),
      };
      this.emit('action:blocked', result);
      return result;
    }

    const archetypeId = (this.state.personality && this.state.personality.current) || 'default';
    const archetypeSpec = ARCHETYPES[archetypeId] || ARCHETYPES.default;
    const equippedToyId = (this.state.room && this.state.room.equippedToy) || 'yarn';
    const toySpec =
      CUSTOMIZATION_CATALOG.toys.find((t) => t.id === equippedToyId) || CUSTOMIZATION_CATALOG.toys[0];

    // Effective deltas (for play, use the currently equipped toy's deltas)
    const effectiveDeltas = { ...(actionId === 'play' ? toySpec.deltas : spec.deltas) };

    // Archetype quirks & refusals
    if (archetypeId === 'pampered' && actionId === 'play' && equippedToyId !== 'teddy_bear') {
      const result = {
        ok: false,
        reason: 'archetype_refusal',
        bubble: 'refuse',
        message: 'How pedestrian... fetch my Teddy Bear!',
        state: this.getSnapshot(),
      };
      this.emit('action:blocked', result);
      return result;
    }

    const refuseFeedAt = archetypeSpec.refuseFeedAtHunger ?? 5;
    if (archetypeId === 'pampered' && actionId === 'feed' && this.state.pet.hunger >= refuseFeedAt) {
      const result = {
        ok: false,
        reason: 'archetype_refusal',
        bubble: 'refuse',
        message: 'Plain kibble? Bring me Fish instead!',
        state: this.getSnapshot(),
      };
      this.emit('action:blocked', result);
      return result;
    }

    const refuseSleepAbove = archetypeSpec.refuseSleepAboveEnergy ?? 7;
    if (archetypeId === 'energetic' && actionId === 'sleep' && this.state.pet.energy > refuseSleepAbove) {
      const result = {
        ok: false,
        reason: 'archetype_refusal',
        bubble: 'refuse',
        message: 'Too hyper to nap right now!',
        state: this.getSnapshot(),
      };
      this.emit('action:blocked', result);
      return result;
    }

    // Archetype stat bonuses / trade-offs
    if (archetypeId === 'fat' && (actionId === 'feed' || actionId === 'fish')) {
      effectiveDeltas.mood = (effectiveDeltas.mood || 0) + 1;
    } else if (archetypeId === 'energetic' && actionId === 'play') {
      effectiveDeltas.mood = (effectiveDeltas.mood || 0) + 1;
      if (effectiveDeltas.energy < 0) {
        effectiveDeltas.energy = Math.min(0, effectiveDeltas.energy + 1);
      }
    } else if (archetypeId === 'pampered') {
      if (actionId === 'play' && equippedToyId === 'teddy_bear') {
        effectiveDeltas.mood = Math.max(effectiveDeltas.mood || 0, archetypeSpec.teddyMoodMin ?? 3);
      } else if (actionId === 'bath' || actionId === 'toilet' || actionId === 'wash_hands') {
        effectiveDeltas.mood = (effectiveDeltas.mood || 0) + 1;
      }
    }

    // Dynamic minCheck for play & bath based on effective negative stat costs
    let effectiveMinCheck = spec.minCheck;
    if (actionId === 'play') {
      effectiveMinCheck = effectiveDeltas.energy < 0
        ? { stat: 'energy', min: Math.abs(effectiveDeltas.energy), message: 'Cat is too tired to play, let it rest!' }
        : null;
    } else if (actionId === 'bath') {
      effectiveMinCheck = effectiveDeltas.mood < 0
        ? { stat: 'mood', min: Math.abs(effectiveDeltas.mood), message: 'Cat is too grumpy for a bath right now!' }
        : null;
    }

    if (effectiveMinCheck && this.state.pet[effectiveMinCheck.stat] < effectiveMinCheck.min) {
      const result = {
        ok: false,
        reason: 'stat_low',
        stat: effectiveMinCheck.stat,
        message: effectiveMinCheck.message,
        state: this.getSnapshot(),
      };
      this.emit('action:blocked', result);
      return result;
    }

    // Apply stat deltas & compute actual applied delta for +n / -n feedback.
    // Anti-gaming measure: 1 naturally-decayed bar = 1 point, using max single-stat gain per action
    // (e.g., Fish +1/+1 => 1, Sleep +3/-1 => 3). Invisible buffer >= 4 awards +1 pp and resets to 0.
    if (!this.state.pet.naturalDecay) {
      this.state.pet.naturalDecay = { hunger: 0, energy: 0, mood: 0 };
    }
    const appliedDeltas = {};
    let actionNaturalPoints = 0;
    for (const [stat, delta] of Object.entries(effectiveDeltas)) {
      const before = this.state.pet[stat];
      const after = clampStat(before + delta);
      this.state.pet[stat] = after;
      const actualGain = after - before;
      if (delta > 0 && actualGain > 0.001) {
        const availableDecay = Number(this.state.pet.naturalDecay[stat] || 0);
        if (availableDecay > 0.001) {
          const used = Math.min(availableDecay, actualGain);
          if (used > actionNaturalPoints) {
            actionNaturalPoints = used;
          }
          this.state.pet.naturalDecay[stat] = Math.max(0, availableDecay - used);
        }
      }
      const actual = Math.round(after - before);
      if (actual !== 0) {
        appliedDeltas[stat] = actual;
      } else if (delta !== 0) {
        appliedDeltas[stat] = delta;
      }
    }

    // Record personality affinity tags & check for archetype transition
    const personalityChanged = this._recordPersonalityFromAction(actionId, toySpec);

    const totalProgress = (this.state.progression.recoveryProgress || 0) + actionNaturalPoints;
    let earnedPp = 0;
    if (totalProgress + 1e-9 >= PP_RECOVERY_BARS_THRESHOLD) {
      earnedPp = 1;
      this.state.progression.recoveryProgress = 0;
      this.state.progression.pawPoints += 1;
    } else {
      this.state.progression.recoveryProgress = Math.max(0, Number(totalProgress.toFixed(4)));
    }

    this.state.pet.lastAction = actionId;
    this.state.pet.lastActionAt = now;
    this.state.pet.lastDecayAt = now;

    this.activeAction = {
      actionId,
      animation: spec.animation,
      toyId: actionId === 'play' ? equippedToyId : null,
      startedAt: now,
      endsAt: now + spec.durationMs,
      deltas: appliedDeltas,
      earnedPp,
      personalityChanged,
      source,
    };

    if (this._actionTimer) {
      clearTimeout(this._actionTimer);
    }
    this._actionTimer = setTimeout(() => {
      if (this.activeAction && this.clock() >= this.activeAction.endsAt) {
        this.activeAction = null;
        this.emit('state:update', this.getSnapshot());
      }
    }, spec.durationMs);
    if (this._actionTimer.unref) this._actionTimer.unref();

    const snapshot = this.persistAndEmit('action:started', {
      actionId,
      deltas: appliedDeltas,
      earnedPp,
      toyId: actionId === 'play' ? equippedToyId : null,
      personalityChanged,
      animation: spec.animation,
      durationMs: spec.durationMs,
      source,
    });

    return {
      ok: true,
      actionId,
      deltas: appliedDeltas,
      earnedPp,
      toyId: actionId === 'play' ? equippedToyId : null,
      personalityChanged,
      animation: spec.animation,
      durationMs: spec.durationMs,
      state: snapshot,
    };
  }

  _recordPersonalityFromAction(actionId, toySpec) {
    if (!this.state.personality) {
      this.state.personality = { current: 'default', history: [] };
    }
    const spec = ACTIONS[actionId];
    const tags =
      actionId === 'play'
        ? (toySpec && Array.isArray(toySpec.traitTags) ? toySpec.traitTags : [])
        : (spec && Array.isArray(spec.traitTags) ? spec.traitTags : []);
    if (tags.length === 0) return null;

    const history = [...(this.state.personality.history || []), ...tags].slice(-PERSONALITY_WINDOW_SIZE);
    this.state.personality.history = history;

    const counts = { default: 0, fat: 0, energetic: 0, pampered: 0 };
    for (const tag of history) {
      if (counts[tag] !== undefined) counts[tag] += 1;
    }

    const current = this.state.personality.current || 'default';
    let bestSpecialized = null;
    let bestSpecializedCount = 0;
    for (const trait of ['fat', 'energetic', 'pampered']) {
      if (counts[trait] > bestSpecializedCount) {
        bestSpecializedCount = counts[trait];
        bestSpecialized = trait;
      }
    }

    if (current === 'default') {
      if (bestSpecialized && bestSpecializedCount >= PERSONALITY_MIN_COUNT) {
        this.state.personality.current = bestSpecialized;
        this._markArchetypeDiscovered(bestSpecialized);
        return bestSpecialized;
      }
      return null;
    }

    // Specialized -> another specialized trait
    if (
      bestSpecialized &&
      bestSpecialized !== current &&
      bestSpecializedCount >= PERSONALITY_MIN_COUNT &&
      bestSpecializedCount >= (counts[current] || 0) + PERSONALITY_HYSTERESIS
    ) {
      this.state.personality.current = bestSpecialized;
      this._markArchetypeDiscovered(bestSpecialized);
      return bestSpecialized;
    }

    // Specialized -> back to default via balanced care (Feed, Sleep, Pet)
    if (
      (counts.default >= PERSONALITY_MIN_COUNT &&
        counts.default >= (counts[current] || 0) + PERSONALITY_HYSTERESIS) ||
      (counts[current] || 0) < PERSONALITY_MIN_COUNT
    ) {
      this.state.personality.current = 'default';
      this._markArchetypeDiscovered('default');
      return 'default';
    }

    return null;
  }

  _markArchetypeDiscovered(id) {
    if (!this.state.personality) return;
    if (!Array.isArray(this.state.personality.discovered)) {
      this.state.personality.discovered = ['default'];
    }
    if (!this.state.personality.discovered.includes(id)) {
      this.state.personality.discovered.push(id);
    }
  }

  switchRoom(targetRoom) {
    if (targetRoom !== 'living' && targetRoom !== 'bathroom') {
      return { ok: false, reason: 'invalid_room', message: `Invalid room: ${targetRoom}` };
    }
    if (this.activeAction && this.clock() < this.activeAction.endsAt) {
      this.activeAction = null;
    }
    this.state.room.currentRoom = targetRoom;
    const state = this.persistAndEmit();
    return { ok: true, state };
  }

  isItemUnlocked(category, itemId) {
    const list = this.state.progression.unlocked && this.state.progression.unlocked[category];
    return Array.isArray(list) && list.includes(itemId);
  }

  purchaseItem(category, itemId) {
    const items = CUSTOMIZATION_CATALOG[category];
    const item = Array.isArray(items) ? items.find((entry) => entry.id === itemId) : null;
    if (!item) {
      return {
        ok: false,
        reason: 'unknown_item',
        message: 'Unknown shop item.',
        state: this.getSnapshot(),
      };
    }

    if (this.isItemUnlocked(category, itemId)) {
      return {
        ok: false,
        reason: 'already_owned',
        message: `${item.label} is already unlocked!`,
        state: this.getSnapshot(),
      };
    }

    const price = Number(item.price || 0);
    if (this.state.progression.pawPoints < price) {
      return {
        ok: false,
        reason: 'insufficient_funds',
        required: price,
        balance: this.state.progression.pawPoints,
        message: `Need ${price} pp to buy ${item.label} (you have ${this.state.progression.pawPoints} pp).`,
        state: this.getSnapshot(),
      };
    }

    this.state.progression.pawPoints -= price;
    if (!Array.isArray(this.state.progression.unlocked[category])) {
      this.state.progression.unlocked[category] = [];
    }
    this.state.progression.unlocked[category].push(itemId);

    const state = this.persistAndEmit('shop:purchased', {
      category,
      itemId,
      price,
      pawPoints: this.state.progression.pawPoints,
    });

    return {
      ok: true,
      category,
      itemId,
      price,
      pawPoints: this.state.progression.pawPoints,
      state,
    };
  }

  updateDecor(patch = {}) {
    const updates = [];
    for (const [roomKey, category] of Object.entries(ROOM_KEY_TO_CATALOG)) {
      if (patch[roomKey] === undefined) continue;
      const item = CUSTOMIZATION_CATALOG[category].find((entry) => entry.id === patch[roomKey]);
      if (!item) continue;
      if (!this.isItemUnlocked(category, item.id)) {
        return {
          ok: false,
          reason: 'item_locked',
          category,
          itemId: item.id,
          price: item.price,
          message: `Unlock ${item.label} in the Shop first (${item.price} pp)!`,
          state: this.getSnapshot(),
        };
      }
      updates.push([roomKey, item.id]);
    }

    for (const [roomKey, itemId] of updates) {
      this.state.room[roomKey] = itemId;
    }

    const state = this.persistAndEmit();
    return { ok: true, state };
  }

  updateSettings(patch = {}) {
    const next = { ...this.state.settings };
    if (patch.soundEffects !== undefined) {
      next.soundEffects = clampVolume(patch.soundEffects);
    }
    if (patch.backgroundMusic !== undefined) {
      next.backgroundMusic = clampVolume(patch.backgroundMusic);
    }
    if (patch.showCatOnDesktop !== undefined) {
      next.showCatOnDesktop = Boolean(patch.showCatOnDesktop);
    }
    if (patch.launchAtStartup !== undefined) {
      next.launchAtStartup = Boolean(patch.launchAtStartup);
    }

    const startupChanged = next.launchAtStartup !== this.state.settings.launchAtStartup;
    this.state.settings = next;

    if (startupChanged && typeof this.startupHandler === 'function') {
      try {
        this.startupHandler(next.launchAtStartup);
      } catch {
        // Ignore OS startup registration failures in dev/headless test environments
      }
    }

    const state = this.persistAndEmit('settings:updated', { settings: next });
    return { ok: true, settings: next, state };
  }

  resetSettingsToDefault() {
    return this.updateSettings({ ...DEFAULT_SETTINGS });
  }

  setOverlayRoaming(roaming) {
    this.state.overlay.roaming = Boolean(roaming);
    const state = this.persistAndEmit('overlay:roaming', { roaming: this.state.overlay.roaming });
    return { ok: true, roaming: this.state.overlay.roaming, state };
  }

  toggleOverlayRoaming() {
    return this.setOverlayRoaming(!this.state.overlay.roaming);
  }

  setOverlayPosition(x, y) {
    if (Number.isFinite(Number(x)) && Number.isFinite(Number(y))) {
      this.state.overlay.x = Math.round(Number(x));
      this.state.overlay.y = Math.round(Number(y));
    }
    const state = this.persistAndEmit();
    return { ok: true, state };
  }

  dismissOverlayHintBubble() {
    this.state.overlay.seenHintBubble = true;
    const state = this.persistAndEmit();
    return { ok: true, state };
  }
}

module.exports = {
  PetEngine,
  clampStat,
  clampVolume,
};
