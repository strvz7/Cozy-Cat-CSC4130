const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const WebSocket = require('ws');

const { StateStore } = require('../src/backend/store');
const { PetEngine } = require('../src/backend/petEngine');
const { createBackendServer } = require('../src/backend/server');
const { applyBalanceCsv } = require('../src/backend/balanceConfig');

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'cozy-cat-test-'));
}

describe('StateStore', () => {
  it('loads default state when file does not exist and persists updates', () => {
    const dir = makeTempDir();
    const store = new StateStore(dir);
    const initial = store.load(1000);
    assert.equal(initial.pet.hunger, 5);
    assert.equal(initial.pet.energy, 5);
    assert.equal(initial.pet.mood, 5);
    assert.equal(initial.room.currentRoom, 'living');
    assert.equal(initial.settings.showCatOnDesktop, true);

    initial.pet.hunger = 8;
    store.save(initial);

    const reloaded = store.load(2000);
    assert.equal(reloaded.pet.hunger, 8);
  });
});

describe('PetEngine', () => {
  it('applies living room action deltas, prevents mid-animation spam, and enforces full-bar guards', () => {
    const dir = makeTempDir();
    let now = 100000;
    const engine = new PetEngine({ store: new StateStore(dir), clock: () => now });

    // Feed: +2 hunger (5 -> 7)
    const feed1 = engine.performAction('feed');
    assert.equal(feed1.ok, true);
    assert.equal(feed1.deltas.hunger, 2);
    assert.equal(feed1.state.pet.hunger, 7);

    // Spamming mid-animation is blocked
    const spam = engine.performAction('fish');
    assert.equal(spam.ok, false);
    assert.equal(spam.reason, 'busy');

    // Advance past animation duration
    now += 3000;
    const feed2 = engine.performAction('feed'); // 7 -> 9
    assert.equal(feed2.state.pet.hunger, 9);

    now += 3000;
    const feed3 = engine.performAction('feed'); // 9 -> 10
    assert.equal(feed3.state.pet.hunger, 10);

    // Feeding when already full (10) is blocked with message
    now += 3000;
    const feedBlocked = engine.performAction('feed');
    assert.equal(feedBlocked.ok, false);
    assert.equal(feedBlocked.reason, 'stat_full');
    assert.equal(feedBlocked.message, 'Cat already full, try feeding later');
  });

  it('enforces room constraints and applies bathroom actions accurately', () => {
    const dir = makeTempDir();
    let now = 100000;
    const engine = new PetEngine({ store: new StateStore(dir), clock: () => now });

    const wrongRoom = engine.performAction('bath');
    assert.equal(wrongRoom.ok, false);
    assert.equal(wrongRoom.reason, 'wrong_room');

    engine.switchRoom('bathroom');
    const bath = engine.performAction('bath');
    assert.equal(bath.ok, true);
    assert.equal(bath.state.pet.energy, 6);
    assert.equal(bath.state.pet.mood, 3);

    now += 3000;
    const toilet = engine.performAction('toilet');
    assert.equal(toilet.ok, true);
    assert.equal(toilet.state.pet.hunger, 4);
    assert.equal(toilet.state.pet.mood, 4);

    now += 3000;
    const wash = engine.performAction('wash_hands');
    assert.equal(wash.ok, true);
    assert.equal(wash.state.pet.energy, 7);
  });

  it('applies passive decay capped at 120 minutes', () => {
    const dir = makeTempDir();
    let now = 100000;
    const engine = new PetEngine({ store: new StateStore(dir), clock: () => now });

    // Advance 10 hours (should cap at 120 minutes)
    now += 10 * 60 * 60 * 1000;
    const changed = engine.applyDecay(now);
    assert.equal(changed, true);
    const snap = engine.getSnapshot();
    assert.equal(snap.pet.hunger, 0);
    assert.equal(snap.pet.energy, 0);
    assert.equal(snap.pet.mood, 0);
  });

  it('updates room decor, settings, and resets settings without wiping pet or room progress', () => {
    const dir = makeTempDir();
    let now = 100000;
    let startupCalledWith = null;
    const engine = new PetEngine({
      store: new StateStore(dir),
      clock: () => now,
      startupHandler: (val) => {
        startupCalledWith = val;
      },
    });

    engine.performAction('feed'); // hunger 5 -> 7 (+2 pts => buffer 2/4)
    now += 3000;
    engine.performAction('feed'); // hunger 7 -> 9 (+2 pts => buffer 4 >= 4 => +1 pp, reset 0)
    const decorRes = engine.updateDecor({ wall: 'plain_cream', floor: 'plain_sand', couch: 'none', invalid: 'bad' });
    assert.equal(decorRes.ok, true);
    engine.updateSettings({ soundEffects: 150, backgroundMusic: -10, showCatOnDesktop: false, launchAtStartup: true });

    assert.equal(startupCalledWith, true);
    let snap = engine.getSnapshot();
    assert.equal(snap.settings.soundEffects, 100);
    assert.equal(snap.settings.backgroundMusic, 0);
    assert.equal(snap.settings.showCatOnDesktop, false);
    assert.equal(snap.settings.launchAtStartup, true);
    assert.equal(snap.room.wall, 'plain_cream');
    assert.equal(snap.room.couch, 'none');
    assert.equal(snap.progression.pawPoints, 1);
    assert.equal(snap.progression.recoveryProgress, 0);

    engine.resetSettingsToDefault();
    snap = engine.getSnapshot();
    assert.equal(snap.settings.soundEffects, 50);
    assert.equal(snap.settings.backgroundMusic, 50);
    assert.equal(snap.settings.showCatOnDesktop, true);
    assert.equal(snap.settings.launchAtStartup, false);
    // Pet, room, and progression must remain intact!
    assert.equal(snap.pet.hunger, 9);
    assert.equal(snap.room.wall, 'plain_cream');
    assert.equal(snap.progression.pawPoints, 1);
  });

  it('uses invisible 4-point buffer (max single-stat gain, reset to 0 on >= 4) with natural-decay anti-gaming', () => {
    const dir = makeTempDir();
    let now = 100000;
    const engine = new PetEngine({ store: new StateStore(dir), clock: () => now });

    // Fish (+1 hunger, +1 mood) counts as max(1, 1) = 1 point
    const fish1 = engine.performAction('fish');
    assert.equal(fish1.ok, true);
    assert.equal(fish1.earnedPp, 0);
    assert.equal(fish1.state.progression.pawPoints, 0);
    assert.equal(fish1.state.progression.recoveryProgress, 1);

    // Sleep (+3 energy, -1 hunger) counts as max(3, 0) = 3 points => 1 + 3 = 4 >= 4 => +1 pp, reset to 0!
    now += 3000;
    const sleep1 = engine.performAction('sleep');
    assert.equal(sleep1.earnedPp, 1);
    assert.equal(sleep1.state.progression.pawPoints, 1);
    assert.equal(sleep1.state.progression.recoveryProgress, 0);

    // Overflow discards remainder (reset to 0, no carry-over):
    // Play (+2 mood, -1 energy) => 2 pts; Feed (+2 hunger) => 4 => +1 pp, reset 0;
    // Wait: test actual overflow 3 + 2 = 5 => +1 pp, reset 0!
    now += 3000;
    engine.state.pet.energy = 2;
    engine.state.pet.naturalDecay.energy = 8;
    const sleep2 = engine.performAction('sleep'); // +3 pts => buffer 3/4, 0 pp
    assert.equal(sleep2.earnedPp, 0);
    assert.equal(sleep2.state.progression.recoveryProgress, 3);

    now += 3000;
    const feedOverflow = engine.performAction('feed'); // +2 pts => 3 + 2 = 5 >= 4 => +1 pp, buffer resets to 0 (NOT 1!)
    assert.equal(feedOverflow.earnedPp, 1);
    assert.equal(feedOverflow.state.progression.pawPoints, 2);
    assert.equal(feedOverflow.state.progression.recoveryProgress, 0);

    // Anti-gaming: action-induced hunger loss (from sleep) does NOT add naturalDecay or buffer points
    engine.state.pet.hunger = 8;
    engine.state.pet.naturalDecay.hunger = 0;
    now += 3000;
    const farmFeed = engine.performAction('feed'); // hunger 8->10, naturalDecay was 0
    assert.equal(farmFeed.ok, true);
    assert.equal(farmFeed.earnedPp, 0);
    assert.equal(farmFeed.state.progression.pawPoints, 2);
    assert.equal(farmFeed.state.progression.recoveryProgress, 0);

    // After 10 minutes of real time decay, naturalDecay replenishes (hunger -2.5)
    now += 10 * 60 * 1000;
    const feedAfterDecay = engine.performAction('feed'); // +2 natural hunger => buffer 2/4, 0 pp
    assert.equal(feedAfterDecay.ok, true);
    assert.equal(feedAfterDecay.earnedPp, 0);
    assert.equal(feedAfterDecay.state.progression.recoveryProgress, 2);
  });

  it('locks shop items until purchased and deducts Paw Points accurately', () => {
    const dir = makeTempDir();
    let now = 100000;
    const engine = new PetEngine({ store: new StateStore(dir), clock: () => now });

    // Locked item cannot be equipped before purchase
    const lockedRes = engine.updateDecor({ wall: 'soft_sage' });
    assert.equal(lockedRes.ok, false);
    assert.equal(lockedRes.reason, 'item_locked');
    assert.equal(engine.getSnapshot().room.wall, 'warm_brown');

    // Purchasing without enough pp fails
    const poorBuy = engine.purchaseItem('walls', 'soft_sage');
    assert.equal(poorBuy.ok, false);
    assert.equal(poorBuy.reason, 'insufficient_funds');

    // Earn 10 pp via natural care interactions
    engine.state.progression.pawPoints = 10;
    const buyOk = engine.purchaseItem('walls', 'soft_sage');
    assert.equal(buyOk.ok, true);
    assert.equal(buyOk.pawPoints, 0);
    assert.ok(buyOk.state.progression.unlocked.walls.includes('soft_sage'));

    // Now equipping works
    const equipOk = engine.updateDecor({ wall: 'soft_sage' });
    assert.equal(equipOk.ok, true);
    assert.equal(equipOk.state.room.wall, 'soft_sage');

    // Buying again fails with already_owned
    const dupBuy = engine.purchaseItem('walls', 'soft_sage');
    assert.equal(dupBuy.ok, false);
    assert.equal(dupBuy.reason, 'already_owned');
  });

  it('transitions archetypes from care habits/toys and enforces archetype quirks & shop toys', () => {
    const dir = makeTempDir();
    let now = 100000;
    const engine = new PetEngine({ store: new StateStore(dir), clock: () => now });

    assert.equal(engine.getSnapshot().personality.current, 'default');

    // Regular Feed (kibble) pushes 'default' tags and must NOT trigger Fat Cat
    engine.state.pet.hunger = 0;
    engine.performAction('feed');
    now += 5000;
    engine.performAction('feed');
    now += 5000;
    engine.performAction('feed');
    assert.equal(engine.getSnapshot().personality.current, 'default');
    assert.equal(engine.getSnapshot().personality.historyCount, 3);

    // Fish snacks (2 fat tags each => 2 fish = 4 tags >= 4) trigger Fat Cat!
    now += 5000;
    engine.performAction('fish');
    now += 5000;
    const fatTrigger = engine.performAction('fish');
    assert.equal(fatTrigger.ok, true);
    assert.equal(fatTrigger.personalityChanged, 'fat');
    assert.equal(fatTrigger.state.personality.current, 'fat');

    // Balanced care (Feed / Sleep / Pet) returns a specialized cat back to Default!
    engine.state.pet.hunger = 2;
    engine.state.pet.energy = 2;
    engine.state.pet.mood = 2;
    now += 5000;
    engine.performAction('pet');
    now += 5000;
    engine.performAction('sleep');
    now += 5000;
    const backToDefault = engine.performAction('feed');
    assert.equal(backToDefault.ok, true);
    assert.equal(backToDefault.personalityChanged, 'default');
    assert.equal(backToDefault.state.personality.current, 'default');

    // Pampered quirks: refuses non-teddy toys & refuses kibble when hunger >= 5
    engine.state.personality = { current: 'pampered', history: Array(4).fill('pampered') };
    engine.state.pet.hunger = 6;
    engine.state.pet.mood = 5;
    now += 5000;
    const refuseKibble = engine.performAction('feed');
    assert.equal(refuseKibble.ok, false);
    assert.equal(refuseKibble.reason, 'archetype_refusal');
    assert.equal(refuseKibble.bubble, 'refuse');

    const refuseYarn = engine.performAction('play');
    assert.equal(refuseYarn.ok, false);
    assert.equal(refuseYarn.reason, 'archetype_refusal');

    // Buy and equip Teddy Bear => Pampered happily plays for +3 Mood!
    engine.state.progression.pawPoints = 12;
    assert.equal(engine.purchaseItem('toys', 'teddy_bear').ok, true);
    assert.equal(engine.updateDecor({ equippedToy: 'teddy_bear' }).ok, true);
    const teddyPlay = engine.performAction('play');
    assert.equal(teddyPlay.ok, true);
    assert.equal(teddyPlay.toyId, 'teddy_bear');
    assert.equal(teddyPlay.deltas.mood, 3);

    // Energetic quirk: refuses sleep when energy > 7
    engine.state.personality = { current: 'energetic', history: Array(8).fill('energetic') };
    engine.state.pet.energy = 8;
    now += 5000;
    const refuseSleep = engine.performAction('sleep');
    assert.equal(refuseSleep.ok, false);
    assert.equal(refuseSleep.reason, 'archetype_refusal');
  });
});

