(() => {
  const host = window.__cozyRoomAdminHost;
  if (!host || window.__cozyAdminPanelInitialized) return;
  window.__cozyAdminPanelInitialized = true;

  const REQUIRED_KEYS = ['1', '2', '9', '0'];
  const heldKeys = new Set();
  let comboTriggered = false;
  let unlocked = false;
  let open = false;

  const style = document.createElement('style');
  style.textContent = `
    .admin-scrim {
      position: absolute;
      inset: 0;
      background: rgba(44, 33, 24, 0.65);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 80;
    }
    .admin-dialog {
      width: 560px;
      max-height: 496px;
      background: #6a4528;
      border: 4px solid #2c2118;
      color: #f1e2c4;
      font-family: 'Pixelify Sans', monospace;
      display: flex;
      flex-direction: column;
    }
    .admin-header {
      height: 38px;
      flex-shrink: 0;
      background: #4e311b;
      border-bottom: 3px solid #2c2118;
      padding: 0 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-weight: 700;
      font-size: 18px;
    }
    .admin-body {
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      overflow-y: auto;
    }
    .admin-section {
      background: #5a3b22;
      border: 3px solid #2c2118;
      padding: 8px 10px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .admin-section-title {
      font-size: 13px;
      font-weight: 700;
      color: #d9a25b;
      text-transform: uppercase;
    }
    .admin-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .admin-label {
      font-size: 14px;
      font-weight: 700;
      min-width: 72px;
      flex-shrink: 0;
    }
    .admin-input-group {
      display: flex;
      align-items: center;
      gap: 5px;
      flex-shrink: 0;
    }
    .admin-num-input {
      width: 68px;
      height: 26px;
      background: #3b2a1c;
      border: 2px solid #2c2118;
      color: #f1e2c4;
      font-family: 'Consolas', 'Menlo', 'Courier New', monospace;
      font-variant-numeric: tabular-nums;
      font-size: 14px;
      font-weight: 700;
      padding: 0 6px;
      text-align: right;
    }
    .admin-preset-btn {
      height: 26px;
      padding: 0 7px;
      background: #8d6842;
      border: 2px solid #2c2118;
      color: #f1e2c4;
      font-family: 'Consolas', 'Menlo', 'Courier New', monospace;
      font-variant-numeric: tabular-nums;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .admin-preset-btn:hover {
      filter: brightness(1.1);
    }
    .admin-checkbox-row {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      color: #e6d2b1;
      cursor: pointer;
    }
    .admin-btn-danger {
      background: #9c3d32;
      color: #f1e2c4;
    }
    .admin-hint {
      font-size: 12px;
      line-height: 1.25;
      color: #c9b18b;
      flex: 1;
      min-width: 0;
    }
  `;
  document.head.appendChild(style);

  const stage = document.getElementById('stage');
  if (!stage) return;

  const scrim = document.createElement('div');
  scrim.id = 'admin-modal';
  scrim.className = 'admin-scrim hidden';
  scrim.innerHTML = `
    <div class="admin-dialog">
      <div class="admin-header">
        <span>Admin Tools (Testing)</span>
        <button id="admin-btn-close" class="pixel-btn pixel-btn-sm pixel-btn-cream">Close</button>
      </div>
      <div class="admin-body">
        <div class="admin-section">
          <div class="admin-section-title">1. Stat Bars (0 - 10)</div>
          <div class="admin-row">
            <span class="admin-label">Hunger</span>
            <div class="admin-input-group">
              <button class="admin-preset-btn" data-stat="hunger" data-val="0">0</button>
              <button class="admin-preset-btn" data-stat="hunger" data-val="5">5</button>
              <button class="admin-preset-btn" data-stat="hunger" data-val="10">10</button>
              <input id="admin-in-hunger" class="admin-num-input" type="number" min="0" max="10" step="0.5" value="5" />
            </div>
          </div>
          <div class="admin-row">
            <span class="admin-label">Energy</span>
            <div class="admin-input-group">
              <button class="admin-preset-btn" data-stat="energy" data-val="0">0</button>
              <button class="admin-preset-btn" data-stat="energy" data-val="5">5</button>
              <button class="admin-preset-btn" data-stat="energy" data-val="10">10</button>
              <input id="admin-in-energy" class="admin-num-input" type="number" min="0" max="10" step="0.5" value="5" />
            </div>
          </div>
          <div class="admin-row">
            <span class="admin-label">Mood</span>
            <div class="admin-input-group">
              <button class="admin-preset-btn" data-stat="mood" data-val="0">0</button>
              <button class="admin-preset-btn" data-stat="mood" data-val="5">5</button>
              <button class="admin-preset-btn" data-stat="mood" data-val="10">10</button>
              <input id="admin-in-mood" class="admin-num-input" type="number" min="0" max="10" step="0.5" value="5" />
            </div>
          </div>
          <label class="admin-checkbox-row">
            <input id="admin-sync-decay" type="checkbox" checked />
            <span>Sync natural decay (10 - bar) so recovery earns pp</span>
          </label>
          <div class="admin-row">
            <span class="admin-hint">Applies Hunger, Energy &amp; Mood together.</span>
            <button id="admin-btn-apply-stats" class="pixel-btn pixel-btn-sm pixel-btn-amber">Set Bars</button>
          </div>
        </div>

        <div class="admin-section">
          <div class="admin-section-title">2. Gold / Paw Points (pp)</div>
          <div class="admin-row">
            <span class="admin-label">Gold (pp)</span>
            <div class="admin-input-group">
              <button class="admin-preset-btn" data-gold="0">0</button>
              <button class="admin-preset-btn" data-gold="20">20</button>
              <button class="admin-preset-btn" data-gold="100">100</button>
              <button class="admin-preset-btn" data-gold="200">200</button>
              <input id="admin-in-gold" class="admin-num-input" type="number" min="0" step="1" value="0" />
            </div>
          </div>
          <div class="admin-row">
            <span id="admin-progress-hint" class="admin-hint">Sets your Paw Points balance directly (Bar progress: 0/3).</span>
            <button id="admin-btn-apply-gold" class="pixel-btn pixel-btn-sm pixel-btn-amber">Set Gold</button>
          </div>
        </div>

        <div class="admin-section">
          <div class="admin-section-title">3. Cat Archetype</div>
          <div class="admin-row">
            <span id="admin-archetype-hint" class="admin-hint">Current: Cozy Cat</span>
            <div class="admin-input-group">
              <button class="admin-preset-btn" data-archetype="default">Default</button>
              <button class="admin-preset-btn" data-archetype="fat">Fat</button>
              <button class="admin-preset-btn" data-archetype="energetic">Energetic</button>
              <button class="admin-preset-btn" data-archetype="pampered">Pampered</button>
            </div>
          </div>
        </div>

        <div class="admin-section">
          <div class="admin-section-title">4. Reset State</div>
          <div class="admin-row">
            <span class="admin-hint">Restores starter stats (5), 0 pp, shop locks, decor &amp; settings.</span>
            <button id="admin-btn-reset" class="pixel-btn pixel-btn-sm admin-btn-danger">Reset State</button>
          </div>
        </div>
      </div>
    </div>
  `;
  stage.appendChild(scrim);

  function syncInputsFromState() {
    const state = host.getState();
    if (!state) return;
    const prog = state.progression || {};
    document.getElementById('admin-in-hunger').value = String(state.pet.hunger);
    document.getElementById('admin-in-energy').value = String(state.pet.energy);
    document.getElementById('admin-in-mood').value = String(state.pet.mood);
    document.getElementById('admin-in-gold').value = String(prog.pawPoints || 0);
    const progVal = Number(prog.recoveryProgress || 0).toFixed(1).replace(/\.0$/, '');
    const threshold = prog.ppRecoveryThreshold || 4;
    const progHint = document.getElementById('admin-progress-hint');
    if (progHint) {
      progHint.textContent = `Sets your Paw Points balance directly (Hidden buffer: ${progVal}/${threshold}).`;
    }
    const archInfo = state.personality && state.personality.info;
    const archHint = document.getElementById('admin-archetype-hint');
    if (archHint && archInfo) {
      archHint.textContent = `Current: ${archInfo.label}`;
    }
  }

  function renderPanel() {
    scrim.classList.toggle('hidden', !open);
    if (open) {
      syncInputsFromState();
    }
  }

  async function postAdmin(endpoint, payload, successMessage) {
    const res = await fetch(`${host.baseUrl}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {}),
    });
    const data = await res.json();
    if (data.ok && data.state) {
      host.applyState(data.state);
      syncInputsFromState();
      if (successMessage) host.showBanner(successMessage);
    } else if (data.message) {
      host.showBanner(data.message);
    }
  }

  scrim.addEventListener('click', (e) => {
    if (e.target === scrim) {
      open = false;
      renderPanel();
    }
  });

  document.getElementById('admin-btn-close').addEventListener('click', () => {
    open = false;
    renderPanel();
  });

  scrim.querySelectorAll('[data-stat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const stat = btn.dataset.stat;
      document.getElementById(`admin-in-${stat}`).value = btn.dataset.val;
    });
  });

  scrim.querySelectorAll('[data-gold]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('admin-in-gold').value = btn.dataset.gold;
    });
  });

  scrim.querySelectorAll('[data-archetype]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const archetype = btn.dataset.archetype;
      postAdmin('/api/admin/personality', { archetype }, `Admin: Archetype set to ${archetype}!`);
    });
  });

  document.getElementById('admin-btn-apply-stats').addEventListener('click', () => {
    postAdmin(
      '/api/admin/stats',
      {
        hunger: Number(document.getElementById('admin-in-hunger').value),
        energy: Number(document.getElementById('admin-in-energy').value),
        mood: Number(document.getElementById('admin-in-mood').value),
        syncNaturalDecay: document.getElementById('admin-sync-decay').checked,
      },
      'Admin: Stat bars updated!'
    );
  });

  document.getElementById('admin-btn-apply-gold').addEventListener('click', () => {
    postAdmin(
      '/api/admin/gold',
      {
        gold: Number(document.getElementById('admin-in-gold').value),
      },
      'Admin: Gold (pp) updated!'
    );
  });

  document.getElementById('admin-btn-reset').addEventListener('click', () => {
    if (host.resetOnboarding) host.resetOnboarding();
    postAdmin('/api/admin/reset', {}, 'Admin: State reset to default!');
  });

  function normalizeShortcutKey(e) {
    if (e.code === 'Digit1' || e.code === 'Numpad1' || e.key === '1') return '1';
    if (e.code === 'Digit2' || e.code === 'Numpad2' || e.key === '2') return '2';
    if (e.code === 'Digit9' || e.code === 'Numpad9' || e.key === '9') return '9';
    if (e.code === 'Digit0' || e.code === 'Numpad0' || e.key === '0') return '0';
    return null;
  }

  window.addEventListener('keydown', (e) => {
    const k = normalizeShortcutKey(e);
    if (!k) return;
    const activeEl = document.activeElement;
    if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')) return;

    heldKeys.add(k);
    if (!comboTriggered && REQUIRED_KEYS.every((req) => heldKeys.has(req))) {
      comboTriggered = true;
      e.preventDefault();
      if (!unlocked) {
        unlocked = true;
        open = true;
        host.showBanner('Admin Tools Unlocked (1+2+9+0)');
      } else {
        open = !open;
      }
      renderPanel();
    }
  });

  window.addEventListener('keyup', (e) => {
    const k = normalizeShortcutKey(e);
    if (k) {
      heldKeys.delete(k);
    }
    if (!REQUIRED_KEYS.every((req) => heldKeys.has(req))) {
      comboTriggered = false;
    }
  });

  window.addEventListener('blur', () => {
    heldKeys.clear();
    comboTriggered = false;
  });
})();
