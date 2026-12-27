// PPR Live for Windows
// Wraps the Primetime Power Radio live player in a desktop window, with a tray icon
// for quick controls. Closing the window quits the app. The player itself handles
// real-time playback: Stop drops the connection, Play always rejoins live.

const { app, BrowserWindow, Tray, Menu, shell, nativeImage, session } = require('electron');
const path = require('path');
const fs = require('fs');

// PPR_PLAYER_URL lets a developer test against a local copy; normal installs use the live site.
const PLAYER_URL = process.env.PPR_PLAYER_URL || 'https://primetimepowershow.com/mediaplayer/pprmediaplayerfull.html';
const PLAYER_ORIGIN = new URL(PLAYER_URL).origin; // 'null' for a local file
const ASSETS = path.join(__dirname, '..', 'assets');
const ICON = path.join(ASSETS, 'icon.ico');

// Audio should start without a click, and timers must keep running in the tray
// (the player's live-edge watchdog depends on them).
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.setAppUserModelId('com.primetimepowershow.pprlive');

/* ---------- settings ---------- */
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
const defaults = { playOnOpen: true, startWithWindows: false };
let settings = { ...defaults };
function loadSettings() {
  try { settings = { ...defaults, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) }; }
  catch { settings = { ...defaults }; }
}
function saveSettings() {
  try { fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2)); } catch { /* not fatal */ }
}

/* ---------- single instance ---------- */
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => showWindow());
}

let win = null;
let tray = null;
let quitting = false;

function quitApp() {
  if (quitting) return;
  quitting = true;
  if (tray) { tray.destroy(); tray = null; }
  app.quit();
}
const launchedAtLogin = process.argv.includes('--startup');

function playerUrl() {
  const u = new URL(PLAYER_URL);
  u.searchParams.set('source', 'windows');
  // Don't start blasting audio when Windows itself launched us at sign-in.
  if (settings.playOnOpen && !launchedAtLogin) u.searchParams.set('autoplay', '1');
  return u.toString();
}

function createWindow() {
  win = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 360,
    minHeight: 560,
    show: false,
    title: 'PPR Live',
    icon: ICON,
    backgroundColor: '#000000',
    autoHideMenuBar: false,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  });

  win.once('ready-to-show', () => {
    if (launchedAtLogin) return;      // stay in the tray at sign-in
    win.maximize();
    win.show();
  });

  // Keep the window title fixed (the page sets its own).
  win.on('page-title-updated', e => e.preventDefault());

  // Links to Facebook, X, the website, etc. open in the user's browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (new URL(url).origin !== PLAYER_ORIGIN && !url.startsWith('file:')) {
      e.preventDefault();
      if (/^https?:/i.test(url)) shell.openExternal(url);
    }
  });

  // No internet (or the site is down): show the offline screen, which retries.
  win.webContents.on('did-fail-load', (_e, code, _desc, url, isMainFrame) => {
    if (!isMainFrame || code === -3) return; // -3 = aborted by a newer navigation
    win.loadFile(path.join(ASSETS, 'offline.html'), { query: { retry: playerUrl() } });
  });

  // Keyboard: F11 full screen, Ctrl+R reload, Esc leaves full screen.
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    else if (input.key === 'Escape' && win.isFullScreen()) { win.setFullScreen(false); }
    else if (input.control && input.key.toLowerCase() === 'r') { win.loadURL(playerUrl()); e.preventDefault(); }
  });

  // The X button quits PPR Live completely: audio stops and the tray icon goes away.
  win.on('closed', () => { win = null; quitApp(); });

  win.loadURL(playerUrl());
}

function showWindow() {
  if (!win) return createWindow();
  if (win.isMinimized()) win.restore();
  if (!win.isVisible()) { win.maximize(); win.show(); }
  win.focus();
}

// Play/Stop from the tray: press the player's own button.
function togglePlay() {
  if (!win) return;
  win.webContents.executeJavaScript(`(() => {
    const gate = document.getElementById('gate');
    if (gate && !gate.classList.contains('hide')) {
      gate.classList.add('hide');
      document.getElementById('playBtn')?.click();
      return;
    }
    document.getElementById('playBtn')?.click();
  })()`).catch(() => {});
}

function applyLoginItem() {
  app.setLoginItemSettings({
    openAtLogin: settings.startWithWindows,
    args: ['--startup']
  });
}

// Links menu: each opens in the user's default web browser.
const LINKS = [
  { label: 'Primetime Power Radio', url: 'https://primetimepowerradio.com' },
  { label: 'Primetime Power Show', url: 'https://primetimepowerradio.com' },
  { label: 'Be A Show Guest - Primetime Power Show', url: 'https://primetimepowershow.com/guestinterview' },
  { label: 'Media', url: 'https://primetimepowerradio.com/media' }
];
const linkItems = () => LINKS.map(l => ({ label: l.label, click: () => shell.openExternal(l.url) }));

const settingItems = () => [
  {
    label: 'Play when PPR Live opens', type: 'checkbox', checked: settings.playOnOpen,
    click: item => { settings.playOnOpen = item.checked; saveSettings(); refreshMenus(); }
  },
  {
    label: 'Start with Windows', type: 'checkbox', checked: settings.startWithWindows,
    click: item => { settings.startWithWindows = item.checked; saveSettings(); applyLoginItem(); refreshMenus(); }
  }
];

const toggleFullScreen = () => { showWindow(); if (win) win.setFullScreen(!win.isFullScreen()); };

// Menu bar in the app window. Shortcuts are shown here but handled by
// before-input-event, so they keep working in full screen (menu bar hidden).
function buildAppMenu() {
  return Menu.buildFromTemplate([
    {
      label: '&PPR Live',
      submenu: [
        { label: 'Play / Stop', accelerator: 'Space', registerAccelerator: false, click: togglePlay },
        { label: 'Full screen', accelerator: 'F11', registerAccelerator: false, click: toggleFullScreen },
        { label: 'Reload player', accelerator: 'Ctrl+R', registerAccelerator: false, click: () => win && win.loadURL(playerUrl()) },
        { type: 'separator' },
        ...settingItems(),
        { type: 'separator' },
        { label: 'Quit PPR Live', click: quitApp }
      ]
    },
    { label: '&Links', submenu: linkItems() }
  ]);
}

function buildTrayMenu() {
  return Menu.buildFromTemplate([
    { label: 'Open PPR Live', click: showWindow },
    { label: 'Play / Stop', click: togglePlay },
    { label: 'Full screen', click: toggleFullScreen },
    { type: 'separator' },
    ...settingItems(),
    { type: 'separator' },
    { label: 'Links', submenu: linkItems() },
    { type: 'separator' },
    { label: 'Quit PPR Live', click: quitApp }
  ]);
}

// Keep the checkboxes in the window menu and the tray menu in step.
function refreshMenus() {
  Menu.setApplicationMenu(buildAppMenu());
  if (tray) tray.setContextMenu(buildTrayMenu());
}

function createTray() {
  tray = new Tray(nativeImage.createFromPath(ICON));
  tray.setToolTip('PPR Live — Primetime Power Radio');
  tray.setContextMenu(buildTrayMenu());
  tray.on('click', showWindow);
  tray.on('double-click', showWindow);
}

app.whenReady().then(() => {
  loadSettings();
  applyLoginItem();

  // The player needs no camera, microphone, location, etc.
  session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => {
    cb(permission === 'fullscreen' || permission === 'mediaKeySystem');
  });

  Menu.setApplicationMenu(buildAppMenu());
  createTray();
  createWindow();
});

app.on('window-all-closed', quitApp);
