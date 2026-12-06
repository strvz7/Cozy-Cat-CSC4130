const OVERLAY_TOY_ASSETS = {
  yarn: '../../../assets/figma/ic_yarn.png',
  fish_doll: '../../../assets/toys/toy_fish.png',
  mouse: '../../../assets/toys/toy_mouse.png',
  fishing_rod: '../../../assets/toys/toy_rod.png',
  teddy_bear: '../../../assets/toys/toy_teddy.png',
};

class DesktopOverlayController {
  constructor() {
    this.config = null;
    this.state = null;
    this.ws = null;
    this.audio = new window.CozyAudio();
    this.audio.roomVisible = false;

    this.catEl = document.getElementById('overlay-cat');
    this.petAnimEl = document.getElementById('overlay-pet-anim');
    this.hintEl = document.getElementById('hint-bubble');
    this.menuEl = document.getElementById('cat-menu');
    this.quitEl = document.getElementById('quit-dialog');
    this.rootEl = document.getElementById('overlay-root');
    this.toyCursorEl = document.getElementById('overlay-toy-cursor');
    this.toyBannerEl = document.getElementById('overlay-toy-banner');
    this.toyBannerIconEl = document.getElementById('overlay-toy-banner-icon');
    this.arrivalToastEl = document.getElementById('overlay-arrival-toast');
    this.pendingOverlayShown = false;
    this.arrivalToastTimer = null;

    this.toyMode = false;
    this.toyPointerX = 540;
    this.toyPointerY = 400;
    this.toyRafId = null;
    this.toyLastFrameAt = 0;
    this.toyLastHeartAt = 0;

    this.x = 540;
    this.y = 400;
    this.positionInitialized = false;
    this.direction = 1; // 1 = right, -1 = left
    this.walkFrame = 0;
    this.dragFrame = 0;
    this.idlePauseTicks = 0;
    this.jumpTicks = 0;
    this.jumpTotalTicks = 4;
    this.menuOpen = false;
    this.quitOpen = false;
    this.menuIndex = 0;
    this.hoverCount = 0;
    this.petAnimTimer = null;
    this.hintTimeout = null;
    this.petting = false;

    // Drag state
    this.pointerDown = false;
    this.isDragging = false;
    this.suppressNextClick = false;
    this.dragStartX = 0;
    this.dragStartY = 0;
    this.dragOffsetX = 0;
    this.dragOffsetY = 0;
  }

  async init() {
    this.config = await window.cozyApi.getConfig();
    const w = window.innerWidth || (this.config.workArea && this.config.workArea.width) || 960;
    const h = window.innerHeight || (this.config.workArea && this.config.workArea.height) || 640;

    this.x = Math.round(w * 0.58);
    this.y = Math.max(0, h - 96);

    await this.fetchState();
    this.connectWebSocket();
    this.bindEvents();
    this.positionCat();
    this.startAnimationLoop();
  }

