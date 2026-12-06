const path = require('path');
const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  ipcMain,
  screen,
  nativeImage,
  globalShortcut,
} = require('electron');

const { StateStore } = require('../backend/store');
const { PetEngine } = require('../backend/petEngine');
const { createBackendServer } = require('../backend/server');

let mainWindow = null;
let overlayWindow = null;
let tray = null;
let engine = null;
let backendServer = null;
let backendInfo = null;
let isQuitting = false;
let overlayInteractive = false;
let overlayRefreshTimer = null;
let overlayRefreshing = false;
let lastOverlayRefreshAt = 0;

const ICON_PATH = path.join(__dirname, '..', '..', 'assets', 'figma', 'cat6_sit_0.png');

function applyLoginItemSetting(enabled) {
  try {
    if (process.platform === 'win32' || process.platform === 'darwin') {
      app.setLoginItemSettings({
        openAtLogin: Boolean(enabled),
      });
    }
  } catch {
    // Non-fatal in unpackaged dev mode
  }
}

function getOverlayWorkArea() {
  const display = screen.getPrimaryDisplay();
  return display.workArea;
}

function showRoomWindow() {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.hide();
  }
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow();
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
  updateTrayMenu();
}

function showDesktopOverlay() {
  const snapshot = engine.getSnapshot();
  if (!snapshot.settings.showCatOnDesktop) {
    return;
  }
  if (!overlayWindow || overlayWindow.isDestroyed()) {
    createOverlayWindow();
  }
  const workArea = getOverlayWorkArea();
  const cur = overlayWindow.getBounds();
  if (
    cur.x !== workArea.x ||
    cur.y !== workArea.y ||
    cur.width !== workArea.width ||
    cur.height !== workArea.height
  ) {
    overlayWindow.setBounds(workArea);
  }
  overlayWindow.setIgnoreMouseEvents(true, { forward: true });
  overlayWindow.showInactive();
  const notifyOverlayShown = () => {
    if (overlayWindow && !overlayWindow.isDestroyed() && overlayWindow.isVisible()) {
      overlayWindow.webContents.send('cozy:overlay-command', { command: 'overlay-shown' });
    }
  };
  if (overlayWindow.webContents.isLoading()) {
    overlayWindow.webContents.once('did-finish-load', notifyOverlayShown);
  } else {
    notifyOverlayShown();
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.hide();
  }
  updateTrayMenu();
}

function handleRoomCloseRequest() {
  const snapshot = engine.getSnapshot();
  if (snapshot.settings.showCatOnDesktop) {
    showDesktopOverlay();
  } else {
    isQuitting = true;
    app.quit();
  }
}

function sendMainWindowState() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('cozy:window-state', {
    maximized: mainWindow.isMaximized(),
  });
}

