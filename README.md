# Cozy Cat App

A pixel-art Windows desktop virtual pet companion built with **Electron**, **Node.js**, **Express**, and **WebSockets**. Cozy Cat combines an interactive two-room home (**Living Room** + **Bathroom**), an **Inventory** & **Cozy Shop**, emergent **Cat Variations**, interactive **Cursor Toys**, CSV-driven game balance, and a transparent, always-on-top **Windows Desktop Overlay** and **System Tray** companion.

---

## Features

### Virtual Pet Care & Needs
- **Three Live Status Meters** (`0–10` scale): **HUNGER**, **ENERGY**, and **MOOD**, with passive real-time decay (`Hunger`: `0.25/min`, `Energy`: `0.20/min`, `Mood`: `0.22/min`, offline catch-up capped at `120` minutes).
- **Autonomous Room Roaming**: Cozy Cat walks around the walkable floor area in both the Living Room and Bathroom between idle animations (with archetype-specific sprites, speeds, and jumps).
- **Floating Stat Deltas & Guards**: Shows `+n` / `-n` and `+1 pp` floating deltas, prevents mid-animation spam, and displays clear feedback bubbles/banners when stats are full, too low, or refused by the cat's personality.

### Rooms & Care Actions

| Room | Action | Base Effect | Notes |
| --- | --- | --- | --- |
| **Living Room** | **Feed** | `Hunger +2` | Fills bowl with pixel kibble (`p4_food.png`) and plays an archetype-aware munch animation with crumbs; pushes `+1 default` trait |
| **Living Room** | **Fish** | `Hunger +1`, `Mood +1` | Archetype-aware fish treat munch animation with crumbs & hearts; pushes `+2 fat` traits |
| **Living Room** | **Play** | Depends on equipped toy | **Yarn ball** plays `catwithyarn` animation; Shop toys launch interactive cursor-chase with hearts |
| **Living Room** | **Pet** | `Mood +1` | Sidebar button or click directly on the cat (archetype bounce + floating hearts); pushes `+1 default` trait |
| **Living Room** | **Sleep** | `Energy +3`, `Hunger -1` | Cat bed nap animation (`Hunger ≥ 1`) with sliced purring SFX; pushes `+1 default` trait |
| **Bathroom** | **Bath** | `Energy +1`, `Mood -2` | Archetype-aware bathtub animation (`Mood ≥ 2`) with folding shower curtain & pixel soap bubbles; pushes `+1 pampered` trait |
| **Bathroom** | **Toilet** | `Hunger -1`, `Mood +1` | Archetype-aware toilet animation (`Hunger ≥ 1`) with pixel sparkles; pushes `+1 pampered` trait |
| **Bathroom** | **Wash Hands** | `Energy +1` | Archetype-aware washbasin animation with pixel water droplets & soap bubbles; pushes `+1 pampered` trait |
| **Bathroom** | **Pet** | `Mood +1` | Sidebar button or click directly on the cat; pushes `+1 default` trait |

Use the isometric arrow in the top corner of the room to switch between the hearth-centered **Living Room** and the pixel-tiled **Bathroom**.

### Inventory (`Decorate`), Title-Bar HUD & HCI Polish
- **Title Bar HUD & Native Window Controls**: Displays a color-coded **Variation Badge** paired with a beveled **`?`** button that opens the visual **Cat Variations Guide** (with discovered sprites, `?` silhouettes for undiscovered forms, icon triggers, and return-to-default guidance), a clearly labeled **Shop + Paw Points (`pp`)** button with an amber notification dot when you can first afford an item, plus unified pixel-SVG **Minimize (`_`)**, **Maximize/Restore (`□`/`❐`)**, and **Close (`×`)** buttons.
- **Native Windows Snap & Scaling**: Dragging the title bar to the top of the screen or double-clicking it triggers native Windows Aero Snap / windowed fullscreen, scaling the `960×640` pixel stage cleanly with scale-aware pointer tracking and work-area bounds clamping so the window can never get stuck off-screen.
- **Left Rail & Stat Previews**: Care actions and system buttons (`Inventory`, `Settings`) are visually separated; hovering a care action (including `Play` and toys in the Play hover bar) highlights affected bars and displays colored `+n` / `-n` preview numbers right beside **HUNGER**, **ENERGY**, and **MOOD**, low stats (`≤ 2`) gently pulse, and unavailable/refused actions soft-dim with short block reasons.
- **Non-Obstructive Feedback & Onboarding**: Status messages appear as a sleek top-center toast (never covering the cat), `Esc` closes any open modal or puts away a cursor toy, and first launch offers a skippable 3-tip onboarding card.
- **Inventory**: Live scaled room preview across **Toys**, **Furniture** (Couches, Fireplaces, Bookshelves), **Walls**, and **Floors** (matching the Shop tab order). Locked items show their `pp` price badge and jump directly to the corresponding Cozy Shop tab.