  async fetchState() {
    const res = await fetch(`${this.config.baseUrl}/api/state`);
    const data = await res.json();
    if (data.ok) {
      this.applyState(data.state);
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
        if (msg.data.actionId === 'pet') {
          this.playPetHearts();
        }
      }
    };
    this.ws.onclose = () => {
      setTimeout(() => this.connectWebSocket(), 1500);
    };
  }

  applyState(nextState) {
    this.state = nextState;
    this.audio.setVolumes(nextState.settings.soundEffects, 0);

    // Only restore saved position once on startup so periodic decay broadcasts
    // never overwrite live walking/dragged coordinates.
    if (!this.positionInitialized) {
      this.positionInitialized = true;
      if (nextState.overlay.x !== null && nextState.overlay.y !== null) {
        const maxX = Math.max(0, window.innerWidth - 96);
        const maxY = Math.max(0, window.innerHeight - 96);
        this.x = Math.min(maxX, Math.max(0, nextState.overlay.x));
        this.y = Math.min(maxY, Math.max(0, nextState.overlay.y));
        this.positionCat();
      }
    }

    const pill = document.getElementById('menu-roaming-pill');
    if (pill) {
      const isOn = Boolean(nextState.overlay.roaming);
      pill.textContent = isOn ? 'ON' : 'OFF';
      pill.classList.toggle('on', isOn);
    }

    if (this.pendingOverlayShown) {
      this.handleOverlayShown();
    }
  }

  updateInteractiveFlag() {
    const shouldInteract =
      this.toyMode || this.hoverCount > 0 || this.menuOpen || this.quitOpen || this.pointerDown || this.isDragging;
    window.cozyApi.setOverlayInteractive(shouldInteract);
  }

  toggleToyMode(forceState = null) {
    const next = forceState === null ? !this.toyMode : Boolean(forceState);
    if (next === this.toyMode) return;
    this.toyMode = next;

    if (this.toyMode) {
      if (this.menuOpen) this.closeMenu();
      this.dismissHint();
      const toyId = (this.state && this.state.room && this.state.room.equippedToy) || 'yarn';
      const toySrc = OVERLAY_TOY_ASSETS[toyId] || OVERLAY_TOY_ASSETS.yarn;
      this.toyCursorEl.src = toySrc;
      this.toyBannerIconEl.src = toySrc;
      this.toyPointerX = Math.min(window.innerWidth - 40, this.x + 120);
      this.toyPointerY = Math.max(60, this.y + 40);
      this.toyCursorEl.style.left = `${this.toyPointerX}px`;
      this.toyCursorEl.style.top = `${this.toyPointerY}px`;
      this.toyCursorEl.classList.remove('hidden');
      this.toyBannerEl.classList.remove('hidden');
      this.rootEl.classList.add('overlay-toy-active');
      this.updateInteractiveFlag();
      this.startToyModeLoop();
    } else {
      if (this.toyRafId) {
        cancelAnimationFrame(this.toyRafId);
        this.toyRafId = null;
      }
      this.toyCursorEl.classList.add('hidden');
      this.toyBannerEl.classList.add('hidden');
      this.rootEl.classList.remove('overlay-toy-active');
      this.updateInteractiveFlag();
      fetch(`${this.config.baseUrl}/api/overlay/position`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ x: this.x, y: this.y }),
      }).catch(() => {});
    }
  }

  startToyModeLoop() {
    if (this.toyRafId) cancelAnimationFrame(this.toyRafId);
    const step = (now) => {
      if (!this.toyMode) return;
      if (!this.petting && !this.isDragging) {
        const archetype = this.getArchetypeId();
        const equippedToy = (this.state && this.state.room && this.state.room.equippedToy) || 'yarn';
        const interested = archetype !== 'pampered' || equippedToy === 'teddy_bear';
        if (interested) {
          const spriteW = archetype === 'fat' ? 120 : 96;
          const maxX = Math.max(16, window.innerWidth - spriteW - 16);
          const maxY = Math.max(16, window.innerHeight - 96);
          const targetX = Math.max(16, Math.min(maxX, this.toyPointerX - spriteW / 2));
          const targetY = Math.max(16, Math.min(maxY, this.toyPointerY - 48));
          const dx = targetX - this.x;
          const dy = targetY - this.y;
          const dist = Math.hypot(dx, dy);

          const archInfo = (this.state && this.state.personality && this.state.personality.info) || {};
          const speed =
            archetype === 'fat' && equippedToy === 'fish_doll'
              ? (archInfo.fishDollFollowSpeed || 2.3)
              : (archInfo.cursorFollowSpeed || 2.8);

          if (dist > 34) {
            const move = Math.min(dist - 34, speed);
            this.x += (dx / dist) * move;
            this.y += (dy / dist) * move;
            if (Math.abs(dx) > 1.5) this.direction = dx >= 0 ? 1 : -1;
            if (now - this.toyLastFrameAt > 120) {
              this.walkFrame = (this.walkFrame + 1) % 24;
              this.toyLastFrameAt = now;
            }
            this.applyArchetypeWalkSprite(archetype);
            this.positionCat();
          } else {
            if (now - this.toyLastFrameAt > 240) {
              this.walkFrame = (this.walkFrame + 1) % 24;
              this.toyLastFrameAt = now;
            }
            this.applyArchetypeIdleSprite(archetype);
            this.positionCat();
          }

          if (dist < 130 && now - this.toyLastHeartAt > 950) {
            this.toyLastHeartAt = now;
            this.spawnOverlayHeart(archetype);
          }
        }
      }
      this.toyRafId = requestAnimationFrame(step);
    };
    this.toyRafId = requestAnimationFrame(step);
  }

  spawnOverlayHeart(archetype) {
    const catW = archetype === 'fat' ? 120 : 96;
    const heart = document.createElement('img');
    heart.src = '../../../assets/figma/ic_heart.png';
    heart.style.position = 'absolute';
    heart.style.width = '22px';
    heart.style.height = '22px';
    heart.style.pointerEvents = 'none';
    heart.style.imageRendering = 'pixelated';
    heart.style.left = `${Math.round(this.x + catW / 2 - 11 + (Math.random() - 0.5) * 40)}px`;
    heart.style.top = `${Math.max(8, Math.round(this.y - 8))}px`;
    heart.style.transition = 'transform 0.9s ease-out, opacity 0.9s ease-out';
    this.rootEl.appendChild(heart);
    requestAnimationFrame(() => {
      heart.style.transform = 'translateY(-42px)';
      heart.style.opacity = '0';
    });
    setTimeout(() => heart.remove(), 950);
  }

  bindEvents() {
    document.querySelectorAll('.interactive').forEach((el) => {
      el.addEventListener('mouseenter', () => {
        this.hoverCount += 1;
        this.updateInteractiveFlag();
      });
      el.addEventListener('mouseleave', () => {
        this.hoverCount = Math.max(0, this.hoverCount - 1);
        this.updateInteractiveFlag();
      });
    });

    // Drag cat around on screen (disabled during Toy/Pet mode so clicks pet directly)
    this.catEl.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || this.petting || this.toyMode) return;
      this.pointerDown = true;
      this.isDragging = false;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.dragOffsetX = e.clientX - this.x;
      this.dragOffsetY = e.clientY - this.y;
      this.updateInteractiveFlag();
    });

    window.addEventListener('mousemove', (e) => {
      if (this.toyMode) {
        this.toyPointerX = e.clientX;
        this.toyPointerY = e.clientY;
        this.toyCursorEl.style.left = `${e.clientX}px`;
        this.toyCursorEl.style.top = `${e.clientY}px`;
      }
      if (!this.pointerDown) return;
      const dist = Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY);
      if (!this.isDragging && dist > 6) {
        this.isDragging = true;
        if (this.menuOpen) this.closeMenu();
        this.dismissHint();
        this.catEl.classList.add('dragging');
        this.catEl.classList.remove('facing-left');
        this.applyArchetypeDragSprite(this.getArchetypeId());
      }
      if (this.isDragging) {
        const maxX = Math.max(0, window.innerWidth - 96);
        const maxY = Math.max(0, window.innerHeight - 96);
        this.x = Math.min(maxX, Math.max(0, e.clientX - this.dragOffsetX));
        this.y = Math.min(maxY, Math.max(0, e.clientY - this.dragOffsetY));
        this.positionCat();
      }
    });

    window.addEventListener('mouseup', () => {
      if (!this.pointerDown) return;
      const wasDragging = this.isDragging;
      this.pointerDown = false;
      this.isDragging = false;
      this.catEl.classList.remove('dragging');
      if (wasDragging) {
        this.suppressNextClick = true;
        fetch(`${this.config.baseUrl}/api/overlay/position`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ x: this.x, y: this.y }),
        }).catch(() => {});
      }
      this.updateInteractiveFlag();
    });

    // Left-click cat: in Toy & Pet mode directly pet the cat; otherwise scoot away
    this.catEl.addEventListener('click', (e) => {
      if (e.button !== 0) return;
      if (this.toyMode) {
        fetch(`${this.config.baseUrl}/api/actions/pet`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ source: 'overlay' }),
        }).catch(() => {});
        return;
      }
      if (this.suppressNextClick) {
        this.suppressNextClick = false;
        return;
      }
      if (this.menuOpen) {
        this.closeMenu();
        return;
      }
      this.moveAwayFromCursor(e.clientX);
    });

    // Right-click anywhere in Toy Mode exits Toy Mode cleanly
    window.addEventListener('contextmenu', (e) => {
      if (this.toyMode) {
        e.preventDefault();
        this.toggleToyMode(false);
      }
    });

    // Right-click cat: open Cozy Cat context menu
    this.catEl.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.toyMode) {
        this.toggleToyMode(false);
        return;
      }
      window.cozyApi.focusOverlay();
      this.dismissHint();
      this.openMenu();
    });

    const hintBtn = document.getElementById('btn-hint-dismiss');
    if (hintBtn) {
      hintBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.dismissHint();
      });
    }

    // Menu item clicks
    this.menuEl.querySelectorAll('.menu-item').forEach((btn, idx) => {
      btn.addEventListener('mouseenter', () => {
        this.setMenuSelection(idx);
      });
      btn.addEventListener('click', () => {
        this.executeMenuAction(btn.dataset.action);
      });
    });

    document.getElementById('btn-quit-cancel').addEventListener('click', () => {
      this.quitOpen = false;
      this.quitEl.classList.add('hidden');
      this.updateInteractiveFlag();
    });

    document.getElementById('btn-quit-confirm').addEventListener('click', () => {
      window.cozyApi.quitApp();
    });

    // Click outside menu closes menu
    document.getElementById('overlay-root').addEventListener('mousedown', (e) => {
      if (this.menuOpen && !e.target.closest('#cat-menu') && !e.target.closest('#overlay-cat')) {
        this.closeMenu();
      }
    });

    // Keyboard navigation: Esc exits Toy Mode, Tab opens menu, ArrowUp/Down navigate, Enter activates
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.toyMode) {
        e.preventDefault();
        this.toggleToyMode(false);
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        this.dismissHint();
        if (this.menuOpen) {
          this.closeMenu();
        } else {
          this.openMenu();
        }
        return;
      }

      if (this.quitOpen) {
        if (e.key === 'Escape') {
          this.quitOpen = false;
          this.quitEl.classList.add('hidden');
          this.updateInteractiveFlag();
        } else if (e.key === 'Enter') {
          window.cozyApi.quitApp();
        }
        return;
      }

      if (!this.menuOpen) return;
      const items = this.menuEl.querySelectorAll('.menu-item');
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.setMenuSelection((this.menuIndex + 1) % items.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        this.setMenuSelection((this.menuIndex - 1 + items.length) % items.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        this.executeMenuAction(items[this.menuIndex].dataset.action);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.closeMenu();
      }
    });

    window.cozyApi.onOverlayShortcut((payload) => {
      if (!payload) return;
      if (payload.command === 'overlay-shown') {
        this.handleOverlayShown();
      } else if (payload.command === 'toggle-menu') {
        this.dismissHint();
        this.menuOpen ? this.closeMenu() : this.openMenu();
      } else if (payload.command === 'toggle-toy-mode') {
        this.toggleToyMode();
      } else if (payload.command === 'open-quit-confirm') {
        this.openQuitDialog();
      }
    });
  }

  handleOverlayShown() {
    if (!this.state) {
      this.pendingOverlayShown = true;
      return;
    }
    this.pendingOverlayShown = false;
    this.showArrivalToast();
    if (!this.state.overlay.seenHintBubble && !this.menuOpen && !this.toyMode) {
      this.showHintBubble(false);
    }
  }

  showArrivalToast() {
    if (!this.arrivalToastEl) return;
    this.arrivalToastEl.classList.remove('hidden');
    clearTimeout(this.arrivalToastTimer);
    this.arrivalToastTimer = setTimeout(() => {
      if (this.arrivalToastEl) this.arrivalToastEl.classList.add('hidden');
    }, 5500);
  }

  hideArrivalToast() {
    clearTimeout(this.arrivalToastTimer);
    if (this.arrivalToastEl) this.arrivalToastEl.classList.add('hidden');
  }

  showHintBubble(autoHide = true) {
    this.hintEl.classList.remove('hidden');
    this.positionHintBubble();
    this.updateInteractiveFlag();
    clearTimeout(this.hintTimeout);
    if (autoHide) {
      this.hintTimeout = setTimeout(() => {
        this.dismissHint();
      }, 12000);
    }
  }

  dismissHint() {
    this.hideArrivalToast();
    if (!this.hintEl.classList.contains('hidden')) {
      this.hintEl.classList.add('hidden');
      this.hoverCount = 0;
      this.updateInteractiveFlag();
      fetch(`${this.config.baseUrl}/api/overlay/hint-dismiss`, { method: 'POST' }).catch(() => {});
    }
    if (this.hintTimeout) {
      clearTimeout(this.hintTimeout);
      this.hintTimeout = null;
    }
  }

  moveAwayFromCursor(cursorX) {
    const maxX = Math.max(0, window.innerWidth - 96);
    const jump = 220;
    const goLeft = cursorX > this.x + 48 || this.x + jump > maxX;
    this.direction = goLeft ? -1 : 1;
    this.x = Math.max(16, Math.min(maxX - 16, this.x + this.direction * jump));
    this.positionCat();
    fetch(`${this.config.baseUrl}/api/overlay/position`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ x: this.x, y: this.y }),
    }).catch(() => {});
  }

  openMenu() {
    this.menuOpen = true;
    this.menuEl.classList.remove('hidden');
    this.setMenuSelection(0);

    const menuW = 256;
    const menuH = 196;
    const left = Math.min(window.innerWidth - menuW - 12, Math.max(12, this.x + 76));
    const top = Math.max(12, this.y - menuH + 26);
    this.menuEl.style.left = `${left}px`;
    this.menuEl.style.top = `${top}px`;
    this.updateInteractiveFlag();
  }

  closeMenu() {
    this.menuOpen = false;
    this.menuEl.classList.add('hidden');
    this.updateInteractiveFlag();
  }

  setMenuSelection(idx) {
    const items = this.menuEl.querySelectorAll('.menu-item');
    this.menuIndex = idx;
    items.forEach((btn, i) => btn.classList.toggle('active', i === idx));
  }

  async executeMenuAction(action) {
    if (action === 'open-room') {
      this.closeMenu();
      window.cozyApi.openRoom();
    } else if (action === 'pet-cat') {
      this.closeMenu();
      await fetch(`${this.config.baseUrl}/api/actions/pet`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: 'overlay' }),
      });
    } else if (action === 'toggle-toy-mode') {
      this.closeMenu();
      this.toggleToyMode(true);
    } else if (action === 'show-shortcuts') {
      this.closeMenu();
      this.showHintBubble(false);
    } else if (action === 'toggle-roaming') {
      await fetch(`${this.config.baseUrl}/api/overlay/roaming`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
    } else if (action === 'quit-prompt') {
      this.closeMenu();
      this.openQuitDialog();
    }
  }

  openQuitDialog() {
    this.quitOpen = true;
    this.quitEl.classList.remove('hidden');
    const left = Math.round((window.innerWidth - 312) / 2);
    const top = Math.round((window.innerHeight - 210) / 2);
    this.quitEl.style.left = `${left}px`;
    this.quitEl.style.top = `${top}px`;
    this.updateInteractiveFlag();
  }

  playPetHearts() {
    this.audio.playAction('pet');
    this.petting = true;
    const archetype = this.getArchetypeId();
    this.applyArchetypeIdleSprite(archetype);
    const root = document.getElementById('overlay-root');
    const catW = archetype === 'fat' ? 120 : 96;

    const spawnHeart = () => {
      const heart = document.createElement('img');
      heart.src = '../../../assets/figma/ic_heart.png';
      heart.style.position = 'absolute';
      heart.style.width = '22px';
      heart.style.height = '22px';
      heart.style.pointerEvents = 'none';
      heart.style.imageRendering = 'pixelated';
      heart.style.left = `${Math.round(this.x + catW / 2 - 11 + (Math.random() - 0.5) * 40)}px`;
      heart.style.top = `${Math.max(8, Math.round(this.y - 8))}px`;
      heart.style.transition = 'transform 0.9s ease-out, opacity 0.9s ease-out';
      root.appendChild(heart);
      requestAnimationFrame(() => {
        heart.style.transform = 'translateY(-42px)';
        heart.style.opacity = '0';
      });
      setTimeout(() => heart.remove(), 950);
    };

    spawnHeart();
    clearInterval(this.petAnimTimer);
    this.petAnimTimer = setInterval(spawnHeart, 280);

    setTimeout(() => {
      clearInterval(this.petAnimTimer);
      this.petting = false;
    }, 1700);
  }

  positionCat() {
    this.catEl.style.left = `${Math.round(this.x)}px`;
    this.catEl.style.top = `${Math.round(this.y)}px`;
    this.catEl.classList.toggle('facing-left', !this.isDragging && this.direction < 0);
    if (!this.hintEl.classList.contains('hidden')) {
      this.positionHintBubble();
    }
  }

  positionHintBubble() {
    const left = Math.min(window.innerWidth - 300, Math.max(12, this.x - 60));
    const top = Math.max(12, this.y - 165);
    this.hintEl.style.left = `${Math.round(left)}px`;
    this.hintEl.style.top = `${Math.round(top)}px`;
  }

  getArchetypeId() {
    return (this.state && this.state.personality && this.state.personality.current) || 'default';
  }

  getSpeedMultiplier() {
    return (
      (this.state &&
        this.state.personality &&
        this.state.personality.info &&
        this.state.personality.info.speedMultiplier) ||
      1
    );
  }

  applyArchetypeIdleSprite(archetype) {
    this.catEl.style.filter =
      archetype === 'pampered'
        ? 'drop-shadow(0 0 6px rgba(255, 224, 128, 0.72)) drop-shadow(0 0 14px rgba(255, 200, 72, 0.42))'
        : '';
    this.catEl.style.backgroundRepeat = 'no-repeat';
    if (archetype === 'fat') {
      this.catEl.style.width = '120px';
      this.catEl.style.backgroundImage = "url('../../../assets/cat/cat_fat_idle.png')";
      this.catEl.style.backgroundSize = '960px 96px';
      this.catEl.style.backgroundPosition = `${-((this.walkFrame % 8) * 120)}px 0px`;
    } else if (archetype === 'energetic') {
      this.catEl.style.width = '96px';
      this.catEl.style.backgroundImage = "url('../../../assets/cat/cat_energetic_idle.png')";
      this.catEl.style.backgroundSize = '960px 96px';
      this.catEl.style.backgroundPosition = `${-((this.walkFrame % 10) * 96)}px 0px`;
    } else if (archetype === 'pampered') {
      this.catEl.style.width = '96px';
      this.catEl.style.backgroundImage = "url('../../../assets/cat/cat_pampered_idle.png')";
      this.catEl.style.backgroundSize = '384px 96px';
      this.catEl.style.backgroundPosition = `${-((this.walkFrame % 4) * 96)}px 0px`;
    } else {
      this.catEl.style.width = '96px';
      this.catEl.style.backgroundImage = "url('../../../assets/cat/sideidle.png')";
      this.catEl.style.backgroundSize = '288px 96px';
      this.catEl.style.backgroundPosition = `${-((this.walkFrame % 3) * 96)}px 0px`;
    }
  }

  applyArchetypeWalkSprite(archetype) {
    this.catEl.style.filter =
      archetype === 'pampered'
        ? 'drop-shadow(0 0 6px rgba(255, 224, 128, 0.72)) drop-shadow(0 0 14px rgba(255, 200, 72, 0.42))'
        : '';
    this.catEl.style.backgroundRepeat = 'no-repeat';
    if (archetype === 'fat') {
      this.catEl.style.width = '120px';
      this.catEl.style.backgroundImage = "url('../../../assets/cat/cat_foodie_walk.png')";
      this.catEl.style.backgroundSize = '480px 96px';
      this.catEl.style.backgroundPosition = `${-((this.walkFrame % 4) * 120)}px 0px`;
    } else if (archetype === 'energetic') {
      this.catEl.style.width = '96px';
      this.catEl.style.backgroundImage = "url('../../../assets/cat/cat_zoomie_run.png')";
      this.catEl.style.backgroundSize = '384px 96px';
      this.catEl.style.backgroundPosition = `${-((this.walkFrame % 4) * 96)}px 0px`;
    } else {
      this.catEl.style.width = '96px';
      this.catEl.style.backgroundImage = "url('../../../assets/cat/sidewalk.png')";
      this.catEl.style.backgroundSize = '288px 96px';
      this.catEl.style.backgroundPosition = `${-((this.walkFrame % 3) * 96)}px 0px`;
    }
  }

  applyArchetypeDragSprite(archetype) {
    // Only default cat has a dangling sprite; other forms keep their own sprite with a tilt
    if (archetype === 'default') {
      this.catEl.style.width = '96px';
      this.catEl.style.filter = '';
      this.catEl.style.backgroundRepeat = 'no-repeat';
      this.catEl.style.backgroundImage = "url('../../../assets/cat/cat_drag.png')";
      this.catEl.style.backgroundSize = '192px 96px';
      this.catEl.style.backgroundPosition = `${-((this.dragFrame % 2) * 96)}px 0px`;
    } else {
      this.applyArchetypeIdleSprite(archetype);
    }
  }

  startAnimationLoop() {
    setInterval(() => {
      if (this.petting || this.toyMode) return;
      if (this.isDragging) {
        this.dragFrame = (this.dragFrame + 1) % 8;
        this.walkFrame = (this.walkFrame + 1) % 24;
        this.applyArchetypeDragSprite(this.getArchetypeId());
        return;
      }

      const archetype = this.getArchetypeId();
      const speedMult = this.getSpeedMultiplier();
      const roaming = this.state ? this.state.overlay.roaming : true;
      const spriteWidth = archetype === 'fat' ? 120 : 96;
      const maxX = Math.max(16, window.innerWidth - spriteWidth - 16);

      if (roaming && !this.menuOpen && !this.quitOpen) {
        // Energetic cat hops periodically while roaming
        if (archetype === 'energetic' && this.jumpTicks > 0) {
          const stepIdx = this.jumpTotalTicks - this.jumpTicks;
          const t = (stepIdx + 0.5) / this.jumpTotalTicks;
          const jumpArc = Math.round(Math.sin(t * Math.PI) * 38);
          this.x = Math.max(16, Math.min(maxX, this.x + this.direction * 18));
          this.catEl.style.width = '96px';
          this.catEl.style.filter = '';
          this.catEl.style.backgroundRepeat = 'no-repeat';
          this.catEl.style.backgroundImage = "url('../../../assets/cat/cat_pounce.png')";
          this.catEl.style.backgroundSize = '384px 96px';
          this.catEl.style.backgroundPosition = `${-(Math.min(3, stepIdx) * 96)}px 0px`;
          this.catEl.style.left = `${Math.round(this.x)}px`;
          this.catEl.style.top = `${Math.max(0, Math.round(this.y - jumpArc))}px`;
          this.catEl.classList.toggle('facing-left', this.direction < 0);
          this.jumpTicks -= 1;
          return;
        }

        if (this.idlePauseTicks > 0) {
          this.idlePauseTicks -= 1;
          this.walkFrame = (this.walkFrame + 1) % 24;
          this.applyArchetypeIdleSprite(archetype);
          this.positionCat();
        } else {
          this.x += this.direction * Math.round(14 * speedMult);
          if (this.x >= maxX) {
            this.x = maxX;
            this.direction = -1;
          } else if (this.x <= 16) {
            this.x = 16;
            this.direction = 1;
          } else if (archetype === 'energetic' && Math.random() < 0.08) {
            this.jumpTicks = this.jumpTotalTicks;
          } else if (Math.random() < 0.04) {
            this.idlePauseTicks = 6;
          }
          this.walkFrame = (this.walkFrame + 1) % 24;
          this.applyArchetypeWalkSprite(archetype);
          this.positionCat();
        }
      } else {
        this.walkFrame = (this.walkFrame + 1) % 24;
        this.applyArchetypeIdleSprite(archetype);
        this.positionCat();
      }
    }, 210);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const overlay = new DesktopOverlayController();
  overlay.init();
});