function clampMainWindowToWorkArea() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMaximized() || mainWindow.isFullScreen()) return;
  const bounds = mainWindow.getBounds();
  const display = screen.getDisplayMatching(bounds);
  const wa = display.workArea;
  const clampedY = Math.max(wa.y, Math.min(wa.y + wa.height - 40, bounds.y));
  const clampedX = Math.max(wa.x - bounds.width + 120, Math.min(wa.x + wa.width - 120, bounds.x));
  if (clampedX !== bounds.x || clampedY !== bounds.y) {
    mainWindow.setPosition(Math.round(clampedX), Math.round(clampedY));
  }
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 960,
    height: 640,
    minWidth: 960,
    minHeight: 640,
    useContentSize: true,
    frame: false,
    resizable: true,
    maximizable: true,
    transparent: false,
    backgroundColor: '#2c2118',
    icon: ICON_PATH,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'room', 'index.html'));

  mainWindow.on('maximize', sendMainWindowState);
  mainWindow.on('unmaximize', () => {
    sendMainWindowState();
    clampMainWindowToWorkArea();
  });
  mainWindow.on('moved', clampMainWindowToWorkArea);

  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      handleRoomCloseRequest();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createOverlayWindow() {
  const workArea = getOverlayWorkArea();
  overlayWindow = new BrowserWindow({
    x: workArea.x,
    y: workArea.y,
    width: workArea.width,
    height: workArea.height,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    hasShadow: false,
    show: false,
    icon: ICON_PATH,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  overlayWindow.setAlwaysOnTop(true, 'screen-saver');
  overlayWindow.setIgnoreMouseEvents(true, { forward: true });
  overlayWindow.loadFile(path.join(__dirname, '..', 'renderer', 'overlay', 'overlay.html'));

  if (process.platform === 'win32') {
    const scheduleSurfaceRefresh = () => {
      if (
        overlayRefreshing ||
        overlayInteractive ||
        !overlayWindow ||
        overlayWindow.isDestroyed() ||
        !overlayWindow.isVisible()
      ) {
        return;
      }
      if (Date.now() - lastOverlayRefreshAt < 800) {
        return;
      }
      clearTimeout(overlayRefreshTimer);
      overlayRefreshTimer = setTimeout(() => {
        if (
          overlayInteractive ||
          !overlayWindow ||
          overlayWindow.isDestroyed() ||
          !overlayWindow.isVisible()
        ) {
          return;
        }
        overlayRefreshing = true;
        lastOverlayRefreshAt = Date.now();
        overlayWindow.hide();
        overlayWindow.setIgnoreMouseEvents(true, { forward: true });
        overlayWindow.showInactive();
        overlayWindow.setAlwaysOnTop(true, 'screen-saver');
        setTimeout(() => {
          overlayRefreshing = false;
        }, 300);
      }, 120);
    };

    overlayWindow.on('blur', scheduleSurfaceRefresh);
    // WM_NCACTIVATE (0x0086): fires when Windows DWM/Snipping Tool recomposites non-client chrome
    overlayWindow.hookWindowMessage(0x0086, () => {
      scheduleSurfaceRefresh();
    });
  }

  overlayWindow.on('closed', () => {
    clearTimeout(overlayRefreshTimer);
    overlayWindow = null;
  });
}

function updateTrayMenu() {
  if (!tray || tray.isDestroyed() || !engine) return;
  const snapshot = engine.getSnapshot();
  const roamingLabel = snapshot.overlay.roaming ? 'Pause Roaming' : 'Continue Roaming';

  const template = [
    {
      label: 'Open room',
      click: () => showRoomWindow(),
    },
    {
      label: 'Pet cat',
      click: () => {
        engine.performAction('pet', { source: 'overlay' });
      },
    },
    {
      label: roamingLabel,
      click: () => {
        engine.toggleOverlayRoaming();
        updateTrayMenu();
      },
    },
  ];

  if (snapshot.settings.showCatOnDesktop) {
    template.push({
      label: 'Send cat to desktop',
      click: () => showDesktopOverlay(),
    });
  }

  template.push(
    { type: 'separator' },
    {
      label: 'Quit Cozy Cat',
      click: () => {
        if (overlayWindow && !overlayWindow.isDestroyed() && overlayWindow.isVisible()) {
          overlayWindow.setIgnoreMouseEvents(false);
          overlayWindow.focus();
          overlayWindow.webContents.send('cozy:overlay-command', { command: 'open-quit-confirm' });
        } else {
          isQuitting = true;
          app.quit();
        }
      },
    }
  );

  tray.setContextMenu(Menu.buildFromTemplate(template));
}

function createTray() {
  const icon = nativeImage.createFromPath(ICON_PATH).resize({ width: 16, height: 16 });
  tray = new Tray(icon);
  tray.setToolTip('Cozy Cat');
  tray.on('click', () => showRoomWindow());
  updateTrayMenu();
}

function registerIpc() {
  ipcMain.handle('cozy:get-config', () => ({
    baseUrl: backendInfo.baseUrl,
    wsUrl: backendInfo.wsUrl,
    workArea: getOverlayWorkArea(),
  }));

  ipcMain.on('cozy:drag-window', (event, { dx, dy }) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || win.isDestroyed()) return;
    const [x, y] = win.getPosition();
    win.setPosition(Math.round(x + dx), Math.round(y + dy));
  });

  ipcMain.on('cozy:close-room', () => {
    handleRoomCloseRequest();
  });

  ipcMain.on('cozy:minimize-room', () => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.minimize();
  });

  ipcMain.on('cozy:toggle-maximize-room', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  });

  ipcMain.on('cozy:open-room', () => {
    showRoomWindow();
  });

  ipcMain.on('cozy:send-to-desktop', () => {
    engine.updateSettings({ showCatOnDesktop: true });
    showDesktopOverlay();
  });

  ipcMain.on('cozy:quit-app', () => {
    isQuitting = true;
    app.quit();
  });

  ipcMain.on('cozy:overlay-interactive', (_event, interactive) => {
    overlayInteractive = Boolean(interactive);
    if (!overlayWindow || overlayWindow.isDestroyed()) return;
    if (overlayInteractive) {
      overlayWindow.setIgnoreMouseEvents(false);
    } else {
      overlayWindow.setIgnoreMouseEvents(true, { forward: true });
    }
  });

  ipcMain.on('cozy:focus-overlay', () => {
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      overlayWindow.focus();
    }
  });
}

async function bootstrap() {
  const store = new StateStore();
  engine = new PetEngine({
    store,
    startupHandler: applyLoginItemSetting,
  });
  engine.start();

  engine.on('state:update', () => updateTrayMenu());

  backendServer = createBackendServer({
    engine,
    port: 0,
    onOpenRoom: () => showRoomWindow(),
    onSendToDesktop: () => {
      engine.updateSettings({ showCatOnDesktop: true });
      showDesktopOverlay();
    },
    onQuitApp: () => {
      isQuitting = true;
      app.quit();
    },
  });

  backendInfo = await backendServer.start();

  registerIpc();
  createMainWindow();
  createOverlayWindow();
  createTray();

  screen.on('display-metrics-changed', () => {
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      overlayWindow.setBounds(getOverlayWorkArea());
    }
  });

  // Global accessibility shortcuts for desktop overlay menu & interactive Toy/Pet mode
  try {
    globalShortcut.register('Alt+Shift+C', () => {
      if (overlayWindow && !overlayWindow.isDestroyed() && overlayWindow.isVisible()) {
        overlayWindow.setIgnoreMouseEvents(false);
        overlayWindow.focus();
        overlayWindow.webContents.send('cozy:overlay-command', { command: 'toggle-menu' });
      } else {
        showRoomWindow();
      }
    });
    globalShortcut.register('Alt+Shift+T', () => {
      if (overlayWindow && !overlayWindow.isDestroyed() && overlayWindow.isVisible()) {
        overlayWindow.focus();
        overlayWindow.webContents.send('cozy:overlay-command', { command: 'toggle-toy-mode' });
      }
    });
  } catch {
    // Non-fatal
  }
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showRoomWindow();
  });

  app.whenReady().then(bootstrap);

  app.on('before-quit', async () => {
    isQuitting = true;
    globalShortcut.unregisterAll();
    if (engine) engine.stop();
    if (backendServer) await backendServer.stop();
  });

  app.on('window-all-closed', (e) => {
    if (!isQuitting) {
      e.preventDefault();
    }
  });
}