describe('HTTP & WebSocket Backend Server', () => {
  it('serves state, executes actions, broadcasts WS updates, and handles overlay commands', async () => {
    const dir = makeTempDir();
    let now = 500000;
    const engine = new PetEngine({ store: new StateStore(dir), clock: () => now });
    let openRoomCalled = false;
    let sendDesktopCalled = false;
    let quitCalled = false;

    const srv = createBackendServer({
      engine,
      port: 0,
      onOpenRoom: () => { openRoomCalled = true; },
      onSendToDesktop: () => { sendDesktopCalled = true; },
      onQuitApp: () => { quitCalled = true; },
    });

    const info = await srv.start();
    const ws = new WebSocket(info.wsUrl);
    try {
      const messages = [];
      await new Promise((resolve, reject) => {
        ws.once('error', reject);
        ws.on('message', (raw) => {
          messages.push(JSON.parse(raw.toString()));
          if (messages.length === 1) resolve();
        });
      });

      assert.equal(messages[0].type, 'state:update');
      assert.equal(messages[0].data.pet.mood, 5);

      // Pet from overlay (+1 natural mood bar => 1/3 progress, 0 pp yet)
      const petRes = await fetch(`${info.baseUrl}/api/actions/pet`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: 'overlay' }),
      });
      const petJson = await petRes.json();
      assert.equal(petJson.ok, true);
      assert.equal(petJson.earnedPp, 0);
      assert.equal(petJson.state.pet.mood, 6);
      assert.equal(petJson.state.progression.recoveryProgress, 1);
      assert.equal(petJson.state.progression.pawPoints, 0);

      // Locked decor rejected with HTTP 403
      const lockedRoomRes = await fetch(`${info.baseUrl}/api/room`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ floor: 'dark_oak' }),
      });
      assert.equal(lockedRoomRes.status, 403);
      const lockedRoomJson = await lockedRoomRes.json();
      assert.equal(lockedRoomJson.reason, 'item_locked');

      // Shop buy fails with 409 when insufficient pp, succeeds when affordable
      const buyFailRes = await fetch(`${info.baseUrl}/api/shop/buy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: 'floors', itemId: 'dark_oak' }),
      });
      assert.equal(buyFailRes.status, 409);

      engine.state.progression.pawPoints = 8;
      const buyOkRes = await fetch(`${info.baseUrl}/api/shop/buy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: 'floors', itemId: 'dark_oak' }),
      });
      assert.equal(buyOkRes.status, 200);
      const buyOkJson = await buyOkRes.json();
      assert.equal(buyOkJson.ok, true);
      assert.equal(buyOkJson.pawPoints, 0);

      // Roaming toggle
      const roamRes = await fetch(`${info.baseUrl}/api/overlay/roaming`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const roamJson = await roamRes.json();
      assert.equal(roamJson.roaming, false);

      // Overlay IPC callbacks
      await fetch(`${info.baseUrl}/api/overlay/open-room`, { method: 'POST' });
      await fetch(`${info.baseUrl}/api/overlay/send-to-desktop`, { method: 'POST' });
      await fetch(`${info.baseUrl}/api/overlay/quit`, { method: 'POST' });
      await new Promise((r) => setTimeout(r, 30));

      assert.equal(openRoomCalled, true);
      assert.equal(sendDesktopCalled, true);
      assert.equal(quitCalled, true);

      // Ensure WS received action:started
      assert.ok(messages.some((m) => m.type === 'action:started' && m.data.actionId === 'pet'));
    } finally {
      ws.close();
      await srv.stop();
      engine.stop();
    }
  });

  it('supports removable admin routes for stats, gold, and full state reset when src/admin exists', async () => {
    const adminRoutesPath = path.resolve(__dirname, '../src/admin/adminRoutes.js');
    if (!fs.existsSync(adminRoutesPath)) {
      return;
    }

    const dir = makeTempDir();
    let now = 500000;
    const engine = new PetEngine({ store: new StateStore(dir), clock: () => now });
    const srv = createBackendServer({ engine, port: 0 });
    const info = await srv.start();

    try {
      const stateRes = await fetch(`${info.baseUrl}/api/state`);
      const stateJson = await stateRes.json();
      assert.equal(stateJson.adminEnabled, true);

      const panelRes = await fetch(`${info.baseUrl}/api/admin/panel.js`);
      assert.equal(panelRes.status, 200);
      const panelText = await panelRes.text();
      assert.ok(panelText.includes("REQUIRED_KEYS = ['1', '2', '9', '0']"));

      // 1. Set bar values
      const statsRes = await fetch(`${info.baseUrl}/api/admin/stats`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hunger: 2, energy: 8.5, mood: 1, syncNaturalDecay: true }),
      });
      const statsJson = await statsRes.json();
      assert.equal(statsJson.ok, true);
      assert.equal(statsJson.state.pet.hunger, 2);
      assert.equal(statsJson.state.pet.energy, 8.5);
      assert.equal(statsJson.state.pet.mood, 1);
      assert.equal(statsJson.state.pet.naturalDecay.hunger, 8);

      // 2. Set gold (Paw Points)
      const goldRes = await fetch(`${info.baseUrl}/api/admin/gold`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gold: 150 }),
      });
      const goldJson = await goldRes.json();
      assert.equal(goldJson.ok, true);
      assert.equal(goldJson.pawPoints, 150);
      assert.equal(goldJson.state.progression.pawPoints, 150);

      // Buy an item then test full reset
      await fetch(`${info.baseUrl}/api/shop/buy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: 'walls', itemId: 'soft_sage' }),
      });

      // 3. Set archetype via admin
      const archRes = await fetch(`${info.baseUrl}/api/admin/personality`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archetype: 'energetic' }),
      });
      const archJson = await archRes.json();
      assert.equal(archJson.ok, true);
      assert.equal(archJson.state.personality.current, 'energetic');
      assert.equal(archJson.state.personality.historyCount, 12);

      // 4. Reset state
      const resetRes = await fetch(`${info.baseUrl}/api/admin/reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const resetJson = await resetRes.json();
      assert.equal(resetJson.ok, true);
      assert.equal(resetJson.state.pet.hunger, 5);
      assert.equal(resetJson.state.pet.energy, 5);
      assert.equal(resetJson.state.pet.mood, 5);
      assert.equal(resetJson.state.progression.pawPoints, 0);
      assert.equal(resetJson.state.progression.unlocked.walls.includes('soft_sage'), false);
    } finally {
      await srv.stop();
      engine.stop();
    }
  });
});

