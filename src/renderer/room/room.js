const LIVING_BUTTONS = [
  { id: 'feed', icon: '../../../assets/figma/ic_bowl.png', title: 'Feed', desc: '+2 Hunger' },
  { id: 'fish', icon: '../../../assets/figma/ic_fish.png', title: 'Fish', desc: '+1 Hunger, +1 Mood' },
  { id: 'play', icon: '../../../assets/figma/ic_yarn.png', title: 'Play', desc: '+2 Mood, -1 Energy' },
  { id: 'pet', icon: '../../../assets/figma/ic_heart.png', title: 'Pet', desc: '+1 Mood' },
  { id: 'sleep', icon: '../../../assets/figma/ic_bed.png', title: 'Sleep', desc: '+3 Energy, -1 Hunger' },
  { id: 'decorate', icon: '../../../assets/figma/ic_decorate.png', title: 'Inventory', desc: 'Toys, furniture, walls & floors' },
  { id: 'settings', icon: '../../../assets/figma/ic_gear.png', title: 'Settings', desc: 'Audio, desktop overlay & startup' },
];

const BATHROOM_BUTTONS = [
  { id: 'bath', icon: '../../../assets/figma/bath_tub_icon.png', title: 'Bath', desc: '+1 Energy, -2 Mood' },
  { id: 'toilet', icon: '../../../assets/figma/bath_toilet_icon.png', title: 'Toilet', desc: '+1 Mood, -1 Hunger' },
  { id: 'wash_hands', icon: '../../../assets/figma/bath_sink_icon.png', title: 'Wash Hands', desc: '+1 Energy' },
  { id: 'pet', icon: '../../../assets/figma/ic_heart.png', title: 'Pet', desc: '+1 Mood' },
  { id: 'settings', icon: '../../../assets/figma/ic_gear.png', title: 'Settings', desc: 'Audio, desktop overlay & startup' },
];

const COUCH_ASSETS = {
  original: '../../../assets/figma/i_sofa.png',
  ash_gray: '../../../assets/figma/furn_couch_2.png',
  none: null,
};

const FIREPLACE_ASSETS = {
  original: '../../../assets/figma/i_fire_off.png',
  stone: '../../../assets/figma/furn_fire_2.png',
  terracotta: '../../../assets/figma/furn_fire_3.png',
  slate: '../../../assets/figma/furn_fire_4.png',
  none: null,
};

const BOOKSHELF_ASSETS = {
  original: '../../../assets/figma/i_bookshelf.png',
  pastel: '../../../assets/figma/furn_shelf_2.png',
  oak_cabinet: '../../../assets/figma/furn_shelf_3.png',
  white_shelf: '../../../assets/figma/furn_shelf_4.png',
  white_cabinet: '../../../assets/figma/furn_shelf_5.png',
  walnut_cabinet: '../../../assets/figma/furn_shelf_6.png',
  none: null,
};

const TOY_ASSETS = {
  yarn: '../../../assets/figma/ic_yarn.png',
  fish_doll: '../../../assets/toys/toy_fish.png',
  mouse: '../../../assets/toys/toy_mouse.png',
  fishing_rod: '../../../assets/toys/toy_rod.png',
  teddy_bear: '../../../assets/toys/toy_teddy.png',
};

const ACTION_SPRITES = {
  eat: {
    frames: [0, 1, 2, 3, 4].map((i) => `../../../assets/actions/eat/frame_${i}.png`),
    intervalMs: 320,
    style: { left: '382px', top: '348px', width: '192px', height: '125px' },
    hideIds: ['living-bowl'],
  },
  fish: {
    frames: [0, 1, 2, 3, 4].map((i) => `../../../assets/actions/fish/frame_${i}.png`),
    intervalMs: 320,
    style: { left: '365px', top: '356px', width: '199px', height: '128px' },
    hideIds: ['living-bowl'],
  },
  pet: {
    frames: [0, 1, 2, 3, 4].map((i) => `../../../assets/actions/pet/frame_${i}.png`),
    intervalMs: 280,
    styleLiving: { left: '442px', top: '364px', width: '108px', height: '112px' },
    styleBath: { left: '332px', top: '340px', width: '108px', height: '112px' },
    hideIds: [],
  },
  bath: {
    frames: [0, 1, 2, 3, 4, 5].map((i) => `../../../assets/actions/bath/frame_${i}.png`),
    intervalMs: 320,
    style: { left: '566px', top: '188px', width: '256px', height: '192px' },
    hideIds: ['bath-tub'],
  },
  toilet: {
    frames: [0, 1, 2, 3, 4, 5, 6].map((i) => `../../../assets/actions/toilet/frame_${i}.png`),
    intervalMs: 280,
    style: { left: '296px', top: '198px', width: '168px', height: '172px' },
    hideIds: ['bath-toilet'],
  },
  wash_hands: {
    frames: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `../../../assets/actions/wash_hands/frame_${i}.png`),
    intervalMs: 240,
    style: { left: '96px', top: '188px', width: '176px', height: '180px' },
    hideIds: ['bath-sink', 'bath-cabinet', 'bath-rug-sink'],
  },
};

class RoomController {
  constructor() {
    this.config = null;
    this.state = null;
    this.ws = null;
    this.audio = new window.CozyAudio();
    this.buildMode = false;
    this.buildTab = 'toys';
    this.shopOpen = false;
    this.shopTab = 'all';
    this.guideOpen = false;
    this.shopVisited = false;
    this.onboardingStep = 0;
    this.settingsOpen = false;
    this.settingsDraft = null;
    this.settingsSnapshotOnOpen = null;
    this.bannerTimer = null;
    this.ppDeltaTimer = null;
    this.deltaTimers = {};
    this.idleFrame = 0;
    this.animTimer = null;
    this.animEndTimer = null;
    this.hiddenDuringAnim = [];
    this._localAnimPlaying = false;
    this._petAnimActive = false;
    this.holdingToyOnCursor = false;
    this.refuseBubbleTimer = null;
    this.toyMenuHideTimer = null;
    this._lastDustAt = 0;
    this._lastPassiveHeartAt = 0;
    this.livingPointer = {
      inside: false,
      overButton: false,
      x: 480,
      y: 390,
      lastMovedAt: 0,
    };
    this.roomRoam = {
      rafId: null,
      living: {
        x: 446,
        y: 374,
        targetX: 446,
        targetY: 374,
        facing: 1,
        mode: 'idle', // 'idle' | 'walk' | 'jump'
        modeUntil: Date.now() + 2200,
        frame: 0,
        lastFrameAt: 0,
        jumpStartAt: 0,
        jumpDurationMs: 640,
        jumpStartX: 446,
        jumpTargetX: 446,
      },
      bathroom: {
        x: 336,
        y: 350,
        targetX: 336,
        targetY: 350,
        facing: 1,
        mode: 'idle',
        modeUntil: Date.now() + 2600,
        frame: 0,
        lastFrameAt: 0,
        jumpStartAt: 0,
        jumpDurationMs: 640,
        jumpStartX: 336,
        jumpTargetX: 336,
      },
    };
    this.toyChase = {
      active: false,
      rafId: null,
      pointerX: 520,
      pointerY: 390,
      catX: 446,
      catY: 374,
      facing: 1,
      lastHeartAt: 0,
      lastFrameAt: 0,
      frame: 0,
      onMove: null,
    };
  }

  async init() {
    this.config = await window.cozyApi.getConfig();
    this.updateViewportScale();
    window.addEventListener('resize', () => this.updateViewportScale());
    this.bindWindowControls();
    this.bindEvents();
    await this.fetchState();
    this.connectWebSocket();
    this.startIdleLoop();
    this.initOnboarding();
  }

  updateViewportScale() {
    const app = document.getElementById('app');
    if (!app) return;
    const scale = Math.min(window.innerWidth / 960, window.innerHeight / 640);
    app.style.transform = Math.abs(scale - 1) < 0.002 ? 'none' : `scale(${scale})`;
  }

  getLocalStageCoords(el, clientX, clientY) {
    const rect = el.getBoundingClientRect();
    const scaleX = rect.width && el.offsetWidth ? rect.width / el.offsetWidth : 1;
    const scaleY = rect.height && el.offsetHeight ? rect.height / el.offsetHeight : 1;
    return {
      x: (clientX - rect.left) / scaleX,
      y: (clientY - rect.top) / scaleY,
    };
  }

  initOnboarding() {
    try {
      if (localStorage.getItem('cozy_room_onboarded') === '1') return;
    } catch {
      return;
    }
    this.onboardingStep = 1;
    this.renderOnboarding();
  }

  renderOnboarding() {
    const card = document.getElementById('room-onboarding-tip');
    if (!card) return;
    const tips = [
      'Care for Cozy Cat on the left rail to earn Paw Points (pp).',
      'Open Shop or Inventory to unlock room decor & toys.',
      'Click ? beside your cat badge up top to view all 4 cat variations!',
    ];
    if (this.onboardingStep < 1 || this.onboardingStep > tips.length) {
      card.classList.add('hidden');
      return;
    }
    document.getElementById('onboarding-step').textContent = `${this.onboardingStep} / ${tips.length}`;
    document.getElementById('onboarding-text').textContent = tips[this.onboardingStep - 1];
    document.getElementById('btn-onboarding-next').textContent =
      this.onboardingStep === tips.length ? 'Got it!' : 'Next';
    card.classList.remove('hidden');
  }

  dismissOnboarding() {
    this.onboardingStep = 0;
    try {
      localStorage.setItem('cozy_room_onboarded', '1');
    } catch {}
    this.renderOnboarding();
  }

  async fetchState() {
    const res = await fetch(`${this.config.baseUrl}/api/state`);
    const data = await res.json();
    if (data.ok) {
      this.applyState(data.state);
      if (data.adminEnabled && !this._adminLoaded) {
        this._adminLoaded = true;
        window.__cozyRoomAdminHost = {
          baseUrl: this.config.baseUrl,
          getState: () => this.state,
          applyState: (nextState) => this.applyState(nextState),
          showBanner: (msg) => this.showBanner(msg),
          resetOnboarding: () => {
            try {
              localStorage.removeItem('cozy_room_onboarded');
            } catch {}
            this.onboardingStep = 1;
            this.renderOnboarding();
          },
        };
        const script = document.createElement('script');
        script.src = `${this.config.baseUrl}/api/admin/panel.js`;
        document.body.appendChild(script);
      }
    }
  }

  connectWebSocket() {
    this.ws = new WebSocket(this.config.wsUrl);
    this.ws.onmessage = (evt) => {
      const msg = JSON.parse(evt.data);
      if (msg.type === 'state:update') {
        this.applyState(msg.data);
      } else if (msg.type === 'action:started') {
        this.applyState(msg.data.state);
        this.onActionStarted(msg.data);
      } else if (msg.type === 'action:blocked') {
        this.audio.playAction('blocked');
        if (msg.data.bubble === 'refuse') {
          this.showReactionBubble('refuse', 2200);
        }
        this.showBanner(msg.data.message);
      } else if (msg.type === 'shop:purchased') {
        this.applyState(msg.data.state);
      }
    };
    this.ws.onclose = () => {
      setTimeout(() => this.connectWebSocket(), 1500);
    };
  }

  bindWindowControls() {
    const maxBtn = document.getElementById('btn-maximize-app');
    if (maxBtn && window.cozyApi.onWindowStateChange) {
      window.cozyApi.onWindowStateChange(({ maximized }) => {
        maxBtn.innerHTML = maximized
          ? '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M4 1h7v7H9v3H1V4h3V1zm2 2v1h3v3h1V3H6zM3 6v3h4V6H3z" fill="currentColor" /></svg>'
          : '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 2h8v8H2V2zm2 2v4h4V4H4z" fill="currentColor" /></svg>';
        maxBtn.title = maximized ? 'Restore Down' : 'Maximize';
        maxBtn.setAttribute('aria-label', maxBtn.title);
      });
    }
  }

