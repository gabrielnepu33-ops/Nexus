/* eslint-disable @typescript-eslint/no-require-imports */
const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const APP_TITLE = 'NEXUS — Universo de Conhecimento';
const BG_COLOR = '#07090E';

let mainWindow = null;

function getDataDir() {
  const dir = path.join(app.getPath('userData'), 'nexus-data');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getWindowStatePath() {
  return path.join(getDataDir(), 'window-state.json');
}

function loadWindowState() {
  try {
    const raw = fs.readFileSync(getWindowStatePath(), 'utf-8');
    const parsed = JSON.parse(raw);
    return {
      width: Number.isFinite(parsed.width) ? Math.max(960, parsed.width) : 1360,
      height: Number.isFinite(parsed.height) ? Math.max(640, parsed.height) : 860,
      x: Number.isFinite(parsed.x) ? parsed.x : undefined,
      y: Number.isFinite(parsed.y) ? parsed.y : undefined,
      isMaximized: Boolean(parsed.isMaximized),
    };
  } catch {
    return { width: 1360, height: 860, x: undefined, y: undefined, isMaximized: false };
  }
}

function saveWindowState(win) {
  if (!win || win.isDestroyed()) return;
  try {
    const isMaximized = win.isMaximized();
    const bounds = win.getNormalBounds();
    const state = {
      width: bounds.width,
      height: bounds.height,
      x: bounds.x,
      y: bounds.y,
      isMaximized,
    };
    const filePath = getWindowStatePath();
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf-8');
    fs.renameSync(tmpPath, filePath);
  } catch {
    // ignora falha ao salvar dimensões da janela
  }
}

function isSafeExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function writeFileAtomic(filePath, content) {
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, content, 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function sanitizeFilename(name) {
  const cleaned = String(name || 'nexus-backup.json')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '-')
    .trim();
  return cleaned.endsWith('.json') ? cleaned : `${cleaned}.json`;
}

function buildAppMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac
      ? [
          {
            label: 'NEXUS',
            submenu: [
              { role: 'about', label: 'Sobre o NEXUS' },
              { type: 'separator' },
              { role: 'hide', label: 'Ocultar NEXUS' },
              { role: 'unhide', label: 'Mostrar tudo' },
              { type: 'separator' },
              { role: 'quit', label: 'Sair' },
            ],
          },
        ]
      : []),
    {
      label: 'Arquivo',
      submenu: [
        {
          label: 'Abrir pasta de dados no computador',
          accelerator: 'CmdOrCtrl+Shift+D',
          click: () => {
            void shell.openPath(getDataDir());
          },
        },
        { type: 'separator' },
        isMac ? { role: 'close', label: 'Fechar janela' } : { role: 'quit', label: 'Sair' },
      ],
    },
    {
      label: 'Editar',
      submenu: [
        { role: 'undo', label: 'Desfazer' },
        { role: 'redo', label: 'Refazer' },
        { type: 'separator' },
        { role: 'cut', label: 'Recortar' },
        { role: 'copy', label: 'Copiar' },
        { role: 'paste', label: 'Colar' },
        { role: 'selectAll', label: 'Selecionar tudo' },
      ],
    },
    {
      label: 'Visualizar',
      submenu: [
        { role: 'reload', label: 'Recarregar' },
        { type: 'separator' },
        { role: 'resetZoom', label: 'Zoom padrão' },
        { role: 'zoomIn', label: 'Aumentar zoom' },
        { role: 'zoomOut', label: 'Diminuir zoom' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Tela cheia' },
      ],
    },
    {
      label: 'Janela',
      submenu: [
        { role: 'minimize', label: 'Minimizar' },
        { role: 'close', label: 'Fechar' },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function registerIpcHandlers() {
  ipcMain.handle('nexus:get-info', () => ({
    isDesktop: true,
    platform: process.platform,
    dataPath: getDataDir(),
    appVersion: app.getVersion(),
  }));

  ipcMain.handle('nexus:reveal-data-folder', async () => {
    const err = await shell.openPath(getDataDir());
    return { ok: !err, error: err || undefined };
  });

  ipcMain.handle('nexus:save-backup', async (_event, payload) => {
    if (!payload || typeof payload.json !== 'string') {
      return { status: 'error', error: 'Conteúdo de backup inválido.' };
    }
    const suggested = sanitizeFilename(payload.suggestedName);
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Salvar backup do NEXUS no computador',
      defaultPath: path.join(app.getPath('documents'), suggested),
      filters: [{ name: 'Banco de dados NEXUS (JSON)', extensions: ['json'] }],
    });

    if (result.canceled || !result.filePath) {
      return { status: 'cancelled' };
    }
    try {
      writeFileAtomic(result.filePath, payload.json);
      return { status: 'saved', filePath: result.filePath };
    } catch (err) {
      return { status: 'error', error: String(err?.message || err) };
    }
  });

  ipcMain.handle('nexus:open-backup', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Abrir backup do NEXUS',
      defaultPath: app.getPath('documents'),
      properties: ['openFile'],
      filters: [{ name: 'Banco de dados NEXUS (JSON)', extensions: ['json'] }],
    });
    if (result.canceled || !result.filePaths?.[0]) {
      return { status: 'cancelled' };
    }
    try {
      const filePath = result.filePaths[0];
      const text = fs.readFileSync(filePath, 'utf-8');
      return { status: 'ok', filePath, json: text };
    } catch (err) {
      return { status: 'error', error: String(err?.message || err) };
    }
  });

  ipcMain.handle('nexus:write-snapshot', async (_event, json) => {
    if (typeof json !== 'string') return { ok: false };
    try {
      const filePath = path.join(getDataDir(), 'latest-snapshot.json');
      writeFileAtomic(filePath, json);
      return { ok: true, filePath };
    } catch {
      return { ok: false };
    }
  });
}

function createMainWindow() {
  const state = loadWindowState();

  mainWindow = new BrowserWindow({
    title: APP_TITLE,
    width: state.width,
    height: state.height,
    x: state.x,
    y: state.y,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: BG_COLOR,
    darkTheme: true,
    autoHideMenuBar: process.platform !== 'darwin',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (state.isMaximized) {
    mainWindow.maximize();
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('close', () => {
    saveWindowState(mainWindow);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Abre links externos no navegador padrão do sistema operacional
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const isLocalFile = url.startsWith('file://');
    const devUrl = process.env.ELECTRON_DEV_URL || 'http://localhost:3000';
    const isDevServer = url.startsWith(devUrl);
    if (!isLocalFile && !isDevServer) {
      event.preventDefault();
      if (isSafeExternalUrl(url)) {
        void shell.openExternal(url);
      }
    }
  });

  if (process.env.ELECTRON_DEV === '1') {
    const devUrl = process.env.ELECTRON_DEV_URL || 'http://localhost:3000';
    void mainWindow.loadURL(devUrl);
  } else {
    const indexPath = path.join(__dirname, '..', 'dist', 'index.html');
    void mainWindow.loadFile(indexPath);
  }
}

app.whenReady().then(() => {
  app.setName('NEXUS');
  buildAppMenu();
  registerIpcHandlers();
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