describe('Assets & File Integrity', () => {
  it('has all required local and Figma assets present and non-empty', () => {
    const root = path.resolve(__dirname, '..');
    const required = [
      'assets/figma/ic_bowl.png',
      'assets/figma/ic_fish.png',
      'assets/figma/ic_yarn.png',
      'assets/figma/ic_heart.png',
      'assets/figma/ic_bed.png',
      'assets/figma/ic_decorate.png',
      'assets/figma/ic_gear.png',
      'assets/figma/ic_x.png',
      'assets/figma/ic_paw_point.png',
      'assets/figma/ic_lock.png',
      'assets/figma/ic_shop.png',
      'assets/figma/arrow_right.png',
      'assets/figma/w_brown.png',
      'assets/figma/f_tan.png',
      'assets/figma/i_window.png',
      'assets/figma/i_sofa.png',
      'assets/figma/i_bookshelf.png',
      'assets/figma/i_fire_off.png',
      'assets/figma/bath_tub_icon.png',
      'assets/figma/bath_toilet_icon.png',
      'assets/figma/bath_sink_icon.png',
      'assets/cat/sidewalk.png',
      'assets/cat/sideidle.png',
      'assets/cat/sitting.png',
      'assets/cat/sleeping.png',
      'assets/cat/catwithyarn.png',
      'assets/cat/cat_fat_idle.png',
      'assets/cat/cat_energetic_idle.png',
      'assets/cat/cat_pampered_idle.png',
      'assets/cat/cat_foodie_walk.png',
      'assets/cat/cat_zoomie_run.png',
      'assets/cat/cat_pounce.png',
      'assets/cat/cat_drag.png',
      'assets/cat/fx_sparkle.png',
      'assets/cat/bubble_hangry.png',
      'assets/cat/bubble_refuse.png',
      'assets/cat/fat/c6_sit_1_fat.png',
      'assets/cat/energetic/c6_sit_1.png',
      'assets/toys/toy_fish.png',
      'assets/toys/toy_mouse.png',
      'assets/toys/toy_rod.png',
      'assets/toys/toy_teddy.png',
      'assets/actions/eat/frame_0.png',
      'assets/actions/fish/frame_0.png',
      'assets/actions/pet/frame_0.png',
      'assets/actions/bath/frame_0.png',
      'assets/actions/toilet/frame_0.png',
      'assets/actions/wash_hands/frame_0.png',
      'assets/audio/cat_meow.mp3',
      'assets/audio/cat_purr.mp3',
      'config/game_balance.csv',
      'config/GAME_BALANCE_GUIDE.txt',
      'GAME_GUIDE.md',
      'node_modules/@fontsource/pixelify-sans/400.css',
    ];
    for (const rel of required) {
      const full = path.join(root, rel);
      assert.ok(fs.existsSync(full), `Missing asset: ${rel}`);
      assert.ok(fs.statSync(full).size > 0, `Empty asset: ${rel}`);
    }

    const indexHtml = fs.readFileSync(path.join(root, 'src/renderer/room/index.html'), 'utf8');
    const roomJs = fs.readFileSync(path.join(root, 'src/renderer/room/room.js'), 'utf8');
    assert.ok(indexHtml.includes('id="living-sprite-anim"'), 'Dedicated spritesheet container missing');
    assert.ok(roomJs.includes("getElementById('living-sprite-anim')"), 'play/sleep should render in living-sprite-anim');
  });

  it('loads balance overrides cleanly from a custom CSV file', () => {
    const dir = makeTempDir();
    const csvPath = path.join(dir, 'custom.csv');
    fs.writeFileSync(
      csvPath,
      [
        'section,id,field,value,notes',
        'economy,pp,recovery_bars_threshold,6,test',
        'decay,global,hunger_per_min,0.5,test',
        'personality,rules,min_count,5,test',
        'action,bath,mood,-3,test',
        'toy,teddy_bear,price,25,test',
        'archetype,energetic,cursor_follow_speed,6.2,test',
        'shop_wall,soft_sage,price,3,test',
      ].join('\n'),
      'utf8'
    );

    const mockDefaults = {
      PP_RECOVERY_BARS_THRESHOLD: 4,
      OFFLINE_DECAY_CAP_MINUTES: 120,
      PERSONALITY_WINDOW_SIZE: 12,
      PERSONALITY_MIN_COUNT: 4,
      PERSONALITY_HYSTERESIS: 2,
      DECAY_PER_MINUTE: { hunger: 0.25, energy: 0.2, mood: 0.22 },
      ACTIONS: {
        bath: { id: 'bath', label: 'Bath', deltas: { energy: 1, mood: -2 }, durationMs: 2400, traitTags: ['pampered'] },
      },
      CUSTOMIZATION_CATALOG: {
        walls: [{ id: 'soft_sage', price: 10 }],
        floors: [],
        couches: [],
        fireplaces: [],
        bookshelves: [],
        toys: [{ id: 'teddy_bear', label: 'Teddy bear', price: 12, deltas: { mood: 2, energy: 1 }, traitTags: ['pampered'] }],
      },
      ARCHETYPES: {
        energetic: { decayMultiplier: { hunger: 1, energy: 1.2, mood: 1 }, speedMultiplier: 1.45, cursorFollowSpeed: 4.6 },
      },
    };

    const out = applyBalanceCsv(mockDefaults, csvPath);
    assert.equal(out.PP_RECOVERY_BARS_THRESHOLD, 6);
    assert.equal(out.DECAY_PER_MINUTE.hunger, 0.5);
    assert.equal(out.PERSONALITY_MIN_COUNT, 5);
    assert.equal(out.ACTIONS.bath.deltas.mood, -3);
    assert.equal(out.CUSTOMIZATION_CATALOG.toys[0].price, 25);
    assert.equal(out.ARCHETYPES.energetic.cursorFollowSpeed, 6.2);
    assert.equal(out.CUSTOMIZATION_CATALOG.walls[0].price, 3);
  });
});
