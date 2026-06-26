const { app, BrowserWindow, Tray, Menu, globalShortcut, clipboard, nativeImage, ipcMain } = require('electron');
const path = require('node:path');
const { createClipDatabase } = require('./db');
const { normalizeClipText, shouldCaptureText } = require('./clipboard');

let mainWindow;
let tray;
let db;
let capturePaused = false;
let lastClipboardText = '';
let suppressNextCapture = false;
let pollTimer;

async function bootstrap() {
  db = await createClipDatabase({
    filePath: path.join(app.getPath('userData'), 'clipnest.sqlite')
  });

  createWindow();
  createTray();
  registerShortcut();
  startClipboardPolling();
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 720,
    height: 520,
    show: false,
    frame: false,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    backgroundColor: '#111111',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.on('blur', () => {
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    }
  });
}

function createTray() {
  tray = new Tray(createTrayIcon());
  tray.setToolTip('ClipNest 剪贴板历史');
  tray.setContextMenu(buildTrayMenu());
  tray.on('click', toggleWindow);
}

function createTrayIcon() {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32">
      <rect width="32" height="32" rx="8" fill="#171717"/>
      <path d="M10 8h9l3 3v13H10z" fill="#f5f5f5"/>
      <path d="M19 8v4h4" fill="#cfcfcf"/>
      <path d="M13 16h8M13 20h6" stroke="#171717" stroke-width="2" stroke-linecap="round"/>
    </svg>`;
  return nativeImage.createFromDataURL(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
}

function buildTrayMenu() {
  return Menu.buildFromTemplate([
    { label: '打开 ClipNest', click: showWindow },
    {
      label: capturePaused ? '继续记录剪贴板' : '暂停记录剪贴板',
      click: () => {
        capturePaused = !capturePaused;
        tray.setContextMenu(buildTrayMenu());
      }
    },
    { label: '清空非收藏记录', click: () => db.clearNonFavorites() },
    { type: 'separator' },
    { label: '退出', click: () => app.quit() }
  ]);
}

function registerShortcut() {
  globalShortcut.register('Control+Shift+V', toggleWindow);
}

function showWindow() {
  if (!mainWindow) {
    return;
  }

  mainWindow.center();
  mainWindow.show();
  mainWindow.focus();
  mainWindow.webContents.send('clips-updated');
}

function toggleWindow() {
  if (mainWindow.isVisible()) {
    mainWindow.hide();
  } else {
    showWindow();
  }
}

function startClipboardPolling() {
  lastClipboardText = clipboard.readText();
  pollTimer = setInterval(() => {
    if (capturePaused) {
      return;
    }

    const text = clipboard.readText();
    if (text === lastClipboardText) {
      return;
    }

    lastClipboardText = text;
    if (suppressNextCapture) {
      suppressNextCapture = false;
      return;
    }

    if (shouldCaptureText(text)) {
      db.insertClip(text);
      mainWindow?.webContents.send('clips-updated');
    }
  }, 500);
}

function copyClip(id) {
  const clip = db.getById(id);
  if (!clip) {
    return null;
  }

  suppressNextCapture = true;
  clipboard.writeText(clip.content);
  lastClipboardText = clip.content;
  db.markUsed(id);
  mainWindow.hide();
  return clip;
}

app.whenReady().then(bootstrap);

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (pollTimer) {
    clearInterval(pollTimer);
  }
});

ipcMain.handle('clips:search', (_event, query) => db.searchClips(query));
ipcMain.handle('clips:copy', (_event, id) => copyClip(id));
ipcMain.handle('clips:favorite', (_event, id, favorite) => db.setFavorite(id, favorite));
ipcMain.handle('clips:clear-non-favorites', () => {
  db.clearNonFavorites();
  return true;
});
ipcMain.handle('app:hide', () => {
  mainWindow.hide();
  return true;
});
ipcMain.handle('app:paused', () => capturePaused);