  bindEvents() {
    document.getElementById('btn-minimize-app').addEventListener('click', () => {
      window.cozyApi.minimizeRoomWindow();
    });

    document.getElementById('btn-maximize-app').addEventListener('click', () => {
      window.cozyApi.toggleMaximizeRoomWindow();
    });

    document.getElementById('btn-close-app').addEventListener('click', () => {
      if (this.settingsOpen) return;
      window.cozyApi.closeRoomWindow();
    });

    document.getElementById('hud-archetype-pill').addEventListener('click', () => {
      this.guideOpen = !this.guideOpen;
      this.render();
    });

    document.getElementById('btn-guide-close').addEventListener('click', () => {
      this.guideOpen = false;
      this.render();
    });

    document.getElementById('archetype-guide-modal').addEventListener('click', (e) => {
      if (e.target.id === 'archetype-guide-modal') {
        this.guideOpen = false;
        this.render();
      }
    });

    document.getElementById('btn-onboarding-skip').addEventListener('click', () => {
      this.dismissOnboarding();
    });

    document.getElementById('btn-onboarding-next').addEventListener('click', () => {
      if (this.onboardingStep >= 3) {
        this.dismissOnboarding();
      } else {
        this.onboardingStep += 1;
        this.renderOnboarding();
      }
    });

    document.getElementById('btn-to-bathroom').addEventListener('click', () => this.switchRoom('bathroom'));
    document.getElementById('btn-to-living').addEventListener('click', () => this.switchRoom('living'));

    document.getElementById('living-cat').addEventListener('click', () => this.triggerAction('pet'));
    document.getElementById('bath-cat').addEventListener('click', () => this.triggerAction('pet'));

    document.querySelectorAll('.build-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        this.buildTab = tab.dataset.tab;
        this.renderBuildMode();
      });
    });

    document.getElementById('btn-build-done').addEventListener('click', () => {
      this.buildMode = false;
      this.render();
    });

    const toyQuickMenu = document.getElementById('toy-quick-menu');
    if (toyQuickMenu) {
      toyQuickMenu.addEventListener('mouseenter', () => {
        clearTimeout(this.toyMenuHideTimer);
        this.previewActionStats('play');
      });
      toyQuickMenu.addEventListener('mouseleave', () => {
        this.scheduleHideToyMenu();
      });
    }

    // Equipped toy custom cursor + gentle cat attraction inside Living Room
    const livingView = document.getElementById('view-living');
    if (livingView) {
      livingView.addEventListener('mousemove', (e) => {
        const pos = this.getLocalStageCoords(livingView, e.clientX, e.clientY);
        this.livingPointer.inside = true;
        this.livingPointer.overButton = Boolean(e.target.closest('button'));
        this.livingPointer.x = Math.max(20, Math.min(836, pos.x));
        this.livingPointer.y = Math.max(20, Math.min(518, pos.y));
        this.livingPointer.lastMovedAt = Date.now();
        this.updatePassiveToyCursor();
      });
      livingView.addEventListener('mouseleave', () => {
        this.livingPointer.inside = false;
        this.livingPointer.overButton = false;
        this.updatePassiveToyCursor();
      });
      livingView.addEventListener('contextmenu', (e) => {
        if (this.holdingToyOnCursor) {
          e.preventDefault();
          this.holdingToyOnCursor = false;
          this.updatePassiveToyCursor();
          this.showBanner('Put toy away (normal cursor)');
        }
      });
    }

    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (this.guideOpen) {
        this.guideOpen = false;
        this.render();
      } else if (this.shopOpen) {
        this.shopOpen = false;
        this.render();
      } else if (this.settingsOpen) {
        this.closeSettingsWithoutSaving();
      } else if (this.buildMode) {
        this.buildMode = false;
        this.render();
      } else if (this.holdingToyOnCursor) {
        this.holdingToyOnCursor = false;
        this.updatePassiveToyCursor();
      }
    });

    // Shop Controls
    document.getElementById('btn-shop-hud').addEventListener('click', () => {
      this.openShop('all');
    });

    document.getElementById('btn-open-shop-build').addEventListener('click', () => {
      this.openShop(this.buildTab);
    });

    document.getElementById('btn-shop-close').addEventListener('click', () => {
      this.shopOpen = false;
      this.render();
    });

    document.getElementById('shop-modal').addEventListener('click', (e) => {
      if (e.target.id === 'shop-modal') {
        this.shopOpen = false;
        this.render();
      }
    });

    document.querySelectorAll('.shop-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        this.shopTab = tab.dataset.shopTab;
        this.renderShopModal();
      });
    });

    // Settings Controls
    const sliderSfx = document.getElementById('slider-sfx');
    const sliderBgm = document.getElementById('slider-bgm');

    sliderSfx.addEventListener('input', () => {
      this.settingsDraft.soundEffects = Number(sliderSfx.value);
      document.getElementById('val-sfx').textContent = `${this.settingsDraft.soundEffects}%`;
      this.audio.setVolumes(this.settingsDraft.soundEffects, this.settingsDraft.backgroundMusic);
      this.updateSettingsUndoButton();
    });

    sliderBgm.addEventListener('input', () => {
      this.settingsDraft.backgroundMusic = Number(sliderBgm.value);
      document.getElementById('val-bgm').textContent = `${this.settingsDraft.backgroundMusic}%`;
      this.audio.setVolumes(this.settingsDraft.soundEffects, this.settingsDraft.backgroundMusic);
      this.updateSettingsUndoButton();
    });

    document.getElementById('toggle-desktop').addEventListener('click', () => {
      this.settingsDraft.showCatOnDesktop = !this.settingsDraft.showCatOnDesktop;
      this.renderSettingsModal();
    });

    document.getElementById('toggle-startup').addEventListener('click', () => {
      this.settingsDraft.launchAtStartup = !this.settingsDraft.launchAtStartup;
      this.renderSettingsModal();
    });

    document.getElementById('btn-send-desktop-now').addEventListener('click', async () => {
      await this.saveSettings(false);
      window.cozyApi.sendToDesktop();
    });

    document.getElementById('btn-settings-undo').addEventListener('click', () => {
      if (!this.settingsSnapshotOnOpen) return;
      this.settingsDraft = { ...this.settingsSnapshotOnOpen };
      this.audio.setVolumes(this.settingsDraft.soundEffects, this.settingsDraft.backgroundMusic);
      this.renderSettingsModal();
    });

    document.getElementById('btn-settings-cancel').addEventListener('click', () => {
      this.closeSettingsWithoutSaving();
    });

    document.getElementById('settings-modal').addEventListener('click', (e) => {
      if (e.target.id === 'settings-modal') {
        this.closeSettingsWithoutSaving();
      }
    });

    document.getElementById('btn-settings-default').addEventListener('click', () => {
      this.settingsDraft = {
        soundEffects: 50,
        backgroundMusic: 50,
        showCatOnDesktop: true,
        launchAtStartup: false,
      };
      this.audio.setVolumes(50, 50);
      this.renderSettingsModal();
    });

    document.getElementById('btn-settings-save').addEventListener('click', async () => {
      await this.saveSettings(true);
    });

    document.addEventListener('visibilitychange', () => {
      this.audio.roomVisible = !document.hidden;
      if (document.hidden) {
        this.audio.stopMusic();
      } else if (this.state) {
        this.audio.setVolumes(this.state.settings.soundEffects, this.state.settings.backgroundMusic);
      }
    });
  }

  async triggerAction(actionId) {
    this.audio.ensureContext();
    const res = await fetch(`${this.config.baseUrl}/api/actions/${actionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source: 'room' }),
    });
    const data = await res.json();
    if (!data.ok && data.message) {
      this.audio.playAction('blocked');
      if (data.bubble === 'refuse') {
        this.showReactionBubble('refuse', 2200);
      }
      this.showBanner(data.message);
    }
  }

  async switchRoom(targetRoom) {
    this.buildMode = false;
    await fetch(`${this.config.baseUrl}/api/room`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentRoom: targetRoom }),
    });
  }

  async updateDecor(patch) {
    const res = await fetch(`${this.config.baseUrl}/api/room`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!data.ok && data.message) {
      this.audio.playAction('blocked');
      if (data.bubble === 'refuse') {
        this.showReactionBubble('refuse', 2200);
      }
      this.showBanner(data.message);
    }
    return data;
  }

  isUnlocked(category, itemId) {
    const unlocked = this.state && this.state.progression && this.state.progression.unlocked;
    return Boolean(unlocked && Array.isArray(unlocked[category]) && unlocked[category].includes(itemId));
  }

  openShop(tab = 'all') {
    this.shopVisited = true;
    this.shopTab = tab;
    this.shopOpen = true;
    this.render();
  }

  async buyItem(category, itemId, label) {
    this.audio.ensureContext();
    const res = await fetch(`${this.config.baseUrl}/api/shop/buy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category, itemId }),
    });
    const data = await res.json();
    if (data.ok) {
      this.audio.playAction('purchase');
      this.showBanner(`Unlocked ${label}!`);
      if (data.state) this.applyState(data.state);
    } else if (data.message) {
      this.audio.playAction('blocked');
      this.showBanner(data.message);
    }
    return data;
  }

  showPpDelta(amount) {
    const el = document.getElementById('hud-pp-delta');
    if (!el || !amount) return;
    el.textContent = `+${amount} pp`;
    el.classList.add('show');
    clearTimeout(this.ppDeltaTimer);
    this.ppDeltaTimer = setTimeout(() => {
      el.classList.remove('show');
    }, 1800);
  }

  openSettings() {
    this.settingsOpen = true;
    this.settingsSnapshotOnOpen = { ...this.state.settings };
    this.settingsDraft = { ...this.state.settings };
    this.render();
  }

  closeSettingsWithoutSaving() {
    this.settingsOpen = false;
    if (this.state && this.state.settings) {
      this.audio.setVolumes(this.state.settings.soundEffects, this.state.settings.backgroundMusic);
    }
    this.render();
  }

  async saveSettings(closeAfter = true) {
    await fetch(`${this.config.baseUrl}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(this.settingsDraft),
    });
    if (closeAfter) {
      this.settingsOpen = false;
      this.render();
    }
  }

  applyState(nextState) {
    this.state = nextState;
    if (!this.settingsOpen) {
      this.audio.setVolumes(nextState.settings.soundEffects, nextState.settings.backgroundMusic);
    }
    if (!nextState.activity || !nextState.activity.busy) {
      this.stopActionAnimation();
    }
    this.render();
  }

  onActionStarted(evt) {
    this.audio.playAction(evt.actionId);
    for (const [stat, delta] of Object.entries(evt.deltas || {})) {
      this.showStatDelta(stat, delta);
    }
    if (evt.earnedPp > 0) {
      this.showPpDelta(evt.earnedPp);
    }
    if (evt.personalityChanged && this.state && this.state.archetypes) {
      const info = this.state.archetypes[evt.personalityChanged];
      if (info) {
        this.showBanner(`Cozy Cat became a ${info.label}!`);
      }
    }
    this.playActionAnimation(evt.animation || evt.actionId, evt.durationMs, evt.toyId);
  }

  getArchetypeId() {
    return (this.state && this.state.personality && this.state.personality.current) || 'default';
  }

  showReactionBubble(type, durationMs = 2200) {
    const bubble = document.getElementById('living-reaction-bubble');
    if (!bubble) return;
    bubble.src = type === 'hangry'
      ? '../../../assets/cat/bubble_hangry.png'
      : '../../../assets/cat/bubble_refuse.png';
    bubble.classList.remove('hidden');
    clearTimeout(this.refuseBubbleTimer);
    if (durationMs > 0) {
      this.refuseBubbleTimer = setTimeout(() => {
        this.refuseBubbleTimer = null;
        this.updatePersistentReactionBubble();
      }, durationMs);
    }
  }

  updatePersistentReactionBubble() {
    if (this.refuseBubbleTimer) return;
    const bubble = document.getElementById('living-reaction-bubble');
    if (!bubble || !this.state) return;
    const archetype = this.getArchetypeId();
    const archInfo = (this.state.personality && this.state.personality.info) || {};
    const hangryThreshold = archInfo.hangryHungerThreshold ?? 2;
    const isHangry = archetype === 'fat' && this.state.pet.hunger <= hangryThreshold;
    if (isHangry) {
      bubble.src = '../../../assets/cat/bubble_hangry.png';
      bubble.classList.remove('hidden');
    } else {
      bubble.classList.add('hidden');
    }
  }

  showStatDelta(stat, delta) {
    const el = document.getElementById(`delta-${stat}`);
    if (!el) return;
    el.textContent = delta > 0 ? `+${delta}` : `${delta}`;
    el.className = `stat-delta show ${delta > 0 ? 'pos' : 'neg'}`;
    clearTimeout(this.deltaTimers[stat]);
    this.deltaTimers[stat] = setTimeout(() => {
      el.classList.remove('show');
    }, 1800);
  }

  showBanner(message) {
    const banner = document.getElementById('status-banner');
    document.getElementById('status-banner-text').textContent = message;
    banner.classList.remove('hidden');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      banner.classList.add('hidden');
    }, 2200);
  }

  startIdleLoop() {
    if (this.roomRoam.rafId) cancelAnimationFrame(this.roomRoam.rafId);
    const tick = (now) => {
      this.stepRoomRoam(now);
      this.roomRoam.rafId = requestAnimationFrame(tick);
    };
    this.roomRoam.rafId = requestAnimationFrame(tick);
  }

  getIdleSpriteSpec(archetype) {
    if (archetype === 'fat') {
      return {
        url: '../../../assets/cat/cat_fat_idle.png',
        frameW: 120,
        frames: 8,
        sheetW: 960,
        intervalMs: 280,
      };
    }
    if (archetype === 'energetic') {
      return {
        url: '../../../assets/cat/cat_energetic_idle.png',
        frameW: 96,
        frames: 10,
        sheetW: 960,
        intervalMs: 135,
      };
    }
    if (archetype === 'pampered') {
      return {
        url: '../../../assets/cat/cat_pampered_idle.png',
        frameW: 96,
        frames: 4,
        sheetW: 384,
        intervalMs: 320,
        placeholderGlow: true,
      };
    }
    return {
      url: '../../../assets/cat/sitting.png',
      frameW: 96,
      frames: 9,
      sheetW: 864,
      intervalMs: 320,
    };
  }

  getWalkSpriteSpec(archetype) {
    if (archetype === 'fat') {
      return {
        url: '../../../assets/cat/cat_foodie_walk.png',
        frameW: 120,
        frames: 4,
        sheetW: 480,
        intervalMs: 180,
        placeholderGlow: false,
      };
    }
    if (archetype === 'energetic') {
      return {
        url: '../../../assets/cat/cat_zoomie_run.png',
        frameW: 96,
        frames: 4,
        sheetW: 384,
        intervalMs: 115,
        placeholderGlow: false,
      };
    }
    return {
      url: '../../../assets/cat/sidewalk.png',
      frameW: 96,
      frames: 3,
      sheetW: 288,
      intervalMs: 165,
      placeholderGlow: archetype === 'pampered',
    };
  }

  applySpriteToEl(el, spec, frameIdx) {
    const f = ((frameIdx % spec.frames) + spec.frames) % spec.frames;
    el.style.width = `${spec.frameW}px`;
    el.style.height = '96px';
    el.style.backgroundImage = `url('${spec.url}')`;
    el.style.backgroundRepeat = 'no-repeat';
    el.style.backgroundSize = `${spec.sheetW}px 96px`;
    el.style.backgroundPosition = `${-(f * spec.frameW)}px 0px`;
    el.classList.toggle('cat-pampered-walk-placeholder', Boolean(spec.placeholderGlow));
  }

  isAnyModalOpen() {
    const adminModal = document.getElementById('admin-modal');
    const adminOpen = Boolean(adminModal && !adminModal.classList.contains('hidden'));
    return this.buildMode || this.settingsOpen || this.shopOpen || this.guideOpen || adminOpen;
  }

  updatePassiveToyCursor() {
    if (this.toyChase.active) return;
    const livingView = document.getElementById('view-living');
    const toyCursor = document.getElementById('toy-cursor');
    const chip = document.getElementById('cursor-toy-chip');
    if (!livingView || !toyCursor || !this.state) return;

    const inLivingActive =
      this.holdingToyOnCursor &&
      !this.isAnyModalOpen() &&
      this.state.room.currentRoom === 'living';

    if (chip) {
      if (inLivingActive) {
        const equippedId = (this.state.room && this.state.room.equippedToy) || 'yarn';
        const src = TOY_ASSETS[equippedId] || TOY_ASSETS.yarn;
        chip.innerHTML = `<img src="${src}" alt="" /><span>RMB / Esc to put away</span>`;
        chip.classList.remove('hidden');
      } else {
        chip.classList.add('hidden');
      }
    }

    const showPassive =
      inLivingActive &&
      this.livingPointer.inside &&
      !this.livingPointer.overButton;

    if (showPassive) {
      const equippedId = (this.state.room && this.state.room.equippedToy) || 'yarn';
      const src = TOY_ASSETS[equippedId] || TOY_ASSETS.yarn;
      if (!toyCursor.src.endsWith(src.replace('../../../', ''))) {
        toyCursor.src = src;
      }
      toyCursor.style.left = `${Math.round(this.livingPointer.x)}px`;
      toyCursor.style.top = `${Math.round(this.livingPointer.y)}px`;
      toyCursor.classList.add('passive');
      toyCursor.classList.remove('hidden');
      livingView.classList.add('view-toy-hover');
    } else {
      toyCursor.classList.remove('passive');
      toyCursor.classList.add('hidden');
      livingView.classList.remove('view-toy-hover');
    }
  }

  spawnZoomieDust(x, y) {
    const layer = document.getElementById('toy-hearts-layer');
    if (!layer) return;
    const puff = document.createElement('div');
    puff.className = 'zoomie-dust';
    puff.style.left = `${Math.round(x + (Math.random() - 0.5) * 14)}px`;
    puff.style.top = `${Math.round(y + (Math.random() - 0.5) * 8)}px`;
    layer.appendChild(puff);
    setTimeout(() => puff.remove(), 500);
  }

  stepRoomRoam(now) {
    if (!this.state) return;
    const hideForAnim = this._localAnimPlaying;
    const livingCat = document.getElementById('living-cat');
    const bathCat = document.getElementById('bath-cat');
    const sparkle = document.getElementById('living-sparkle');
    const bubble = document.getElementById('living-reaction-bubble');

    if (hideForAnim) {
      if (livingCat) livingCat.classList.add('hidden');
      if (bathCat) bathCat.classList.add('hidden');
      if (sparkle) sparkle.classList.add('hidden');
      return;
    }

    if (livingCat) livingCat.classList.remove('hidden');
    if (bathCat) bathCat.classList.remove('hidden');

    const archetype = this.getArchetypeId();
    const speedMult =
      (this.state.personality && this.state.personality.info && this.state.personality.info.speedMultiplier) || 1;
    const currentRoom = this.state.room.currentRoom === 'bathroom' ? 'bathroom' : 'living';
    const roam = this.roomRoam[currentRoom];
    const catEl = currentRoom === 'bathroom' ? bathCat : livingCat;
    if (!catEl || !roam) return;

    const bounds =
      currentRoom === 'bathroom'
        ? { minX: 110, maxX: archetype === 'fat' ? 580 : 610, minY: 365, maxY: 432 }
        : { minX: 110, maxX: archetype === 'fat' ? 650 : 680, minY: 350, maxY: 425 };

    // Clamp position when switching to wider fat cat (skip while anchored to a fixture action)
    if (!this._petAnimActive) {
      roam.x = Math.max(bounds.minX, Math.min(bounds.maxX, roam.x));
      roam.y = Math.max(bounds.minY, Math.min(bounds.maxY, roam.y));
    }

    const wallClock = Date.now();
    const paused = this.isAnyModalOpen() || this._petAnimActive;
    this.updatePassiveToyCursor();

    if (!paused) {
      // Strong attraction ONLY when a toy is actively equipped on the cursor (speed depends on archetype!)
      const equippedToyId = (this.state.room && this.state.room.equippedToy) || 'yarn';
      const pamperedInterested = archetype !== 'pampered' || equippedToyId === 'teddy_bear';
      const pointerActive =
        this.holdingToyOnCursor &&
        currentRoom === 'living' &&
        this.livingPointer.inside &&
        !this.livingPointer.overButton &&
        pamperedInterested;

      let attracted = false;
      if (pointerActive && roam.mode !== 'jump') {
        const desiredX = Math.max(bounds.minX, Math.min(bounds.maxX, this.livingPointer.x - (archetype === 'fat' ? 60 : 48)));
        const desiredY = Math.max(bounds.minY, Math.min(bounds.maxY, this.livingPointer.y - 48));
        const pdx = desiredX - roam.x;
        const pdy = desiredY - roam.y;
        const pdist = Math.hypot(pdx, pdy);
        const stopDist = 34;

        // Archetype-based follow speeds (configurable via config/game_balance.csv)
        const archInfo = (this.state.personality && this.state.personality.info) || {};
        const followSpeed =
          archetype === 'fat' && equippedToyId === 'fish_doll'
            ? (archInfo.fishDollFollowSpeed || 2.3)
            : (archInfo.cursorFollowSpeed || 2.8);

        if (pdist > stopDist) {
          attracted = true;
          const stepDist = Math.min(pdist - stopDist, followSpeed);
          roam.x += (pdx / pdist) * stepDist;
          roam.y += (pdy / pdist) * stepDist;
          if (Math.abs(pdx) > 1.5) roam.facing = pdx >= 0 ? 1 : -1;

          const walkSpec = this.getWalkSpriteSpec(archetype);
          const chaseInterval = Math.max(85, Math.round(walkSpec.intervalMs * 0.8));
          if (now - roam.lastFrameAt >= chaseInterval) {
            roam.frame = (roam.frame + 1) % walkSpec.frames;
            roam.lastFrameAt = now;
          }
          this.applySpriteToEl(catEl, walkSpec, roam.frame);
          catEl.style.left = `${Math.round(roam.x)}px`;
          catEl.style.top = `${Math.round(roam.y)}px`;
          catEl.style.transform = `scaleX(${roam.facing})`;

          if (archetype === 'energetic' && wallClock - this._lastDustAt > 130) {
            this._lastDustAt = wallClock;
            this.spawnZoomieDust(roam.x + (roam.facing > 0 ? 18 : 78), roam.y + 84);
          }
          if (pdist < 140 && wallClock - this._lastPassiveHeartAt > 900) {
            this._lastPassiveHeartAt = wallClock;
            this.spawnToyHeart(roam.x + 48, roam.y + 8, archetype === 'pampered');
          }
        } else {
          // Reached the toy cursor: stay playfully attentive & spawn hearts!
          attracted = true;
          const idleSpec = this.getIdleSpriteSpec(archetype);
          if (now - roam.lastFrameAt >= idleSpec.intervalMs) {
            roam.frame = (roam.frame + 1) % idleSpec.frames;
            roam.lastFrameAt = now;
          }
          this.applySpriteToEl(catEl, idleSpec, roam.frame);
          catEl.style.left = `${Math.round(roam.x)}px`;
          catEl.style.top = `${Math.round(roam.y)}px`;
          catEl.style.transform = '';
          if (wallClock - this._lastPassiveHeartAt > 950) {
            this._lastPassiveHeartAt = wallClock;
            this.spawnToyHeart(roam.x + 48, roam.y + 8, archetype === 'pampered');
          }
        }
      }

      if (!attracted) {
        if (roam.mode === 'jump') {
          const elapsed = wallClock - roam.jumpStartAt;
          const t = Math.min(1, elapsed / roam.jumpDurationMs);
          const jumpHeight = Math.sin(t * Math.PI) * 40;
          roam.x = roam.jumpStartX + (roam.jumpTargetX - roam.jumpStartX) * t;
          const pounceFrame = Math.min(3, Math.floor(t * 4));
          this.applySpriteToEl(
            catEl,
            { url: '../../../assets/cat/cat_pounce.png', frameW: 96, frames: 4, sheetW: 384, placeholderGlow: false },
            pounceFrame
          );
          catEl.style.left = `${Math.round(roam.x)}px`;
          catEl.style.top = `${Math.round(roam.y - jumpHeight)}px`;
          catEl.style.transform = `scaleX(${roam.facing})`;
          if (currentRoom === 'living' && (t < 0.15 || t > 0.85) && wallClock - this._lastDustAt > 180) {
            this._lastDustAt = wallClock;
            this.spawnZoomieDust(roam.x + 48, roam.y + 86);
          }
          if (t >= 1) {
            roam.mode = 'idle';
            roam.modeUntil = wallClock + 550 + Math.random() * 650;
            roam.frame = 0;
          }
        } else if (roam.mode === 'walk') {
          const dx = roam.targetX - roam.x;
          const dy = roam.targetY - roam.y;
          const dist = Math.hypot(dx, dy);
          const moveSpeed = (archetype === 'energetic' ? 1.85 : 1.4) * speedMult;
          if (dist <= moveSpeed + 2) {
            roam.x = roam.targetX;
            roam.y = roam.targetY;
            roam.mode = 'idle';
            const baseIdle = archetype === 'energetic' ? 550 : archetype === 'fat' ? 3200 : 2400;
            const jitter = archetype === 'energetic' ? 550 : 2000;
            roam.modeUntil = wallClock + baseIdle + Math.random() * jitter;
            roam.frame = 0;
          } else {
            roam.x += (dx / dist) * moveSpeed;
            roam.y += (dy / dist) * moveSpeed;
            if (Math.abs(dx) > 1.5) roam.facing = dx >= 0 ? 1 : -1;
            if (currentRoom === 'living' && archetype === 'energetic' && wallClock - this._lastDustAt > 160) {
              this._lastDustAt = wallClock;
              this.spawnZoomieDust(roam.x + (roam.facing > 0 ? 18 : 78), roam.y + 84);
            }
          }

          const walkSpec = this.getWalkSpriteSpec(archetype);
          if (now - roam.lastFrameAt >= walkSpec.intervalMs) {
            roam.frame = (roam.frame + 1) % walkSpec.frames;
            roam.lastFrameAt = now;
          }
          this.applySpriteToEl(catEl, walkSpec, roam.frame);
          catEl.style.left = `${Math.round(roam.x)}px`;
          catEl.style.top = `${Math.round(roam.y)}px`;
          catEl.style.transform = `scaleX(${roam.facing})`;
        } else {
          // Idle mode
          const idleSpec = this.getIdleSpriteSpec(archetype);
          if (now - roam.lastFrameAt >= idleSpec.intervalMs) {
            roam.frame = (roam.frame + 1) % idleSpec.frames;
            roam.lastFrameAt = now;
          }
          this.applySpriteToEl(catEl, idleSpec, roam.frame);
          catEl.style.left = `${Math.round(roam.x)}px`;
          catEl.style.top = `${Math.round(roam.y)}px`;
          catEl.style.transform = '';

          if (wallClock >= roam.modeUntil) {
            if (archetype === 'energetic' && Math.random() < 0.5) {
              const hopDir = roam.x > (bounds.minX + bounds.maxX) / 2 ? -1 : 1;
              const hopDist = 75 + Math.random() * 85;
              roam.facing = hopDir;
              roam.jumpStartX = roam.x;
              roam.jumpTargetX = Math.max(bounds.minX, Math.min(bounds.maxX, roam.x + hopDir * hopDist));
              roam.jumpStartAt = wallClock;
              roam.mode = 'jump';
            } else {
              roam.targetX = bounds.minX + Math.random() * (bounds.maxX - bounds.minX);
              roam.targetY = bounds.minY + Math.random() * (bounds.maxY - bounds.minY);
              roam.mode = 'walk';
              roam.frame = 0;
            }
          }
        }
      }
    } else {
      // Paused (modal/build mode): still keep idle sprite rendered cleanly
      const idleSpec = this.getIdleSpriteSpec(archetype);
      this.applySpriteToEl(catEl, idleSpec, roam.frame);
      catEl.style.left = `${Math.round(roam.x)}px`;
      catEl.style.top = `${Math.round(roam.y)}px`;
      catEl.style.transform = '';
    }

    // Anchor pampered sparkle & reaction bubble to the living room cat's live position
    if (currentRoom === 'living') {
      const catW = archetype === 'fat' ? 120 : 96;
      if (sparkle) {
        if (archetype === 'pampered') {
          sparkle.classList.remove('hidden');
          sparkle.style.left = `${Math.round(roam.x + catW - 14)}px`;
          sparkle.style.top = `${Math.round(roam.y - 6)}px`;
          sparkle.style.backgroundPosition = `${-((Math.floor(now / 260) % 3) * 36)}px 0px`;
        } else {
          sparkle.classList.add('hidden');
        }
      }
      if (bubble && !bubble.classList.contains('hidden')) {
        bubble.style.left = `${Math.round(roam.x + catW / 2 - 19)}px`;
        bubble.style.top = `${Math.round(roam.y - 42)}px`;
      }
    }
  }

  updateCatIdleSprites() {
    this.stepRoomRoam(performance.now());
  }

  stopToyChase() {
    if (this.toyChase.rafId) {
      cancelAnimationFrame(this.toyChase.rafId);
      this.toyChase.rafId = null;
    }
    const livingView = document.getElementById('view-living');
    if (livingView) {
      livingView.classList.remove('view-toy-chase');
      if (this.toyChase.onMove) {
        livingView.removeEventListener('mousemove', this.toyChase.onMove);
        this.toyChase.onMove = null;
      }
    }
    const toyCursor = document.getElementById('toy-cursor');
    if (toyCursor) toyCursor.classList.add('hidden');
    const spriteAnim = document.getElementById('living-sprite-anim');
    if (spriteAnim) {
      spriteAnim.style.transform = '';
      spriteAnim.classList.remove('cat-pampered-walk-placeholder');
    }
    this.toyChase.active = false;
  }

  spawnToyHeart(x, y, isSparkle = false) {
    const layer = document.getElementById('toy-hearts-layer');
    if (!layer) return;
    const img = document.createElement('img');
    img.className = 'toy-heart';
    img.src = '../../../assets/figma/ic_heart.png';
    if (isSparkle) {
      img.style.filter = 'hue-rotate(35deg) brightness(1.2)';
    }
    const jitterX = (Math.random() - 0.5) * 44;
    const jitterY = (Math.random() - 0.5) * 18;
    img.style.left = `${x + jitterX}px`;
    img.style.top = `${y + jitterY}px`;
    layer.appendChild(img);
    setTimeout(() => img.remove(), 980);
  }

  playToyChase(toyId, durationMs) {
    this.stopToyChase();
    const livingView = document.getElementById('view-living');
    const livingSpriteAnim = document.getElementById('living-sprite-anim');
    const toyCursor = document.getElementById('toy-cursor');
    if (!livingView || !livingSpriteAnim || !toyCursor) return;

    const archetype = this.getArchetypeId();
    const speedMult = (this.state && this.state.personality && this.state.personality.info && this.state.personality.info.speedMultiplier) || 1;
    const toySrc = TOY_ASSETS[toyId] || TOY_ASSETS.yarn;

    this.toyChase.active = true;
    this.toyChase.catX = this.roomRoam.living.x;
    this.toyChase.catY = this.roomRoam.living.y;
    this.toyChase.pointerX = Math.min(720, this.toyChase.catX + 120);
    this.toyChase.pointerY = this.toyChase.catY + 12;
    this.toyChase.facing = 1;
    this.toyChase.frame = 0;
    this.toyChase.lastFrameAt = performance.now();
    this.toyChase.lastHeartAt = 0;

    toyCursor.src = toySrc;
    toyCursor.classList.remove('passive');
    toyCursor.style.left = `${this.toyChase.pointerX}px`;
    toyCursor.style.top = `${this.toyChase.pointerY}px`;
    toyCursor.classList.remove('hidden');
    livingView.classList.remove('view-toy-hover');
    livingView.classList.add('view-toy-chase');

    let userMoved = false;
    this.toyChase.onMove = (e) => {
      userMoved = true;
      const pos = this.getLocalStageCoords(livingView, e.clientX, e.clientY);
      this.toyChase.pointerX = Math.max(36, Math.min(820, pos.x));
      this.toyChase.pointerY = Math.max(250, Math.min(495, pos.y));
      toyCursor.style.left = `${this.toyChase.pointerX}px`;
      toyCursor.style.top = `${this.toyChase.pointerY}px`;
    };
    livingView.addEventListener('mousemove', this.toyChase.onMove);

    livingSpriteAnim.classList.remove('hidden');
    livingSpriteAnim.classList.toggle('cat-pampered-walk-placeholder', archetype === 'pampered');

    const startTime = performance.now();
    const step = (now) => {
      if (!this.toyChase.active) return;
      const elapsed = now - startTime;

      // Gentle auto-orbit if user hasn't moved the mouse yet
      if (!userMoved) {
        const angle = elapsed * 0.0032;
        this.toyChase.pointerX = 480 + Math.cos(angle) * 140;
        this.toyChase.pointerY = 385 + Math.sin(angle * 1.4) * 35;
        toyCursor.style.left = `${this.toyChase.pointerX}px`;
        toyCursor.style.top = `${this.toyChase.pointerY}px`;
      }

      const targetX = Math.max(70, Math.min(710, this.toyChase.pointerX - 48));
      const targetY = Math.max(300, Math.min(425, this.toyChase.pointerY - 56));
      const dx = targetX - this.toyChase.catX;
      const dy = targetY - this.toyChase.catY;
      const dist = Math.hypot(dx, dy);

      const moveSpeed = 3.2 * speedMult;
      if (dist > 8) {
        const stepDist = Math.min(dist, moveSpeed);
        this.toyChase.catX += (dx / dist) * stepDist;
        this.toyChase.catY += (dy / dist) * stepDist;
        if (Math.abs(dx) > 3) {
          this.toyChase.facing = dx >= 0 ? 1 : -1;
        }
      }

      const isClose = dist < 68;
      const frameInterval = archetype === 'energetic' ? 110 : archetype === 'fat' ? 175 : 140;
      if (now - this.toyChase.lastFrameAt >= frameInterval) {
        this.toyChase.frame = (this.toyChase.frame + 1) % 4;
        this.toyChase.lastFrameAt = now;
      }

      let jumpOffset = 0;
      if (isClose || (archetype === 'energetic' && Math.floor(elapsed / 700) % 2 === 1)) {
        // Playful pounce / hop near the toy cursor
        jumpOffset = Math.abs(Math.sin(elapsed * 0.011)) * (archetype === 'energetic' ? 28 : 16);
        livingSpriteAnim.style.width = '96px';
        livingSpriteAnim.style.height = '96px';
        livingSpriteAnim.style.backgroundImage = "url('../../../assets/cat/cat_pounce.png')";
        livingSpriteAnim.style.backgroundSize = '384px 96px';
        livingSpriteAnim.style.backgroundPosition = `${-((this.toyChase.frame % 4) * 96)}px 0px`;
      } else {
        const walkSpec = this.getWalkSpriteSpec(archetype);
        this.applySpriteToEl(livingSpriteAnim, walkSpec, this.toyChase.frame);
      }

      // Keep main roam position synced when toy chase finishes
      this.roomRoam.living.x = this.toyChase.catX;
      this.roomRoam.living.y = this.toyChase.catY;
      this.roomRoam.living.facing = this.toyChase.facing;

      livingSpriteAnim.style.left = `${Math.round(this.toyChase.catX)}px`;
      livingSpriteAnim.style.top = `${Math.round(this.toyChase.catY - jumpOffset)}px`;
      livingSpriteAnim.style.transform = `scaleX(${this.toyChase.facing})`;

      // Spawn playful hearts around the cat while chasing
      if (now - this.toyChase.lastHeartAt > (isClose ? 260 : 420)) {
        this.toyChase.lastHeartAt = now;
        this.spawnToyHeart(this.toyChase.catX + 48, this.toyChase.catY + 8, archetype === 'pampered');
      }

      if (elapsed < durationMs) {
        this.toyChase.rafId = requestAnimationFrame(step);
      } else {
        this.stopActionAnimation();
        this.updateCatIdleSprites();
      }
    };

    this.toyChase.rafId = requestAnimationFrame(step);
  }

  stopActionAnimation() {
    this._localAnimPlaying = false;
    this._petAnimActive = false;
    this.stopToyChase();
    clearInterval(this.animTimer);
    this.animTimer = null;
    clearTimeout(this.animEndTimer);
    this.animEndTimer = null;

    for (const id of this.hiddenDuringAnim) {
      const el = document.getElementById(id);
      if (el) el.classList.remove('hidden');
    }
    this.hiddenDuringAnim = [];

    const livingCat = document.getElementById('living-cat');
    const bathCat = document.getElementById('bath-cat');
    if (livingCat) livingCat.classList.remove('cat-pet-bounce', 'cat-eat-nom');
    if (bathCat) {
      bathCat.classList.remove('cat-pet-bounce', 'cat-eat-nom');
      bathCat.style.zIndex = '';
    }
    if (this.roomRoam && this.roomRoam.bathroom && this.roomRoam.bathroom.y < 365) {
      this.roomRoam.bathroom.y = 385;
    }

    document.querySelectorAll('.eat-fish-treat, .bath-fx-bubble, .bath-fx-drop').forEach((el) => el.remove());

    const livingAnim = document.getElementById('living-action-anim');
    const livingSpriteAnim = document.getElementById('living-sprite-anim');
    const bathAnim = document.getElementById('bath-action-anim');
    const livingBowl = document.getElementById('living-bowl');
    const bathCurtain = document.getElementById('bath-curtain');

    if (livingAnim) livingAnim.classList.add('hidden');
    if (livingSpriteAnim) livingSpriteAnim.classList.add('hidden');
    if (bathAnim) bathAnim.classList.add('hidden');
    if (livingBowl) livingBowl.src = '../../../assets/figma/p4_empty.png';
    if (bathCurtain) bathCurtain.classList.remove('bath-curtain-folded');
  }

  hideFixturesForAnimation(ids = []) {
    this.hiddenDuringAnim = ids;
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    }
  }

  playActionAnimation(animId, durationMs, toyId = null) {
    this.stopActionAnimation();
    const room = this.state.room.currentRoom;
    const livingAnim = document.getElementById('living-action-anim');
    const livingSpriteAnim = document.getElementById('living-sprite-anim');
    const bathAnim = document.getElementById('bath-action-anim');

    const targetImg = room === 'bathroom' ? bathAnim : livingAnim;

    // Pet animation using the active archetype sprite + hearts
    if (animId === 'pet') {
      this._petAnimActive = true;
      const archetype = this.getArchetypeId();
      const catEl = document.getElementById(room === 'bathroom' ? 'bath-cat' : 'living-cat');
      const roamPos = room === 'bathroom' ? this.roomRoam.bathroom : this.roomRoam.living;
      if (catEl) {
        catEl.classList.remove('hidden');
        catEl.classList.add('cat-pet-bounce');
      }
      const catW = archetype === 'fat' ? 120 : 96;
      const emitHeart = () => {
        if (room === 'living') {
          this.spawnToyHeart(roamPos.x + catW / 2, roamPos.y + 4, archetype === 'pampered');
        } else {
          const heart = document.createElement('img');
          heart.className = 'toy-heart';
          heart.src = '../../../assets/figma/ic_heart.png';
          heart.style.left = `${roamPos.x + catW / 2 + (Math.random() - 0.5) * 40}px`;
          heart.style.top = `${roamPos.y + 4}px`;
          document.getElementById('view-bathroom').appendChild(heart);
          setTimeout(() => heart.remove(), 980);
        }
      };
      emitHeart();
      this.animTimer = setInterval(emitHeart, 280);
      this.animEndTimer = setTimeout(() => {
        this.stopActionAnimation();
        this.updateCatIdleSprites();
      }, durationMs);
      return;
    }

    // Eat / Fish animation using the active archetype sprite beside the bowl
    if (animId === 'eat' || animId === 'fish') {
      this._petAnimActive = true;
      const archetype = this.getArchetypeId();
      const catEl = document.getElementById('living-cat');
      const livingBowl = document.getElementById('living-bowl');
      const fxLayer = document.getElementById('toy-hearts-layer');
      const roamPos = this.roomRoam.living;

      // Move cat right beside the food bowl (left: 360, top: 388) facing left toward it
      roamPos.x = archetype === 'fat' ? 416 : 422;
      roamPos.y = archetype === 'fat' ? 360 : 366;
      roamPos.facing = -1;
      roamPos.mode = 'sit';

      if (catEl) {
        this.updateCatIdleSprites();
        catEl.classList.remove('hidden');
        catEl.classList.add('cat-eat-nom');
      }

      if (livingBowl) {
        livingBowl.src =
          animId === 'eat' ? '../../../assets/figma/p4_food.png' : '../../../assets/figma/p4_empty.png';
      }

      if (animId === 'fish' && fxLayer) {
        const fishTreat = document.createElement('img');
        fishTreat.className = 'eat-fish-treat';
        fishTreat.src = '../../../assets/figma/ic_fish.png';
        fishTreat.style.left = '378px';
        fishTreat.style.top = '404px';
        fxLayer.appendChild(fishTreat);
      }

      const emitMunchFx = () => {
        if (!fxLayer) return;
        for (let i = 0; i < 2; i += 1) {
          const crumb = document.createElement('div');
          crumb.className = 'eat-crumb';
          crumb.style.left = `${392 + Math.round((Math.random() - 0.5) * 20)}px`;
          crumb.style.top = `${416 + Math.round((Math.random() - 0.5) * 10)}px`;
          crumb.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 26)}px`);
          fxLayer.appendChild(crumb);
          setTimeout(() => crumb.remove(), 580);
        }
        if (animId === 'fish') {
          this.spawnToyHeart(roamPos.x + (archetype === 'fat' ? 60 : 48), roamPos.y + 6, archetype === 'pampered');
        }
      };

      emitMunchFx();
      this.animTimer = setInterval(emitMunchFx, 340);
      this.animEndTimer = setTimeout(() => {
        this.stopActionAnimation();
        this.updateCatIdleSprites();
      }, durationMs);
      return;
    }

    // Bath, Toilet, and Wash Hands animations using the active archetype sprite
    if (animId === 'bath' || animId === 'toilet' || animId === 'wash_hands') {
      this._petAnimActive = true;
      const archetype = this.getArchetypeId();
      const catEl = document.getElementById('bath-cat');
      const fxLayer = document.getElementById('bath-fx-layer');
      const roamPos = this.roomRoam.bathroom;

      if (animId === 'bath') {
        const bathCurtain = document.getElementById('bath-curtain');
        if (bathCurtain) bathCurtain.classList.add('bath-curtain-folded');
        roamPos.x = archetype === 'fat' ? 624 : 638;
        roamPos.y = 216;
        roamPos.facing = -1;
      } else if (animId === 'toilet') {
        roamPos.x = archetype === 'fat' ? 318 : 330;
        roamPos.y = 228;
        roamPos.facing = 1;
      } else {
        roamPos.x = archetype === 'fat' ? 124 : 136;
        roamPos.y = 242;
        roamPos.facing = -1;
      }
      roamPos.mode = 'sit';

      if (catEl) {
        this.updateCatIdleSprites();
        catEl.style.zIndex = '13';
        catEl.classList.remove('hidden');
        catEl.classList.add(animId === 'toilet' ? 'cat-eat-nom' : 'cat-pet-bounce');
      }

      const emitBathFx = () => {
        if (!fxLayer) return;
        if (animId === 'bath') {
          for (let i = 0; i < 3; i += 1) {
            const b = document.createElement('div');
            b.className = 'bath-fx-bubble';
            b.style.left = `${630 + Math.round((Math.random() - 0.5) * 90)}px`;
            b.style.top = `${240 + Math.round((Math.random() - 0.5) * 24)}px`;
            b.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 28)}px`);
            fxLayer.appendChild(b);
            setTimeout(() => b.remove(), 920);
          }
        } else if (animId === 'wash_hands') {
          for (let i = 0; i < 2; i += 1) {
            const d = document.createElement('div');
            d.className = i === 0 ? 'bath-fx-drop' : 'bath-fx-bubble';
            d.style.left = `${180 + Math.round((Math.random() - 0.5) * 36)}px`;
            d.style.top = `${226 + Math.round((Math.random() - 0.5) * 14)}px`;
            d.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 24)}px`);
            fxLayer.appendChild(d);
            setTimeout(() => d.remove(), 900);
          }
        } else {
          const spark = document.createElement('div');
          spark.className = 'bath-fx-bubble';
          spark.style.left = `${374 + Math.round((Math.random() - 0.5) * 34)}px`;
          spark.style.top = `${224 + Math.round((Math.random() - 0.5) * 16)}px`;
          spark.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 18)}px`);
          fxLayer.appendChild(spark);
          setTimeout(() => spark.remove(), 900);
        }
      };

      emitBathFx();
      this.animTimer = setInterval(emitBathFx, 320);
      this.animEndTimer = setTimeout(() => {
        this.stopActionAnimation();
        this.updateCatIdleSprites();
      }, durationMs);
      return;
    }

    this._localAnimPlaying = true;

    // Play action: Yarn ball uses the classic catwithyarn.png animation; shop toys run interactive cursor-chase
    if (animId === 'play') {
      const activeToy = toyId || (this.state && this.state.room && this.state.room.equippedToy) || 'yarn';
      if (activeToy === 'yarn') {
        let frame = 0;
        const roamPos = this.roomRoam.living;
        const left = Math.max(40, Math.min(620, Math.round(roamPos.x - 48)));
        const top = Math.max(250, Math.min(345, Math.round(roamPos.y - 74)));
        livingSpriteAnim.style.left = `${left}px`;
        livingSpriteAnim.style.top = `${top}px`;
        livingSpriteAnim.style.width = '192px';
        livingSpriteAnim.style.height = '192px';
        livingSpriteAnim.style.backgroundImage = "url('../../../assets/cat/catwithyarn.png')";
        livingSpriteAnim.style.backgroundRepeat = 'no-repeat';
        livingSpriteAnim.style.backgroundSize = '768px 192px';
        livingSpriteAnim.style.transform = '';
        livingSpriteAnim.classList.remove('hidden');
        const step = () => {
          livingSpriteAnim.style.backgroundPosition = `${-(frame * 192)}px 0px`;
          if (frame % 2 === 0) {
            this.spawnToyHeart(left + 96, top + 40, false);
          }
          frame = (frame + 1) % 4;
        };
        step();
        this.animTimer = setInterval(step, 160);
        this.animEndTimer = setTimeout(() => {
          this.stopActionAnimation();
          this.updateCatIdleSprites();
        }, durationMs);
        return;
      }

      this.playToyChase(activeToy, durationMs);
      this.animEndTimer = setTimeout(() => {
        this.stopActionAnimation();
        this.updateCatIdleSprites();
      }, durationMs + 50);
      return;
    }

    if (animId === 'sleep') {
      let frame = 0;
      this.hideFixturesForAnimation(['living-bed']);
      livingSpriteAnim.style.left = '616px';
      livingSpriteAnim.style.top = '408px';
      livingSpriteAnim.style.width = '152px';
      livingSpriteAnim.style.height = '114px';
      livingSpriteAnim.style.backgroundImage = "url('../../../assets/cat/sleeping.png')";
      livingSpriteAnim.style.backgroundSize = '456px 114px';
      livingSpriteAnim.classList.remove('hidden');
      const step = () => {
        livingSpriteAnim.style.backgroundPosition = `${-(frame * 152)}px 0px`;
        frame = (frame + 1) % 3;
      };
      step();
      this.animTimer = setInterval(step, 350);
      this.animEndTimer = setTimeout(() => {
        this.stopActionAnimation();
        this.updateCatIdleSprites();
      }, durationMs);
      return;
    }

    const spec = ACTION_SPRITES[animId];
    if (!spec) return;

    this.hideFixturesForAnimation(spec.hideIds || []);

    if (animId === 'bath') {
      const bathCurtain = document.getElementById('bath-curtain');
      if (bathCurtain) bathCurtain.classList.add('bath-curtain-folded');
    }

    const roamPos = room === 'bathroom' ? this.roomRoam.bathroom : this.roomRoam.living;
    const style =
      animId === 'pet'
        ? {
            left: `${Math.round(roamPos.x - 4)}px`,
            top: `${Math.round(roamPos.y - 10)}px`,
            width: '108px',
            height: '112px',
          }
        : spec.style;

    Object.assign(targetImg.style, style);
    targetImg.classList.remove('hidden');
    let frame = 0;
    const step = () => {
      targetImg.src = spec.frames[frame % spec.frames.length];
      frame += 1;
    };
    step();
    this.animTimer = setInterval(step, spec.intervalMs);

    this.animEndTimer = setTimeout(() => {
      this.stopActionAnimation();
      this.updateCatIdleSprites();
    }, durationMs);
  }

  render() {
    if (!this.state) return;

    // Stat bars (10 ticks -> percentage) + low-stat warning pulse
    document.getElementById('bar-hunger').style.width = `${(this.state.pet.hunger / 10) * 100}%`;
    document.getElementById('bar-energy').style.width = `${(this.state.pet.energy / 10) * 100}%`;
    document.getElementById('bar-mood').style.width = `${(this.state.pet.mood / 10) * 100}%`;
    document.getElementById('stat-item-hunger').classList.toggle('stat-low-warn', this.state.pet.hunger <= 2);
    document.getElementById('stat-item-energy').classList.toggle('stat-low-warn', this.state.pet.energy <= 2);
    document.getElementById('stat-item-mood').classList.toggle('stat-low-warn', this.state.pet.mood <= 2);

    // Paw Points HUD + Shop notification dot when player can afford a locked item
    const prog = this.state.progression || {};
    const pp = prog.pawPoints || 0;
    document.getElementById('hud-pp-count').textContent = String(pp);
    document.getElementById('btn-shop-hud').title = 'Open Cozy Shop';
    const notifyDot = document.getElementById('shop-notify-dot');
    if (notifyDot) {
      const hasAffordableLocked =
        !this.shopVisited &&
        Object.entries(this.state.catalog || {}).some(([cat, items]) =>
          items.some((it) => it.price > 0 && it.price <= pp && !this.isUnlocked(cat, it.id))
        );
      notifyDot.classList.toggle('hidden', !hasAffordableLocked);
    }

    // Archetype Badge (status label, separated from clickable Guide button)
    const archetypeId = this.getArchetypeId();
    const archetypeInfo = (this.state.personality && this.state.personality.info) || {
      label: 'Cozy Cat',
      tagline: 'Balanced & easygoing',
    };
    const badgeEl = document.getElementById('hud-archetype-badge');
    const pillLabel = document.getElementById('hud-archetype-label');
    if (badgeEl && pillLabel) {
      pillLabel.textContent = archetypeInfo.label;
      badgeEl.title = `${archetypeInfo.label}: ${archetypeInfo.tagline}`;
      badgeEl.className = `archetype-badge archetype-${archetypeId}`;
    }

    this.updatePersistentReactionBubble();

    // Prevent closing the main window while Settings modal is open
    document.getElementById('btn-close-app').disabled = this.settingsOpen;

    this.renderRail();
    this.renderRoomDecor();

    const livingEl = document.getElementById('view-living');
    const bathEl = document.getElementById('view-bathroom');
    const buildEl = document.getElementById('view-build');

    livingEl.classList.toggle('hidden', this.buildMode || this.state.room.currentRoom !== 'living');
    bathEl.classList.toggle('hidden', this.buildMode || this.state.room.currentRoom !== 'bathroom');
    buildEl.classList.toggle('hidden', !this.buildMode);

    if (this.buildMode) {
      this.renderBuildMode();
    }

    this.renderSettingsModal();
    this.renderShopModal();
    this.renderArchetypeGuideModal();
    if (!this.state.activity.busy) {
      this.updateCatIdleSprites();
    }
  }

  getActionBlockReason(actionId) {
    if (!this.state || !this.state.actions || !this.state.actions[actionId]) return null;
    const spec = this.state.actions[actionId];
    const pet = this.state.pet;
    const archId = this.getArchetypeId();
    const archInfo = (this.state.personality && this.state.personality.info) || {};
    const equippedToy = (this.state.room && this.state.room.equippedToy) || 'yarn';

    if (spec.fullCheckStat && pet[spec.fullCheckStat] >= 10) return 'Full!';
    if (archId === 'pampered' && actionId === 'play' && equippedToy !== 'teddy_bear') return 'Wants Teddy Bear!';
    if (archId === 'pampered' && actionId === 'feed' && pet.hunger >= (archInfo.refuseFeedAtHunger ?? 5)) return 'Wants Fish!';
    if (archId === 'energetic' && actionId === 'sleep' && pet.energy > (archInfo.refuseSleepAboveEnergy ?? 7)) return 'Too hyper!';
    if (spec.minCheck && pet[spec.minCheck.stat] < spec.minCheck.min) {
      return spec.minCheck.stat === 'energy' ? 'Too tired!' : spec.minCheck.stat === 'mood' ? 'Too grumpy!' : 'Too hungry!';
    }
    return null;
  }

  getEffectiveActionDeltas(actionId, toyIdOverride = null) {
    if (!this.state || !this.state.actions || !this.state.actions[actionId]) return {};
    const toyId = toyIdOverride || (this.state.room && this.state.room.equippedToy) || 'yarn';
    let base = this.state.actions[actionId].deltas || {};
    if (actionId === 'play') {
      const toy = ((this.state.catalog && this.state.catalog.toys) || []).find((t) => t.id === toyId);
      if (toy && toy.deltas) base = toy.deltas;
    }
    const deltas = { ...base };
    const archId = this.getArchetypeId();
    const archInfo = (this.state.personality && this.state.personality.info) || {};
    if (archId === 'fat' && (actionId === 'feed' || actionId === 'fish')) {
      deltas.mood = (deltas.mood || 0) + 1;
    } else if (archId === 'energetic' && actionId === 'play') {
      deltas.mood = (deltas.mood || 0) + 1;
      if (deltas.energy < 0) deltas.energy = Math.min(0, deltas.energy + 1);
    } else if (archId === 'pampered') {
      if (actionId === 'play' && toyId === 'teddy_bear') {
        deltas.mood = Math.max(deltas.mood || 0, archInfo.teddyMoodMin ?? 3);
      } else if (actionId === 'bath' || actionId === 'toilet' || actionId === 'wash_hands') {
        deltas.mood = (deltas.mood || 0) + 1;
      }
    }
    return deltas;
  }

  formatDeltaSummary(deltas) {
    const names = { hunger: 'Hunger', energy: 'Energy', mood: 'Mood' };
    const parts = [];
    for (const stat of ['hunger', 'energy', 'mood']) {
      const val = Number(deltas[stat] || 0);
      if (!val) continue;
      parts.push(`${val > 0 ? '+' : ''}${val} ${names[stat]}`);
    }
    return parts.join(', ');
  }

  previewActionStats(actionId, toyIdOverride = null) {
    this.clearStatPreviews();
    const deltas = this.getEffectiveActionDeltas(actionId, toyIdOverride);
    for (const [stat, val] of Object.entries(deltas)) {
      const el = document.getElementById(`stat-item-${stat}`);
      if (!el || !val) continue;
      el.classList.add(val > 0 ? 'stat-preview-pos' : 'stat-preview-neg');
      const deltaEl = document.getElementById(`delta-${stat}`);
      if (deltaEl && (!deltaEl.classList.contains('show') || deltaEl.classList.contains('preview'))) {
        deltaEl.textContent = val > 0 ? `+${val}` : `${val}`;
        deltaEl.className = `stat-delta show preview ${val > 0 ? 'pos' : 'neg'}`;
      }
    }
  }

  clearStatPreviews() {
    for (const stat of ['hunger', 'energy', 'mood']) {
      const el = document.getElementById(`stat-item-${stat}`);
      if (el) el.classList.remove('stat-preview-pos', 'stat-preview-neg');
      const deltaEl = document.getElementById(`delta-${stat}`);
      if (deltaEl && deltaEl.classList.contains('preview')) {
        deltaEl.classList.remove('show', 'preview', 'pos', 'neg');
      }
    }
  }

  renderRail() {
    const rail = document.getElementById('button-rail');
    const tooltip = document.getElementById('rail-tooltip');
    const buttons = this.state.room.currentRoom === 'bathroom' ? BATHROOM_BUTTONS : LIVING_BUTTONS;
    const busy = this.state.activity && this.state.activity.busy;
    const unlockedToyCount = ((this.state.progression && this.state.progression.unlocked && this.state.progression.unlocked.toys) || []).length;

    rail.innerHTML = '';
    buttons.forEach((btnDef, idx) => {
      const isMeta = ['decorate', 'settings'].includes(btnDef.id);
      if (isMeta && idx > 0 && !['decorate', 'settings'].includes(buttons[idx - 1].id)) {
        const div = document.createElement('div');
        div.className = 'rail-divider';
        rail.appendChild(div);
      }

      const btn = document.createElement('button');
      btn.className = 'rail-btn';
      btn.dataset.action = btnDef.id;
      if (isMeta) btn.classList.add('rail-btn-meta');
      if (btnDef.id === 'decorate' && this.buildMode) btn.classList.add('active');
      if (btnDef.id === 'settings' && this.settingsOpen) btn.classList.add('active');

      const isAction = !isMeta;
      const blockReason = isAction ? this.getActionBlockReason(btnDef.id) : null;
      if (blockReason) btn.classList.add('rail-btn-blocked');
      if (busy && isAction) btn.disabled = true;

      const img = document.createElement('img');
      let iconSrc = btnDef.icon;
      let tooltipTitle = btnDef.title;
      let tooltipDesc = btnDef.desc;
      if (btnDef.id === 'play') {
        const equippedToyId = (this.state.room && this.state.room.equippedToy) || 'yarn';
        const toySpec = (this.state.catalog && this.state.catalog.toys || []).find((t) => t.id === equippedToyId);
        iconSrc = TOY_ASSETS[equippedToyId] || btnDef.icon;
        if (toySpec) {
          tooltipTitle = `Play (${toySpec.label})`;
        }
        tooltipDesc = this.formatDeltaSummary(this.getEffectiveActionDeltas('play', equippedToyId)) || btnDef.desc;
      } else if (isAction) {
        tooltipDesc = this.formatDeltaSummary(this.getEffectiveActionDeltas(btnDef.id)) || btnDef.desc;
      }
      if (blockReason) {
        tooltipDesc = `${blockReason} · ${tooltipDesc}`;
      }
      img.src = iconSrc;
      img.alt = tooltipTitle;
      btn.appendChild(img);

      if (btnDef.id === 'play' && unlockedToyCount > 1) {
        const pip = document.createElement('span');
        pip.className = 'rail-toy-pip';
        pip.textContent = '▾';
        btn.appendChild(pip);
      }

      btn.addEventListener('mouseenter', () => {
        if (btnDef.id === 'play') {
          tooltip.classList.add('hidden');
          this.showToyQuickMenu(8 + idx * 74);
        } else {
          this.hideToyQuickMenu();
          document.getElementById('rail-tooltip-title').textContent = tooltipTitle;
          document.getElementById('rail-tooltip-desc').textContent = tooltipDesc;
          tooltip.style.top = `${Math.min(450, 8 + idx * 74)}px`;
          tooltip.classList.remove('hidden');
        }
        if (isAction) this.previewActionStats(btnDef.id);
      });

      btn.addEventListener('mouseleave', () => {
        this.clearStatPreviews();
        tooltip.classList.add('hidden');
        if (btnDef.id === 'play') {
          this.scheduleHideToyMenu();
        }
      });

      btn.addEventListener('click', () => {
        this.clearStatPreviews();
        tooltip.classList.add('hidden');
        this.hideToyQuickMenu();
        if (btnDef.id === 'decorate') {
          this.buildMode = !this.buildMode;
          this.render();
        } else if (btnDef.id === 'settings') {
          this.openSettings();
        } else {
          this.triggerAction(btnDef.id);
        }
      });

      rail.appendChild(btn);
    });
  }

  renderArchetypeGuideModal() {
    const modal = document.getElementById('archetype-guide-modal');
    if (!modal) return;
    modal.classList.toggle('hidden', !this.guideOpen);
    if (!this.guideOpen || !this.state) return;

    const current = this.getArchetypeId();
    const discovered = new Set((this.state.personality && this.state.personality.discovered) || ['default']);
    const grid = document.getElementById('guide-grid');
    const cards = [
      {
        id: 'default',
        name: 'Cozy Cat',
        trigger: 'Trigger: Feed / Sleep / Pet',
        perk: 'Balanced decay • Normal speed • Loves all toys',
        bg: "url('../../../assets/cat/sitting.png') 0px 0px / 432px 48px",
        w: 48,
      },
      {
        id: 'fat',
        name: 'Chonky Cat',
        trigger: 'Trigger: Fish snacks / Fish doll',
        perk: '+1 Mood on Feed/Fish • Hangry at low Hunger • Slow waddle',
        bg: "url('../../../assets/cat/cat_fat_idle.png') 0px 0px / 480px 48px",
        w: 60,
      },
      {
        id: 'energetic',
        name: 'Zoomie Cat',
        trigger: 'Trigger: Play / Mouse / Rod',
        perk: '+1 Mood & -1 Energy cost on Play • Jumps & sprints • Skips early naps',
        bg: "url('../../../assets/cat/cat_energetic_idle.png') 0px 0px / 480px 48px",
        w: 48,
      },
      {
        id: 'pampered',
        name: 'Fancy Cat',
        trigger: 'Trigger: Bathroom care / Teddy bear',
        perk: '+1 Mood on Bath/Toilet/Wash • +3 Mood Teddy • Refuses kibble & non-Teddy toys',
        bg: "url('../../../assets/cat/cat_pampered_idle.png') 0px 0px / 192px 48px",
        w: 48,
      },
    ];

    grid.innerHTML = '';
    cards.forEach((c) => {
      const seen = discovered.has(c.id);
      const card = document.createElement('div');
      card.className = `guide-card ${current === c.id ? 'current' : ''}`;
      card.innerHTML = `
        <div class="guide-sprite-box">
          <div class="guide-sprite-preview ${seen ? '' : 'silhouette'}" style="width:${c.w}px;background:${c.bg};background-repeat:no-repeat;"></div>
        </div>
        <div class="guide-meta">
          <div class="guide-name">${seen ? c.name : '??? (Undiscovered)'}${current === c.id ? ' ★' : ''}</div>
          <div class="guide-trigger">${c.trigger}</div>
          <div class="guide-perk">${seen ? c.perk : 'Discover this form through your care habits!'}</div>
        </div>
      `;
      grid.appendChild(card);
    });
  }

  showToyQuickMenu(topPx) {
    const menu = document.getElementById('toy-quick-menu');
    if (!menu || !this.state || !this.state.catalog || !this.state.catalog.toys) return;
    clearTimeout(this.toyMenuHideTimer);

    const equippedId = (this.state.room && this.state.room.equippedToy) || 'yarn';
    const unlockedToys = this.state.catalog.toys.filter((t) => this.isUnlocked('toys', t.id));
    const equippedSpec = this.state.catalog.toys.find((t) => t.id === equippedId);

    menu.style.top = `${Math.min(420, topPx)}px`;
    menu.innerHTML = `
      <div class="toy-quick-header">Toy Cursor: ${this.holdingToyOnCursor && equippedSpec ? equippedSpec.label : 'Off (Normal)'}</div>
      <div class="toy-quick-row" id="toy-quick-row"></div>
    `;
    const row = menu.querySelector('#toy-quick-row');
    unlockedToys.forEach((toy) => {
      const b = document.createElement('button');
      const toyDeltaText = this.formatDeltaSummary(this.getEffectiveActionDeltas('play', toy.id));
      b.className = `toy-quick-btn ${this.holdingToyOnCursor && toy.id === equippedId ? 'active' : ''}`;
      b.title = `${toy.label}: ${toyDeltaText}`;
      b.innerHTML = `<img src="${TOY_ASSETS[toy.id]}" alt="${toy.label}" />`;
      b.addEventListener('mouseenter', () => {
        this.previewActionStats('play', toy.id);
        const hdr = menu.querySelector('.toy-quick-header');
        if (hdr) hdr.textContent = `${toy.label} (${toyDeltaText})`;
      });
      b.addEventListener('mouseleave', () => {
        this.previewActionStats('play', equippedId);
        const hdr = menu.querySelector('.toy-quick-header');
        if (hdr) {
          hdr.textContent = `Toy Cursor: ${this.holdingToyOnCursor && equippedSpec ? equippedSpec.label : 'Off (Normal)'}`;
        }
      });
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.holdingToyOnCursor = true;
        this.updateDecor({ equippedToy: toy.id });
        this.updatePassiveToyCursor();
        this.hideToyQuickMenu();
        this.showBanner(`Holding ${toy.label} (Esc or Right-Click to put away)`);
      });
      row.appendChild(b);
    });

    const offBtn = document.createElement('button');
    offBtn.className = `toy-quick-off-btn ${!this.holdingToyOnCursor ? 'active' : ''}`;
    offBtn.textContent = 'Put Away';
    offBtn.title = 'Return to normal cursor';
    offBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.holdingToyOnCursor = false;
      this.updatePassiveToyCursor();
      this.hideToyQuickMenu();
    });
    row.appendChild(offBtn);

    menu.classList.remove('hidden');
  }

  scheduleHideToyMenu() {
    clearTimeout(this.toyMenuHideTimer);
    this.toyMenuHideTimer = setTimeout(() => this.hideToyQuickMenu(), 220);
  }

  hideToyQuickMenu() {
    clearTimeout(this.toyMenuHideTimer);
    const menu = document.getElementById('toy-quick-menu');
    const wasOpen = menu && !menu.classList.contains('hidden');
    if (menu) menu.classList.add('hidden');
    if (wasOpen) this.clearStatPreviews();
  }

  renderRoomDecor() {
    const r = this.state.room;
    const wallEl = document.getElementById('living-wall');
    const floorEl = document.getElementById('living-floor');
    wallEl.className = `living-wall wall-${r.wall}`;
    floorEl.className = `living-floor floor-${r.floor}`;

    const sofaEl = document.getElementById('living-sofa');
    const sofaSrc = COUCH_ASSETS[r.couch];
    sofaEl.classList.toggle('hidden', !sofaSrc);
    if (sofaSrc) sofaEl.src = sofaSrc;

    const fireEl = document.getElementById('living-fireplace');
    const fireSrc = FIREPLACE_ASSETS[r.fireplace];
    fireEl.classList.toggle('hidden', !fireSrc);
    if (fireSrc) fireEl.src = fireSrc;

    const shelfEl = document.getElementById('living-bookshelf');
    const shelfSrc = BOOKSHELF_ASSETS[r.bookshelf];
    shelfEl.classList.toggle('hidden', !shelfSrc);
    if (shelfSrc) shelfEl.src = shelfSrc;
  }

  renderBuildMode() {
    document.querySelectorAll('.build-tab').forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.tab === this.buildTab);
    });

    // Live scaled preview clone of living room
    const previewContainer = document.getElementById('build-preview-room');
    const livingClone = document.getElementById('view-living').cloneNode(true);
    livingClone.classList.remove('hidden');
    livingClone.removeAttribute('id');
    livingClone.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
    previewContainer.innerHTML = '';
    previewContainer.appendChild(livingClone);

    const picker = document.getElementById('material-picker');
    const r = this.state.room;
    const cat = this.state.catalog;

    const findLabel = (list, id) => (list.find((x) => x.id === id) || { label: id }).label;

    const makeSwatch = ({ category, roomKey, opt, previewHtml, shopTab }) => {
      const unlocked = this.isUnlocked(category, opt.id);
      const selected = r[roomKey] === opt.id;
      const btn = document.createElement('button');
      btn.className = `swatch-btn ${selected ? 'selected' : ''} ${unlocked ? '' : 'locked'}`.trim();
      const lockHtml = unlocked
        ? ''
        : `<span class="lock-badge"><img src="../../../assets/figma/ic_lock.png" alt="Locked" />${opt.price} pp</span>`;
      btn.innerHTML = `${lockHtml}${previewHtml}<span>${opt.label}</span>`;
      btn.addEventListener('click', () => {
        if (!unlocked) {
          this.audio.playAction('blocked');
          this.showBanner(`Unlock ${opt.label} in the Shop (${opt.price} pp)!`);
          this.openShop(shopTab);
          return;
        }
        if (roomKey === 'equippedToy') {
          this.holdingToyOnCursor = true;
        }
        this.updateDecor({ [roomKey]: opt.id });
      });
      return btn;
    };

    if (this.buildTab === 'furniture') {
      document.getElementById('build-preview-caption').textContent = 'Furniture Selected';
      document.getElementById('build-preview-summary').textContent =
        `${findLabel(cat.couches, r.couch)} • ${findLabel(cat.fireplaces, r.fireplace)} • ${findLabel(cat.bookshelves, r.bookshelf)}`;

      picker.innerHTML = `
        <div class="picker-title">Furnitures</div>
        <div class="picker-sub">Choose a finish or unlock more in the Shop.</div>
        <div class="picker-group-label">Couches</div>
        <div class="picker-grid" id="pick-couches"></div>
        <div class="picker-group-label">Fireplace</div>
        <div class="picker-grid" id="pick-fire"></div>
        <div class="picker-group-label">Bookshelves</div>
        <div class="picker-grid" id="pick-shelf"></div>
      `;

      cat.couches.forEach((opt) => {
        const src = COUCH_ASSETS[opt.id];
        picker.querySelector('#pick-couches').appendChild(
          makeSwatch({
            category: 'couches',
            roomKey: 'couch',
            opt,
            previewHtml: src ? `<img src="${src}" alt="" />` : '',
            shopTab: 'furniture',
          })
        );
      });

      cat.fireplaces.forEach((opt) => {
        const src = FIREPLACE_ASSETS[opt.id];
        picker.querySelector('#pick-fire').appendChild(
          makeSwatch({
            category: 'fireplaces',
            roomKey: 'fireplace',
            opt,
            previewHtml: src ? `<img src="${src}" alt="" />` : '',
            shopTab: 'furniture',
          })
        );
      });

      cat.bookshelves.forEach((opt) => {
        const src = BOOKSHELF_ASSETS[opt.id];
        picker.querySelector('#pick-shelf').appendChild(
          makeSwatch({
            category: 'bookshelves',
            roomKey: 'bookshelf',
            opt,
            previewHtml: src ? `<img src="${src}" alt="" />` : '',
            shopTab: 'furniture',
          })
        );
      });
    } else if (this.buildTab === 'walls') {
      document.getElementById('build-preview-caption').textContent = 'Walls Selected';
      document.getElementById('build-preview-summary').textContent =
        `${findLabel(cat.walls, r.wall)} walls + ${findLabel(cat.floors, r.floor)} floor`;

      picker.innerHTML = `
        <div class="picker-title">Walls</div>
        <div class="picker-sub">Choose a wallpaper finish.</div>
        <div class="picker-grid" id="pick-walls"></div>
      `;

      cat.walls.forEach((opt) => {
        picker.querySelector('#pick-walls').appendChild(
          makeSwatch({
            category: 'walls',
            roomKey: 'wall',
            opt,
            previewHtml: `<div class="swatch-color" style="background:${opt.color}"></div>`,
            shopTab: 'walls',
          })
        );
      });
    } else if (this.buildTab === 'toys') {
      document.getElementById('build-preview-caption').textContent = 'Equipped Toy';
      document.getElementById('build-preview-summary').textContent =
        `${findLabel(cat.toys || [], r.equippedToy || 'yarn')} (hover Play or pick here to swap)`;

      picker.innerHTML = `
        <div class="picker-title">Toys</div>
        <div class="picker-sub">Pick an unlocked toy or buy more in Shop.</div>
        <div class="picker-grid" id="pick-toys"></div>
      `;

      (cat.toys || []).forEach((opt) => {
        const src = TOY_ASSETS[opt.id];
        picker.querySelector('#pick-toys').appendChild(
          makeSwatch({
            category: 'toys',
            roomKey: 'equippedToy',
            opt,
            previewHtml: src ? `<img src="${src}" alt="" />` : '',
            shopTab: 'toys',
          })
        );
      });
    } else {
      document.getElementById('build-preview-caption').textContent = 'Floors Selected';
      document.getElementById('build-preview-summary').textContent =
        `${findLabel(cat.walls, r.wall)} walls + ${findLabel(cat.floors, r.floor)} floor`;

      picker.innerHTML = `
        <div class="picker-title">Floors</div>
        <div class="picker-sub">Choose a flooring finish.</div>
        <div class="picker-grid" id="pick-floors"></div>
      `;

      cat.floors.forEach((opt) => {
        picker.querySelector('#pick-floors').appendChild(
          makeSwatch({
            category: 'floors',
            roomKey: 'floor',
            opt,
            previewHtml: `<div class="swatch-color" style="background:${opt.color}"></div>`,
            shopTab: 'floors',
          })
        );
      });
    }
  }

  renderShopModal() {
    const modal = document.getElementById('shop-modal');
    modal.classList.toggle('hidden', !this.shopOpen);
    if (!this.shopOpen || !this.state) return;

    const prog = this.state.progression || {};
    const pp = prog.pawPoints || 0;
    document.getElementById('shop-pp-count').textContent = String(pp);

    document.querySelectorAll('.shop-tab').forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.shopTab === this.shopTab);
    });

    const cat = this.state.catalog;
    const room = this.state.room;
    const allItems = [
      ...(cat.toys || []).map((opt) => ({
        category: 'toys',
        categoryLabel: 'Toy (Cursor)',
        group: 'toys',
        roomKey: 'equippedToy',
        opt,
        previewHtml: TOY_ASSETS[opt.id] ? `<img class="shop-item-img" src="${TOY_ASSETS[opt.id]}" alt="" />` : '',
      })),
      ...cat.couches.map((opt) => ({
        category: 'couches',
        categoryLabel: 'Couch',
        group: 'furniture',
        roomKey: 'couch',
        opt,
        previewHtml: COUCH_ASSETS[opt.id] ? `<img class="shop-item-img" src="${COUCH_ASSETS[opt.id]}" alt="" />` : '',
      })),
      ...cat.fireplaces.map((opt) => ({
        category: 'fireplaces',
        categoryLabel: 'Fireplace',
        group: 'furniture',
        roomKey: 'fireplace',
        opt,
        previewHtml: FIREPLACE_ASSETS[opt.id] ? `<img class="shop-item-img" src="${FIREPLACE_ASSETS[opt.id]}" alt="" />` : '',
      })),
      ...cat.bookshelves.map((opt) => ({
        category: 'bookshelves',
        categoryLabel: 'Bookshelf',
        group: 'furniture',
        roomKey: 'bookshelf',
        opt,
        previewHtml: BOOKSHELF_ASSETS[opt.id] ? `<img class="shop-item-img" src="${BOOKSHELF_ASSETS[opt.id]}" alt="" />` : '',
      })),
      ...cat.walls.map((opt) => ({
        category: 'walls',
        categoryLabel: 'Wall',
        group: 'walls',
        roomKey: 'wall',
        opt,
        previewHtml: `<div class="shop-color-swatch" style="background:${opt.color}"></div>`,
      })),
      ...cat.floors.map((opt) => ({
        category: 'floors',
        categoryLabel: 'Floor',
        group: 'floors',
        roomKey: 'floor',
        opt,
        previewHtml: `<div class="shop-color-swatch" style="background:${opt.color}"></div>`,
      })),
    ].filter((entry) => entry.opt.price > 0 || (this.shopTab === 'toys' && entry.group === 'toys'));

    const visibleItems = allItems.filter((entry) => this.shopTab === 'all' || entry.group === this.shopTab);
    const grid = document.getElementById('shop-grid');
    grid.innerHTML = '';

    visibleItems.forEach((entry) => {
      const unlocked = this.isUnlocked(entry.category, entry.opt.id);
      const equipped = room[entry.roomKey] === entry.opt.id;
      const canAfford = pp >= entry.opt.price;

      const card = document.createElement('div');
      card.className = `shop-card ${unlocked ? 'owned' : ''}`;
      card.innerHTML = `
        <div class="shop-card-preview">
          ${entry.previewHtml}
          ${unlocked ? '' : '<img class="shop-card-lock" src="../../../assets/figma/ic_lock.png" alt="Locked" />'}
        </div>
        <div class="shop-card-meta">
          <div class="shop-card-name">${entry.opt.label}</div>
          <div class="shop-card-cat">${entry.categoryLabel}</div>
        </div>
        <div class="shop-card-footer"></div>
      `;

      const footer = card.querySelector('.shop-card-footer');
      if (!unlocked) {
        const priceEl = document.createElement('div');
        priceEl.className = 'shop-price';
        priceEl.innerHTML = `<img src="../../../assets/figma/ic_paw_point.png" alt="pp" /><span>${entry.opt.price} pp</span>`;
        footer.appendChild(priceEl);

        const buyBtn = document.createElement('button');
        buyBtn.className = `pixel-btn pixel-btn-amber shop-buy-btn ${canAfford ? '' : 'insufficient'}`.trim();
        buyBtn.textContent = 'Buy';
        buyBtn.addEventListener('click', () => this.buyItem(entry.category, entry.opt.id, entry.opt.label));
        footer.appendChild(buyBtn);
      } else if (equipped) {
        const tag = document.createElement('span');
        tag.className = 'shop-equipped-tag';
        tag.textContent = '✓ Equipped';
        footer.appendChild(tag);
      } else {
        const ownedLabel = document.createElement('span');
        ownedLabel.className = 'shop-card-cat';
        ownedLabel.textContent = 'Owned';
        footer.appendChild(ownedLabel);

        const equipBtn = document.createElement('button');
        equipBtn.className = 'pixel-btn pixel-btn-cream shop-buy-btn';
        equipBtn.textContent = 'Equip';
        equipBtn.addEventListener('click', () => this.updateDecor({ [entry.roomKey]: entry.opt.id }));
        footer.appendChild(equipBtn);
      }

      grid.appendChild(card);
    });
  }

  renderSettingsModal() {
    const modal = document.getElementById('settings-modal');
    modal.classList.toggle('hidden', !this.settingsOpen);
    if (!this.settingsOpen || !this.settingsDraft) return;

    document.getElementById('slider-sfx').value = this.settingsDraft.soundEffects;
    document.getElementById('val-sfx').textContent = `${this.settingsDraft.soundEffects}%`;
    document.getElementById('slider-bgm').value = this.settingsDraft.backgroundMusic;
    document.getElementById('val-bgm').textContent = `${this.settingsDraft.backgroundMusic}%`;

    const desktopBtn = document.getElementById('toggle-desktop');
    desktopBtn.className = `toggle-chip ${this.settingsDraft.showCatOnDesktop ? 'on' : 'off'}`;
    desktopBtn.textContent = this.settingsDraft.showCatOnDesktop ? '✓ ON' : 'OFF';

    const startupBtn = document.getElementById('toggle-startup');
    startupBtn.className = `toggle-chip ${this.settingsDraft.launchAtStartup ? 'on' : 'off'}`;
    startupBtn.textContent = this.settingsDraft.launchAtStartup ? '✓ ON' : 'OFF';

    this.updateSettingsUndoButton();
  }

  updateSettingsUndoButton() {
    const undoBtn = document.getElementById('btn-settings-undo');
    if (!undoBtn || !this.settingsDraft || !this.settingsSnapshotOnOpen) return;
    const hasChanges =
      Number(this.settingsDraft.soundEffects) !== Number(this.settingsSnapshotOnOpen.soundEffects) ||
      Number(this.settingsDraft.backgroundMusic) !== Number(this.settingsSnapshotOnOpen.backgroundMusic) ||
      Boolean(this.settingsDraft.showCatOnDesktop) !== Boolean(this.settingsSnapshotOnOpen.showCatOnDesktop) ||
      Boolean(this.settingsDraft.launchAtStartup) !== Boolean(this.settingsSnapshotOnOpen.launchAtStartup);
    undoBtn.disabled = !hasChanges;
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const controller = new RoomController();
  controller.init();
});