### Settings & Audio
- **Sound effects** & **Background music** sliders (`0–100%`) combining trimmed real cat audio (`assets/audio/cat_meow.mp3` on Pet & Fish, `assets/audio/cat_purr.mp3` on Sleep) with a built-in Web Audio synthesizer (action chimes, shop purchase SFX, and smooth ambient low-pass sine-pad BGM).
- **Show cat on desktop**: Keeps Cozy Cat on your Windows desktop when closing the room window, plus a **"Send cat to desktop now"** shortcut.
- **Automatically Open Cozy Cat when System starts**: Configures OS login startup (`app.setLoginItemSettings`).
- **Error-Preventing Dialog Footer**: **`Cancel`** (far left), **`↩ Undo`** (enabled only when unsaved edits exist) + **`Set to Default`** (center; resets settings only while preserving pet stats, room decor, `pp`, unlocks, and personality), and **`Save Settings`** (far right). Clicking `Cancel`, clicking the backdrop, or pressing `Esc` exits without saving and restores previewed audio volumes.

### Windows Desktop Overlay & System Tray
- **Click-Through Transparent Window**: Spans the primary display work area so clicks anywhere outside the cat, hint bubble, or menu pass straight through to your desktop apps (with Windows DWM focus/compositor refresh handling).
- **Archetype Sync**: Desktop overlay mirrors your cat's current variation (`Default`, `Fat`, `Energetic`, `Pampered` with a soft golden glow), roaming speeds, Energetic pounce-jumps, and archetype-aware heart petting.
- **Desktop Arrival Toast & Shortcuts Card**: Switching from the room into desktop mode displays a brief top-center prompt reminding you to **right-click the cat (or `Alt+Shift+C`) for menu & shortcuts**, paired on first reveal with the compact **Desktop Shortcuts** bubble (reopenable anytime via **Shortcuts (?)** in the right-click menu).
- **Desktop Cat Controls**:
  - **Left-click & drag cat**: Pick up and reposition the cat anywhere on your desktop (`cat_drag` sprite).
  - **Left-click cat**: Moves/scoots the cat away from your cursor so it never blocks desktop clicks.
  - **`Alt+Shift+T`** *(or **Toy & Pet Mode** in the right-click menu)*: Toggles **Desktop Toy & Pet Mode**—puts your equipped toy on your cursor so the desktop cat runs over to chase it, and **left-clicking the cat directly pets it** (`Right-Click`, `Esc`, or `Alt+Shift+T` exits back to click-through).
  - **Right-click cat** (or press `Tab` when focused / `Alt+Shift+C` globally): Opens the **Cozy Cat** context menu.
  - **Keyboard Menu Navigation**: `ArrowUp` / `ArrowDown` to highlight, `Enter` to select, `Esc` to close.
  - **Menu Actions**: `Open room`, `Pet cat`, `Toy & Pet Mode`, `Roaming` (`ON`/`OFF`), `Shortcuts (?)`, and `Quit Cozy Cat` (with confirmation dialog).
- **Windows System Tray**: Mirrors the desktop menu plus `Send cat to desktop`; left-clicking the tray icon opens the room.

---

## Economy, Shop & Toy System

### Earning Paw Points (`pp`)
- **Natural-Decay Anti-Gaming Rule**: You only earn buffer points toward **`pp`** when restoring stats that decayed **naturally over time**. Stat losses caused by care actions (`Play`, `Sleep`, `Toilet`, `Bath`) never replenish `naturalDecay`, preventing loop-farming.
- **4-Point Invisible Buffer**: Each qualifying care action adds **`max(0, gain_a, gain_b)`** from naturally decayed bars (`1` bar = `1` point; e.g., `Fish +1/+1` = `1`, `Feed +2` = `2`, `Sleep +3/-1` = `3`). When the hidden buffer reaches **`≥ 4`**, you gain **`+1 pp`** and the buffer **resets to `0`** (excess overflow is discarded).

### Cozy Shop Catalog (`All` / `Toys` / `Furniture` / `Walls` / `Floors`)

