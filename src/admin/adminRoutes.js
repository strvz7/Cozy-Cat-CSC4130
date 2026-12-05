const fs = require('fs');
const path = require('path');
const { STAT_MIN, STAT_MAX, ARCHETYPES, PERSONALITY_WINDOW_SIZE } = require('../backend/constants');
const { createInitialState } = require('../backend/store');

function clampBar(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.max(STAT_MIN, Math.min(STAT_MAX, Number(num.toFixed(2))));
}

/**
 * Mounts removable developer/testing admin endpoints onto the Express app.
 * Deleting the `src/admin` folder removes all admin endpoints and UI cleanly.
 */
function mountAdminRoutes({ app, engine }) {
  const panelPath = path.join(__dirname, 'panel.js');

  app.get('/api/admin/panel.js', (_req, res) => {
    if (!fs.existsSync(panelPath)) {
      return res.status(404).type('text/plain').send('// Admin panel not found');
    }
    return res.type('application/javascript; charset=utf-8').sendFile(panelPath);
  });

  app.post('/api/admin/stats', (req, res) => {
    const body = req.body || {};
    const syncNaturalDecay = body.syncNaturalDecay !== false;
    const now = engine.clock();

    if (!engine.state.pet.naturalDecay) {
      engine.state.pet.naturalDecay = { hunger: 0, energy: 0, mood: 0 };
    }

    for (const stat of ['hunger', 'energy', 'mood']) {
      if (body[stat] === undefined) continue;
      const next = clampBar(body[stat]);
      if (next === null) {
        return res.status(400).json({
          ok: false,
          reason: 'invalid_stat',
          message: `Invalid value for ${stat}.`,
        });
      }
      engine.state.pet[stat] = next;
      const maxDecay = Number(Math.max(0, STAT_MAX - next).toFixed(2));
      if (syncNaturalDecay) {
        engine.state.pet.naturalDecay[stat] = maxDecay;
      } else {
        const curDecay = Number(engine.state.pet.naturalDecay[stat] || 0);
        engine.state.pet.naturalDecay[stat] = Math.min(curDecay, maxDecay);
      }
    }

    engine.state.pet.lastDecayAt = now;
    const state = engine.persistAndEmit();
    return res.json({ ok: true, state });
  });

  app.post('/api/admin/gold', (req, res) => {
    const body = req.body || {};
    const raw = body.gold !== undefined ? body.gold : body.pawPoints;
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0) {
      return res.status(400).json({
        ok: false,
        reason: 'invalid_gold',
        message: 'Gold (pp) must be a non-negative number.',
      });
    }
    const nextGold = Math.floor(num);
    engine.state.progression.pawPoints = nextGold;
    const state = engine.persistAndEmit();
    return res.json({ ok: true, pawPoints: nextGold, state });
  });

  app.post('/api/admin/personality', (req, res) => {
    const body = req.body || {};
    const archetype = body.archetype;
    if (!archetype || !ARCHETYPES[archetype]) {
      return res.status(400).json({
        ok: false,
        reason: 'invalid_archetype',
        message: 'Archetype must be default, fat, energetic, or pampered.',
      });
    }
    const prevDiscovered =
      (engine.state.personality && Array.isArray(engine.state.personality.discovered))
        ? engine.state.personality.discovered
        : ['default'];
    const discovered = Array.from(new Set([...prevDiscovered, 'default', archetype]));
    engine.state.personality = {
      current: archetype,
      history: Array(PERSONALITY_WINDOW_SIZE).fill(archetype),
      discovered,
    };
    const state = engine.persistAndEmit();
    return res.json({ ok: true, archetype, state });
  });

  app.post('/api/admin/reset', (_req, res) => {
    if (engine._actionTimer) {
      clearTimeout(engine._actionTimer);
      engine._actionTimer = null;
    }
    engine.activeAction = null;
    engine.state = createInitialState(engine.clock());
    const state = engine.persistAndEmit();
    return res.json({ ok: true, state });
  });
}

module.exports = { mountAdminRoutes };