#### Toys
| Toy | Default Price | Play Effect | Transformation Tags | Play / Cursor Behavior |
| --- | --- | --- | --- | --- |
| **Yarn ball** *(Starter)* | `0 pp` | `Mood +2`, `Energy -1` | `+1 energetic` | Plays classic `catwithyarn` animation on **Play** |
| **Fish doll** | `10 pp` | `Mood +2`, `Hunger +1` | `+2 fat` | Cursor-chase on **Play**; lures **Chonky Cat** faster |
| **Mouse toy** | `10 pp` | `Mood +2`, `Energy -1` | `+1 energetic` | Nimble cursor-chase on **Play** |
| **Mouse rod** | `14 pp` | `Mood +3`, `Energy -2` | `+2 energetic` | High-energy teaser cursor-chase on **Play** |
| **Teddy bear** | `12 pp` | `Mood +2`, `Energy +1` | `+2 pampered` | Royal teddy cursor-chase on **Play** (**Fancy Cat** only plays with this!) |

#### Room Decor (`Walls`, `Floors`, `Furniture`)
- **Free Starter & Minimal Options (`0 pp`)**: `Warm brown` & `Plain warm` walls, `Tan oak` & `Plain oak` floors, `Cream sofa` / `Original fireplace` / `Original bookshelf`, plus `None (Minimal)` toggles.
- **Shop Unlockables**:
  - **Walls**: `Honey gold` (`8 pp`), `Soft sage` (`10 pp`)
  - **Floors**: `Dark oak` (`8 pp`)
  - **Couches**: `Gray sofa` (`12 pp`)
  - **Bookshelves**: `Oak cabinet` (`12 pp`), `Pastel bookshelf` (`14 pp`), `White bookshelf` (`16 pp`), `White cabinet` (`16 pp`), `Walnut cabinet` (`18 pp`)
  - **Fireplaces**: `Stone hearth` (`15 pp`), `Warm clay hearth` (`15 pp`), `Slate hearth` (`18 pp`)

### Holding Toys on Your Cursor & Switching Toys
- Swap unlocked toys anytime via **Inventory → Toys** or by hovering the **Play** button on the left rail to open the quick toy bar.
- Selecting an unlocked toy puts it on your cursor inside the Living Room—the cat actively follows the toy cursor around at its archetype speed and spawns hearts nearby (`Put Away` in the Play hover menu, **Right-Click** in the room, or pressing **`Esc`** returns to normal cursor).

---

## Cat Transformation Rules & Variations

> Looking for exact, no-cheat step-by-step recipes to go from **any variation A to any variation B**? See **[GAME_GUIDE.md](GAME_GUIDE.md)**.

### How Transformation Works
- **Rolling Window**: Cozy Cat remembers the last **`12` trait tags** accumulated from your care choices (`default`, `fat`, `energetic`, `pampered`).
- **Tag Sources**:
  - `Fish` *(snack / treat)* → **`+2 fat`** *(regular `Feed` kibble does not cause Fat Cat)*
  - `Bath`, `Toilet`, `Wash Hands` → **`+1 pampered`**
  - `Play` → adds the equipped toy's tags (`+1`/`+2 energetic`, `+2 fat` for **Fish doll**, or `+2 pampered` for **Teddy bear**)
  - `Feed`, `Sleep`, and `Pet` → **`+1 default`** *(balanced care)*
- **Activation, Switching & Returning to Default**:
  - **Default → Specialized**: Transforms when any specialized trait (`fat`, `energetic`, `pampered`) reaches **`≥ 4` tags** in the last 12 tags (e.g., 2 `Fish` snacks, 2 `Mouse rod` plays, 2 `Teddy bear` plays, or 4 bathroom / `Yarn ball` actions).
  - **Specialized → Another Specialized**: The new trait must have **`≥ 4` tags** **and** lead the active trait by at least **`+2` tags**.
  - **Specialized → Default (`Cozy Cat`)**: Balanced care (`Feed`, `Sleep`, `Pet`) pushes `default` tags into the 12-tag window; Cozy Cat returns to **Default** once `default` has `≥ 4` tags and leads the active trait by `+2` (or once the active trait drops below `4` tags).

### Characteristics of Every Variation

| Variation | Visuals & Animations | Stat Decay & Action Trade-offs | Quirks, Refusals & Movement |
| --- | --- | --- | --- |
| **Default (`Cozy Cat`)** | Classic sitting idle (`9` frames) & `3`-frame walk | Baseline `1.0×` decay; standard action deltas | Normal roam speed (`1.0×`; `2.8 px/frame` cursor follow); follows any toy held on cursor |
| **Fat (`Chonky Cat`)** | Wide chonky sitting idle (`8` frames, `cat_fat_idle`), chubby waddle walk (`cat_foodie_walk`), persistent `bubble_hangry` when `Hunger ≤ 2` | `Hunger` decays **`1.25×`** faster; **`+1` bonus Mood** on `Feed` & `Fish`; when `Hunger ≤ 2`, `Mood` decays **`1.8×`** faster (*hangry!*) | Slower waddle (`0.78×` roam; `1.55 px/frame` cursor follow, speeding up to **`2.3 px/frame`** for **Fish doll**); longer idle pauses (`3.2–5.2s`) |
| **Energetic (`Zoomie Cat`)** | Perky half-standing alert idle (`10` frames, `cat_energetic_idle`), gallop sprint (`cat_zoomie_run`), `cat_pounce` jumps, paw dust-puff particles | `Energy` decays **`1.2×`** faster; `Play` costs **`1` less Energy** (min `0`) and grants **`+1` bonus Mood** | **Refuses `Sleep`** when `Energy > 7`; fastest speed (`1.45×` roam; **`4.6 px/frame`** cursor follow); short pauses (`0.55–1.1s`) + frequent parabolic pounce jumps in Room & Overlay |
| **Pampered (`Fancy Cat`)** | Proud sitting & paw-lick idle (`4` frames, `cat_pampered_idle`), animated `fx_sparkle` shimmer, golden-aura walk placeholder, `bubble_refuse` on refusals | `Energy` decays `0.95×`; **`+1` bonus Mood** on `Bath` (`-2` → `-1` Mood), `Toilet` (`+2`), & `Wash Hands` (`+1`); **Teddy bear** Play grants **`+3` Mood** | **Toy snob**: refuses `Play` with any toy other than **Teddy bear** and ignores non-Teddy cursor toys; **Picky eater**: refuses `Feed` (kibble) when `Hunger ≥ 5`; dignified speed (`0.85×` roam; `2.0 px/frame` cursor follow for Teddy Bear) |

---

## Game Balance Configuration (CSV)

- All shop prices, toy prices, action stat deltas (`+n`/`-n`), animation durations, decay rates, `pp` recovery threshold, personality window/thresholds, and archetype speeds/quirks live in [config/game_balance.csv](config/game_balance.csv).
- Edit values directly in Excel, Google Sheets, VS Code, or Notepad and restart the app (Quit from Tray → `npm start`) to apply changes.
- See [config/GAME_BALANCE_GUIDE.txt](config/GAME_BALANCE_GUIDE.txt) for a complete column-by-column explanation and tuning examples.

---

## Developer / Testing Admin Tools

- An isolated testing module lives in `src/admin/` (`adminRoutes.js` + `panel.js`).
- **Shortcut**: Hold **`1 + 2 + 9 + 0` simultaneously** inside the Room window to toggle the hidden **Admin Tools (Testing)** modal (no visible admin button is shown in the UI).
- Allows directly setting **Stat Bars** (`0–10` with optional natural-decay sync), **Gold (`pp`)**, **Cat Archetype** (`default` / `fat` / `energetic` / `pampered`, artificially filling the full 12-tag buffer), or performing a **Reset State**.
- **Clean Release Removal**: Simply delete the `src/admin/` folder before shipping—the backend and room frontend automatically skip loading it with zero errors or broken imports.

---

## Prerequisites

- **OS**: Windows 10 / 11 (recommended for desktop overlay, Windows DWM refresh hooks, taskbar alignment, login startup, and system tray support)
- **Node.js**: v20+ recommended (verified on Node.js v25.9.0)
- **npm**: v10+ (verified on npm 11.19.1)

---

## How to Run

### 1. Clone the repository & install dependencies

```powershell
git clone https://github.com/strvz7/Cozy-Cat-CSC4130.git
cd "Cozy Cat App"
npm install
```

### 2. Optional Environment Variables

No `.env` file or API keys are required to run the app locally. Optional overrides:

- `COZY_CAT_DATA_DIR`: Custom directory for persisting `state.json` (defaults to `%APPDATA%\CozyCatApp\state.json` on Windows).
- `COZY_CAT_BALANCE_CSV`: Custom CSV path overriding `config/game_balance.csv`.
- `COZY_CAT_PORT`: Port for the standalone backend (`npm run backend`, defaults to `38472`; Electron binds an ephemeral localhost port automatically).

### 3. Start the Desktop Application

```powershell
npm start
```

Runs `electron .`, launches the embedded Express/WebSocket backend, opens the `960×640` Cozy Cat Room window, initializes the Windows system tray icon, and prepares the transparent Desktop Overlay window. On Windows, you can also double-click `Start Cozy Cat.vbs` to launch silently without a terminal window.

*(Tip: Because Cozy Cat enforces a single-instance tray lock, click **Quit Cozy Cat** in the system tray before running `npm start` again after pulling updates or editing `config/game_balance.csv`.)*

### 4. Run the Standalone Backend Only (Optional)

```powershell
npm run backend
```

Listens on `http://127.0.0.1:38472` (`ws://127.0.0.1:38472/ws`). Custom port:

```powershell
$env:COZY_CAT_PORT = "4000"
npm run backend
```

### 5. Run Automated Tests

```powershell
npm test
```

Runs `node --test tests/*.test.js` (`12` tests across `4` suites covering `StateStore`, `PetEngine`, `pp` buffer anti-gaming, shop/decor locking, archetype rules & quirks, CSV balance overrides, HTTP/WebSocket endpoints, optional `src/admin` routes, and asset integrity).

---

## Project Structure

```text
Cozy Cat App/
├── assets/                    # Pixel-art cat spritesheets, toys, props, UI icons & action frames
├── config/
│   ├── game_balance.csv       # Human-editable prices, stat deltas, decay, thresholds & speeds
│   └── GAME_BALANCE_GUIDE.txt # Plain-text guide explaining every CSV option and tuning recipe
├── src/
│   ├── admin/                 # Removable dev/testing tools (1+2+9+0); delete folder for release
│   │   ├── adminRoutes.js     # Express endpoints for setting stats, gold, archetype & resetting
│   │   └── panel.js           # Shortcut-only in-game Admin modal UI
│   ├── backend/
│   │   ├── balanceConfig.js   # Zero-dependency CSV balance loader with safe fallback defaults
│   │   ├── constants.js       # Stat bounds, action/toy/archetype configs, decay & decor catalog
│   │   ├── petEngine.js       # Core simulation engine, pp buffer, personality & event emitter
│   │   ├── server.js          # Express REST API + WebSocket (/ws) broadcaster
│   │   ├── standalone.js      # Standalone backend CLI entry point
│   │   └── store.js           # Atomic JSON state persistence
│   ├── main/
│   │   ├── main.js            # Electron main process, Room/Overlay windows, Tray, DWM & IPC
│   │   └── preload.js         # Secure contextBridge API for renderer windows
│   └── renderer/
│       ├── room/              # Room, Bathroom, Inventory, Shop, Settings, Cursor Toys & Web Audio
│       └── overlay/           # Transparent desktop pet overlay, drag, archetype roam & menu
├── tests/
│   └── backend.test.js        # Automated backend, progression, archetype, CSV, API & asset tests
├── GAME_GUIDE.md              # Discrete step-by-step A → B transformation guide (no cheats)
├── package.json
└── README.md
```

---

## Backend API Overview

When running, the backend exposes REST endpoints and a WebSocket stream (`/ws`, broadcasting `state:update`, `action:started`, `action:blocked`, and `shop:purchased`):

- `GET /api/health` — Service health check & `adminEnabled` flag
- `GET /api/state` — Full pet, progression, personality, room, settings, overlay, catalog, and activity snapshot
- `POST /api/actions/:actionId` — Trigger an action (`feed`, `fish`, `play`, `pet`, `sleep`, `bath`, `toilet`, `wash_hands`)
- `POST /api/room` — Switch `currentRoom` (`living` | `bathroom`) or equip unlocked decor/toys (`wall`, `floor`, `couch`, `fireplace`, `bookshelf`, `equippedToy`; returns HTTP `403` if locked)
- `POST /api/shop/buy` — Purchase a locked shop item or toy (`{ category, itemId }`) with `pp`
- `GET /api/settings` / `PUT /api/settings` — Read or update settings
- `POST /api/settings/reset` — Reset settings to defaults
- `POST /api/overlay/roaming` — Toggle or set overlay roaming state
- `POST /api/overlay/position` — Save overlay cat coordinates
- `POST /api/overlay/hint-dismiss` — Mark first-time hint bubble as seen
- `POST /api/overlay/open-room` / `POST /api/overlay/send-to-desktop` / `POST /api/overlay/quit` — Window & app lifecycle actions
- *(Dev-only when `src/admin/` exists)* `POST /api/admin/stats`, `POST /api/admin/gold`, `POST /api/admin/personality`, `POST /api/admin/reset`, `GET /api/admin/panel.js`

---

## Data Persistence

Application state is saved automatically to:

- **Windows default**: `%APPDATA%\CozyCatApp\state.json`
- **Custom override**: Set `COZY_CAT_DATA_DIR` to store `state.json` in a custom directory.

---

## License & Credits

- Application code is licensed under the **MIT License** (see `package.json`).
- Cat spritesheets and props from the **Cozy Cat Pixel Art Pack** (`Copyright © 2026 FOTOPIXY`), plus custom archetype, toy, and UI sprites supplied by the team.
