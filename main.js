const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const {
  app,
  BrowserWindow,
  ipcMain,
  screen,
  Tray,
  Menu,
  nativeImage,
  globalShortcut,
  shell
} = require('electron');

// Force all Electron userData & cache strictly onto D drive
const DATA_DIR = path.join(__dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
app.setPath('userData', path.join(DATA_DIR, 'userData'));
app.setPath('sessionData', path.join(DATA_DIR, 'sessionData'));
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const { collectSnapshot } = require('./src/dataService');
const { ApprovalServer } = require('./src/approvalServer');
const {
  focusAppWindow,
  getMediaState,
  controlMedia,
  checkFullscreenActive,
  getGpuMetrics,
  probeNetworkHealth,
  getAppResourceUsage,
  saveReportImage
} = require('./src/systemService');

const SETTINGS_PATH = path.join(DATA_DIR, 'settings.json');
const SHELF_PATH = path.join(DATA_DIR, 'shelf.json');

const DEFAULT_SETTINGS = {
  theme: 'black',           // black (黑) | white (白) | vivid (炫)
  cardEffect: 'neural-cosmos',
  autoRotateEffect: false,
  bootAnimEnabled: true,
  countdownLabel: '放假',
  countdownDate: '2027-01-01',
  orbStyle: 'pet',          // pet (来回跑像素小人) | orb (流体能量球)
  topBarMode: 'focus',      // focus (专注·推荐) | pet-only | clock | auto-hide | full
  glassOpacity: 94,         // 80..99 (%)
  privacyMode: false,
  pinned: false,
  hoverExpand: false,
  showQuotaPill: true,
  soundEnabled: true,
  lowQuotaThreshold: 25,
  watchdogEnabled: true,
  watchdogMinutes: 5,
  mediaControlEnabled: true,
  fullscreenShieldEnabled: true,
  gpuMonitorEnabled: false,
  networkMonitorEnabled: false,
  webhookEnabled: false,
  webhookUrl: '',
  webhookDelaySec: 30,
  displayIndex: 0,
  autoLaunch: false,
  archivedIds: [],
  approvalPort: 17890,
  snippets: [
    '深度审查上述改动，自测并修到 0 问题',
    '总结当前进度与剩余事项，生成交接文档',
    '别废话，直接给出最优方案与完整代码',
    '排查这个报错的根因并直接修复验证',
    '按苹果设计标准精修界面细节与交互质感'
  ],
  customApi: {
    enabled: false,
    preset: 'deepseek',
    name: 'DeepSeek',
    endpoint: '',
    apiKey: '',
    budget: 50,
    currency: 'CNY'
  }
};

let mainWindow = null;
let tray = null;
let approvalServer = null;
let pollTimer = null;
let shieldTimer = null;
let hiddenByFullscreen = false;
let lastSnapshot = null;
let settings = loadSettings();
let shelfItems = loadShelf();
let shortcutStatus = { key: 'Alt+Space', ok: false, conflict: false, message: '未注册' };
let rebuildTrayMenu = () => {};

function normalizeTheme(t) {
  if (t === 'black' || t === 'white' || t === 'vivid') return t;
  if (t === 'frost-white' || t === 'liquid-light') return 'white';
  if (t === 'nebula-liquid' || t === 'liquid-dark') return 'vivid';
  return 'black';
}

function loadSettings() {
  try {
    if (fs.existsSync(SETTINGS_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8'));
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        theme: normalizeTheme(parsed.theme),
        snippets: Array.isArray(parsed.snippets) && parsed.snippets.length ? parsed.snippets : DEFAULT_SETTINGS.snippets,
        customApi: { ...DEFAULT_SETTINGS.customApi, ...(parsed.customApi || {}) }
      };
    }
  } catch {}
  return { ...DEFAULT_SETTINGS, customApi: { ...DEFAULT_SETTINGS.customApi } };
}

function loadShelf() {
  try {
    if (fs.existsSync(SHELF_PATH)) {
      const list = JSON.parse(fs.readFileSync(SHELF_PATH, 'utf8'));
      if (Array.isArray(list)) return list.filter((it) => it && it.path && fs.existsSync(it.path));
    }
  } catch {}
  return [];
}

function saveShelf() {
  try {
    fs.writeFileSync(SHELF_PATH, JSON.stringify(shelfItems, null, 2), 'utf8');
  } catch {}
}

function applyAutoLaunch(enabled) {
  try {
    app.setLoginItemSettings({
      openAtLogin: Boolean(enabled),
      path: process.execPath,
      args: [__dirname]
    });
  } catch {}
}

function saveSettings(patch) {
  const prevAuto = settings.autoLaunch;
  const prevDisplay = settings.displayIndex;
  const nextCustomApi = patch.customApi
    ? { ...settings.customApi, ...patch.customApi }
    : settings.customApi;

  const nextTheme = patch.theme ? normalizeTheme(patch.theme) : settings.theme;
  settings = { ...settings, ...patch, theme: nextTheme, customApi: nextCustomApi };
  try {
    fs.writeFileSync(SETTINGS_PATH, JSON.stringify(settings, null, 2), 'utf8');
  } catch {}
  if (typeof patch.autoLaunch === 'boolean' && patch.autoLaunch !== prevAuto) {
    applyAutoLaunch(patch.autoLaunch);
  }
  if (typeof patch.displayIndex === 'number' && patch.displayIndex !== prevDisplay && mainWindow) {
    positionWindowTopCenter(mainWindow);
  }
  if (patch.customApi || typeof patch.watchdogEnabled === 'boolean' || patch.watchdogMinutes) {
    setTimeout(() => pushSnapshot(), 150);
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('settings-updated', settings);
  }
  rebuildTrayMenu();
  return settings;
}

function createTrayIcon() {
  return nativeImage.createFromPath(path.join(__dirname, 'assets', 'tray.png'));
}

function getTargetDisplay() {
  const displays = screen.getAllDisplays();
  const idx = Number(settings.displayIndex) || 0;
  if (idx >= 0 && idx < displays.length) return displays[idx];
  return screen.getPrimaryDisplay();
}

function positionWindowTopCenter(win) {
  const display = getTargetDisplay();
  const area = display.workArea || display.bounds;
  const winW = Math.min(740, Math.max(420, area.width));
  const winH = Math.min(760, Math.max(460, area.height));
  const x = Math.round(area.x + (area.width - winW) / 2);
  const y = area.y;
  win.setBounds({ x, y, width: winW, height: winH });
}

function createWindow() {
  const display = getTargetDisplay();
  const area = display.workArea || display.bounds;
  const winW = Math.min(740, Math.max(420, area.width));
  const winH = Math.min(760, Math.max(460, area.height));
  const initX = Math.round(area.x + (area.width - winW) / 2);
  const initY = area.y;

  mainWindow = new BrowserWindow({
    title: '',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    x: initX,
    y: initY,
    width: winW,
    height: winH,
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setIgnoreMouseEvents(true, { forward: true });

  mainWindow.loadFile(path.join(__dirname, 'src', 'renderer', 'index.html'));
  mainWindow.on('page-title-updated', (e) => e.preventDefault());

  const repositionSafely = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const displays = screen.getAllDisplays();
    if ((Number(settings.displayIndex) || 0) >= displays.length) {
      settings.displayIndex = 0;
    }
    positionWindowTopCenter(mainWindow);
  };
  screen.on('display-metrics-changed', repositionSafely);
  screen.on('display-added', repositionSafely);
  screen.on('display-removed', repositionSafely);

  mainWindow.on('show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window-visibility', { visible: true, fullscreen: false });
    }
  });
  mainWindow.on('hide', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window-visibility', { visible: false, fullscreen: hiddenByFullscreen });
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createTray() {
  try {
    tray = new Tray(createTrayIcon());
    tray.setToolTip('AgentIsland · 多 AI 灵动岛中枢 (Alt+Space)');

    rebuildTrayMenu = () => {
      if (!tray) return;
      const menu = Menu.buildFromTemplate([
        {
          label: '展开 / 收起灵动岛 (Alt+Space)',
          click: () => {
            if (mainWindow) {
              mainWindow.showInactive();
              mainWindow.webContents.send('island-command', { action: 'toggle-expand' });
            }
          }
        },
        {
          label: '打开用量统计',
          click: () => {
            if (mainWindow) {
              mainWindow.showInactive();
              mainWindow.webContents.send('island-command', { action: 'open-usage' });
            }
          }
        },
        { type: 'separator' },
        {
          label: '顶栏收起形态',
          submenu: [
            ['focus', '专注状态岛（推荐）'],
            ['pet-only', '只留活人小人跑道'],
            ['clock', '时间展示 + 活人小人'],
            ['auto-hide', '自动隐藏顶栏（仅留胶囊）'],
            ['full', '完整微组件栏']
          ].map(([modeId, modeLbl]) => ({
            label: modeLbl,
            type: 'radio',
            checked: (settings.topBarMode || 'focus') === modeId,
            click: () => {
              saveSettings({ topBarMode: modeId });
              rebuildTrayMenu();
            }
          }))
        },
        {
          label: '界面风格（黑 / 白 / 炫）',
          submenu: [
            { label: '纯黑高定 (黑)', type: 'radio', checked: settings.theme === 'black', click: () => saveSettings({ theme: 'black' }) },
            { label: '纯白高定 (白)', type: 'radio', checked: settings.theme === 'white', click: () => saveSettings({ theme: 'white' }) },
            { label: '极光液态 (炫)', type: 'radio', checked: settings.theme === 'vivid', click: () => saveSettings({ theme: 'vivid' }) }
          ]
        },
        {
          label: '全屏自动避让护盾',
          type: 'checkbox',
          checked: Boolean(settings.fullscreenShieldEnabled),
          click: (item) => saveSettings({ fullscreenShieldEnabled: item.checked })
        },
        {
          label: '开机自动启动',
          type: 'checkbox',
          checked: Boolean(settings.autoLaunch),
          click: (item) => saveSettings({ autoLaunch: item.checked })
        },
        { type: 'separator' },
        { label: '测试：命令审批卡片', click: () => approvalServer && approvalServer.triggerDemo('command') },
        { label: '测试：高危命令红盾牌', click: () => approvalServer && approvalServer.triggerDemo('danger') },
        { label: '测试：问答确认卡片', click: () => approvalServer && approvalServer.triggerDemo('question') },
        { type: 'separator' },
        { label: '立即刷新数据', click: () => pushSnapshot() },
        { label: '退出 AgentIsland', click: () => app.quit() }
      ]);
      tray.setContextMenu(menu);
    };

    rebuildTrayMenu();
    tray.on('click', () => {
      if (mainWindow) {
        mainWindow.showInactive();
        mainWindow.webContents.send('island-command', { action: 'toggle-expand' });
      }
    });
  } catch {}
}

function pushSnapshot() {
  try {
    lastSnapshot = collectSnapshot(settings);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('snapshot-updated', lastSnapshot);
    }
  } catch (err) {
    console.error('[AgentIsland] snapshot error:', err);
  }
  return lastSnapshot;
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      mainWindow.showInactive();
      mainWindow.webContents.send('island-command', { action: 'expand' });
    }
  });

  app.whenReady().then(async () => {
    approvalServer = new ApprovalServer(
      settings.approvalPort,
      (pendingList, newlyAdded) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          // Never force-pop over fullscreen games or presentations
          mainWindow.webContents.send('approvals-updated', {
            pending: pendingList,
            newlyAdded: hiddenByFullscreen ? null : newlyAdded,
            port: approvalServer.port
          });
        }
      },
      (tasksList) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('external-tasks-updated', tasksList);
        }
      },
      () => settings
    );
    const actualPort = await approvalServer.start();
    settings.approvalPort = actualPort;

    const verifyArg = process.argv.find((a) => a.startsWith('--verify-shots='));
    const recordDemoArg = process.argv.find((a) => a.startsWith('--record-demo='));
    createWindow();
    createTray();

    const toggleFromHotkey = () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        if (hiddenByFullscreen) return;
        mainWindow.showInactive();
        mainWindow.webContents.send('island-command', { action: 'toggle-expand' });
      }
    };
    try {
      if (globalShortcut.register('Alt+Space', toggleFromHotkey)) {
        shortcutStatus = { key: 'Alt+Space', ok: true, conflict: false, message: '已启用全局快捷键 Alt+Space' };
      } else if (globalShortcut.register('Alt+Shift+Space', toggleFromHotkey)) {
        shortcutStatus = { key: 'Alt+Shift+Space', ok: true, conflict: true, message: 'Alt+Space 被系统或其他应用占用，已自动切换为 Alt+Shift+Space' };
      } else {
        shortcutStatus = { key: '未绑定', ok: false, conflict: true, message: 'Alt+Space 与备用快捷键均冲突，可通过托盘图标或点击顶部胶囊展开' };
      }
    } catch {
      shortcutStatus = { key: '未绑定', ok: false, conflict: true, message: '全局快捷键注册失败，可通过托盘图标或点击顶部胶囊展开' };
    }

    // Fullscreen Shield lightweight polling (never force-pop during fullscreen)
    shieldTimer = setInterval(async () => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      if (!settings.fullscreenShieldEnabled) {
        if (hiddenByFullscreen) {
          hiddenByFullscreen = false;
          mainWindow.showInactive();
        }
        return;
      }
      const isFs = await checkFullscreenActive();
      if (isFs && !hiddenByFullscreen) {
        hiddenByFullscreen = true;
        mainWindow.hide();
      } else if (!isFs && hiddenByFullscreen) {
        hiddenByFullscreen = false;
        mainWindow.showInactive();
      }
    }, 3000);

    ipcMain.handle('get-snapshot', () => lastSnapshot || pushSnapshot());
    ipcMain.handle('refresh-now', () => pushSnapshot());
    ipcMain.handle('get-settings', () => settings);
    ipcMain.handle('save-settings', (_e, patch) => {
      if (recordDemoArg) {
        settings = Object.assign({}, settings, patch);
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('settings-updated', settings);
        }
        return settings;
      }
      return saveSettings(patch);
    });
    ipcMain.handle('get-shortcut-status', () => shortcutStatus);
    ipcMain.handle('get-displays', () =>
      screen.getAllDisplays().map((d, i) => ({
        index: i,
        label: `显示器 ${i + 1} (${d.bounds.width}×${d.bounds.height})${d.id === screen.getPrimaryDisplay().id ? ' · 主屏' : ''}`
      }))
    );
    ipcMain.handle('get-approvals', () => ({
      pending: approvalServer.getPendingList(),
      port: approvalServer.port
    }));
    ipcMain.handle('decide-approval', (_e, id, decision) => approvalServer.resolveApproval(id, decision));
    ipcMain.handle('trigger-demo-approval', (_e, kind) => approvalServer.triggerDemo(kind));
    ipcMain.handle('test-webhook', (_e, url) => approvalServer.testWebhook(url));
    ipcMain.handle('get-external-tasks', () => approvalServer.getExternalTasks());
    ipcMain.handle('remove-external-task', (_e, id) => approvalServer.removeExternalTask(id));
    ipcMain.handle('focus-window', (_e, provider) => focusAppWindow(provider));
    ipcMain.handle('control-media', async (_e, action) => {
      await controlMedia(action);
      return await getMediaState(true);
    });
    ipcMain.handle('save-report-png', (_e, dataUrl) => saveReportImage(dataUrl));

    // Drop Shelf IPC
    ipcMain.handle('get-shelf-items', () => shelfItems);
    ipcMain.handle('add-shelf-paths', (_e, paths) => {
      if (!Array.isArray(paths)) return shelfItems;
      for (const rawPath of paths) {
        if (!rawPath || !fs.existsSync(rawPath)) continue;
        if (shelfItems.some((s) => s.path === rawPath)) continue;
        const st = fs.statSync(rawPath);
        shelfItems.unshift({
          id: crypto.randomUUID().slice(0, 8),
          path: rawPath,
          name: path.basename(rawPath),
          ext: path.extname(rawPath).replace('.', '').toUpperCase() || (st.isDirectory() ? 'DIR' : 'FILE'),
          size: st.isDirectory() ? 0 : st.size,
          isDir: st.isDirectory(),
          addedAt: Date.now()
        });
      }
      if (shelfItems.length > 16) shelfItems.length = 16;
      saveShelf();
      return shelfItems;
    });
    ipcMain.handle('remove-shelf-item', (_e, id) => {
      shelfItems = shelfItems.filter((it) => it.id !== id);
      saveShelf();
      return shelfItems;
    });
    ipcMain.handle('clear-shelf', () => {
      shelfItems = [];
      saveShelf();
      return shelfItems;
    });
    ipcMain.on('start-drag-file', (event, filePath) => {
      if (filePath && fs.existsSync(filePath)) {
        event.sender.startDrag({
          file: filePath,
          icon: createTrayIcon()
        });
      }
    });

    ipcMain.handle('get-system-status', async () => {
      const resource = getAppResourceUsage(app);
      const media = settings.mediaControlEnabled ? await getMediaState() : null;
      const gpu = settings.gpuMonitorEnabled ? await getGpuMetrics() : null;
      const net = settings.networkMonitorEnabled ? await probeNetworkHealth() : null;
      return { resource, media, gpu, net };
    });
    ipcMain.handle('open-path', async (_e, targetPath) => {
      if (targetPath && fs.existsSync(targetPath)) {
        await shell.openPath(targetPath);
        return true;
      }
      return false;
    });

    ipcMain.on('set-ignore-mouse', (_e, ignore) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.setIgnoreMouseEvents(Boolean(ignore), { forward: true });
      }
    });
    ipcMain.on('show-context-menu', (event) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      if (!win) return;
      const ctxMenu = Menu.buildFromTemplate([
        {
          label: '打开设置',
          click: () => win.webContents.send('island-command', { action: 'open-settings' })
        },
        {
          label: '打开用量统计',
          click: () => win.webContents.send('island-command', { action: 'open-usage' })
        },
        {
          label: '打开百宝箱（音乐 / 暂存架）',
          click: () => win.webContents.send('island-command', { action: 'open-tools' })
        },
        { type: 'separator' },
        { label: '退出 AgentIsland', click: () => app.quit() }
      ]);
      ctxMenu.popup({ window: win });
    });
    ipcMain.handle('read-codex-config', () => {
      try {
        const cfgPath = path.join(os.homedir(), '.codex', 'config.toml');
        if (!fs.existsSync(cfgPath)) return null;
        const txt = fs.readFileSync(cfgPath, 'utf8');
        const mModel = txt.match(/^\s*model\s*=\s*"([^"]+)"/m);
        const mEff = txt.match(/^\s*model_reasoning_effort\s*=\s*"([^"]+)"/m);
        return {
          model: mModel ? mModel[1] : null,
          reasoningEffort: mEff ? mEff[1] : null
        };
      } catch {
        return null;
      }
    });

    ipcMain.handle('sync-codex-config', () => {
      return { ok: false, reason: '只读保护：AgentIsland 不会修改其他 AI 工具的配置文件' };
    });

    ipcMain.on('quit-app', () => app.quit());
    ipcMain.on('hide-to-tray', () => {
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.hide();
    });

    if (!verifyArg && !recordDemoArg) {
      setTimeout(() => pushSnapshot(), 250);
      pollTimer = setInterval(() => pushSnapshot(), 4000);
    }

    // Visual & functional self-verification mode (--verify-shots=<dir>, uses ONLY synthetic virtual data)
    if (verifyArg) {
      const outDir = verifyArg.slice('--verify-shots='.length);
      const framesDir = path.join(outDir, 'frames');
      fs.mkdirSync(framesDir, { recursive: true });
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));

      const makeVirtualSnapshot = (mode) => {
        const now = Date.now();
        const mkHeatmap = () => {
          const cells = Array.from({ length: 196 }, (_, i) => ({
            date: `2026-11-${String((i % 28) + 1).padStart(2, '0')}`,
            value: i > 170 ? (i % 5) * 1800000 : 0,
            level: i > 170 ? (i % 4) + 1 : 0,
            month: 11
          }));
          return {
            weeks: 28,
            maxVal: 7200000,
            months: [{ weekIndex: 0, label: '6月' }, { weekIndex: 6, label: '7月' }, { weekIndex: 12, label: '8月' }, { weekIndex: 18, label: '9月' }, { weekIndex: 24, label: '11月' }],
            cells,
            bars: cells.slice(-20).map((c) => ({ date: c.date, value: c.value, ratio: c.value / 7200000 }))
          };
        };
        const hm = mkHeatmap();
        const sessions =
          mode === 'idle'
            ? [
                {
                  id: 'v-done-1',
                  provider: 'codex',
                  providerLabel: 'Codex',
                  title: '示例任务：修复前端构建脚本与依赖锁定',
                  model: 'gpt-5-demo',
                  status: 'completed',
                  tokens: 184000,
                  updatedAt: now - 18 * 60000,
                  cwd: 'D:\\VirtualDemo\\web-app',
                  lastCommand: 'npm run build',
                  summary: '虚拟示例：构建通过，无报错。',
                  detailMarkdown: '**示例完成结果**：构建产物已生成并校验通过。'
                }
              ]
            : [
                {
                  id: 'v-run-1',
                  provider: 'codex',
                  providerLabel: 'Codex',
                  title: '超长中文与English混合标题测试：优化多显示器高分屏DPI缩放与透明区鼠标穿透策略边界',
                  model: 'gpt-5-demo',
                  status: 'thinking',
                  tokens: 425000,
                  updatedAt: now - 2000,
                  cwd: 'D:\\VirtualDemo\\agent-island-demo',
                  lastCommand: 'npm test -- --grep "window-dpi"',
                  summary: '虚拟示例：正在运行多屏缩放与透明穿透测试...',
                  detailMarkdown: '- **当前阶段**：验证 100%/125%/150% DPI 缩放\n- **状态**：所有透明穿透用例通过'
                },
                {
                  id: 'v-run-2',
                  provider: 'antigravity',
                  providerLabel: 'Antigravity',
                  title: '整理 AgentIsland 隐私脱敏校验清单与回归用例',
                  model: 'Gemini 4 Demo',
                  status: 'thinking',
                  tokens: 96000,
                  updatedAt: now - 5000,
                  cwd: '',
                  lastCommand: '',
                  summary: '虚拟示例：检查收起态、任务卡、审批卡与提示文本脱敏...',
                  detailMarkdown: '- **检查范围**：收起态 / 卡片 / 审批详情 / Tooltip\n- **进度**：正在执行脱敏断言'
                },
                {
                  id: 'v-done-1',
                  provider: 'workbuddy',
                  providerLabel: 'WorkBuddy',
                  title: '同步示例文档目录结构与本地索引',
                  model: '上下文 32%',
                  status: 'completed',
                  tokens: 96000,
                  credits: 12.5,
                  updatedAt: now - 14 * 60000,
                  cwd: 'D:\\VirtualDemo\\docs',
                  lastCommand: '',
                  summary: '虚拟示例：已完成同步',
                  detailMarkdown: '虚拟示例：文档目录索引更新完成。'
                }
              ];

        const codexQuota =
          mode === 'edge-zero'
            ? { quotaState: 'live', remainingPercent: 0, usedPercent: 100, periodLabel: '每周额度', resetLabel: '1天4时重置', resetShort: '1天重置', syncedAt: now, secondaryState: 'live', secondaryRemaining: 0, secondaryUsedPercent: 100, secondaryResetLabel: '2时10分重置', planLabel: 'Pro Demo' }
            : mode === 'edge-stale'
            ? { quotaState: 'stale', remainingPercent: 34, usedPercent: 66, periodLabel: '每周额度', resetLabel: '周期已过期', resetShort: '已过期', syncedAt: now - 10 * 3600000, secondaryState: 'stale', secondaryRemaining: 100, secondaryUsedPercent: 0, secondaryResetLabel: '已过期', planLabel: 'Pro Demo' }
            : mode === 'edge-disconnected'
            ? { quotaState: 'disconnected', remainingPercent: null, usedPercent: null, periodLabel: '每周额度', resetLabel: '未连接', resetShort: '未连接', syncedAt: null, secondaryState: 'unsynced', secondaryRemaining: null, secondaryResetLabel: '未同步', planLabel: 'Codex' }
            : { quotaState: 'live', remainingPercent: 68, usedPercent: 32, periodLabel: '每周额度', resetLabel: '4天12时重置', resetShort: '4天重置', syncedAt: now, secondaryState: 'live', secondaryRemaining: 84, secondaryUsedPercent: 16, secondaryResetLabel: '3时20分重置', planLabel: 'Pro Demo' };

        return {
          updatedAt: now,
          providers: {
            codex: { provider: 'codex', name: 'Codex', available: mode !== 'edge-disconnected', online: mode !== 'edge-disconnected', quota: codexQuota, burnRate: { label: '按今日强度约 3.2 天见底' }, stats: { tokens1d: 1250000, tokens30d: 18400000, tokensTotal: 42000000, cost30d: 14.2, cost1d: 1.85 }, heatmap: hm, sessions: sessions.filter((s) => s.provider === 'codex') },
            antigravity: { provider: 'antigravity', name: 'Antigravity', available: true, online: true, quota: { quotaState: 'unsynced', remainingPercent: null, usedPercent: null, periodLabel: '官方额度', resetLabel: '无官方额度接口（仅本地会话统计）', resetShort: '未同步', syncedAt: now, planLabel: 'Antigravity' }, stats: { tokens1d: 320000, tokens30d: 4100000, tokensTotal: 9500000, cost30d: 5.1, cost1d: 0.4 }, heatmap: hm, sessions: sessions.filter((s) => s.provider === 'antigravity') },
            workbuddy: { provider: 'workbuddy', name: 'WorkBuddy', available: true, online: false, quota: { quotaState: 'live', remainingPercent: 100, usedPercent: 0, periodLabel: '最新会话上下文', resetLabel: '累计消耗 12.5 积分', resetShort: '积分 13', syncedAt: now, planLabel: 'WorkBuddy', creditsUsed: 12.5 }, stats: { tokens1d: 96000, tokens30d: 820000, tokensTotal: 1500000, cost30d: 12.5, cost1d: 2.1 }, heatmap: hm, sessions: sessions.filter((s) => s.provider === 'workbuddy') },
            claude: { provider: 'claude', name: 'Claude Code', available: false, online: false, quota: { quotaState: 'disconnected', remainingPercent: null, usedPercent: null, periodLabel: '官方额度', resetLabel: '未连接', resetShort: '未连接', syncedAt: null, planLabel: 'Claude Code' }, stats: { tokens1d: 0, tokens30d: 0, tokensTotal: 0, cost30d: 0, cost1d: 0 }, heatmap: hm, sessions: [] },
            api: { provider: 'api', name: 'DeepSeek', available: false, online: false, quota: { quotaState: 'disconnected', remainingPercent: null, usedPercent: null, periodLabel: '账户余额占比', resetLabel: '未连接', resetShort: '未连接', syncedAt: null, planLabel: 'DeepSeek' }, stats: { tokens1d: 0, tokens30d: 0, tokensTotal: 0, cost30d: 0, cost1d: 0 }, heatmap: hm, sessions: [] }
          },
          overview: { tokens1d: 1666000, tokens30d: 23320000, tokensTotal: 53000000, cost30d: 19.3, cost1d: 2.25, mvp: { name: 'Codex', tokens: 1250000 }, estHoursSaved: 2.4, burnRate: { label: '按今日强度约 3.2 天见底' }, heatmap: hm },
          sessions,
          activeCount: sessions.filter((s) => s.status === 'thinking').length,
          stalledCount: 0
        };
      };

      mainWindow.webContents.once('did-finish-load', async () => {
        const report = { checks: {} };
        try {
          // Force clean virtual test preferences in memory only (never touches data/settings.json)
          mainWindow.webContents.send('settings-updated', { ...DEFAULT_SETTINGS, theme: 'black', topBarMode: 'focus', privacyMode: false, hoverExpand: false, showQuotaPill: true });
          mainWindow.webContents.send('snapshot-updated', makeVirtualSnapshot('idle'));
          await wait(500);

          // 1. Collapsed Focus Idle
          fs.writeFileSync(path.join(outDir, '01_collapsed_focus.png'), (await mainWindow.webContents.capturePage()).toPNG());
          report.checks.idleCollapsed = await mainWindow.webContents.executeJavaScript(`document.getElementById('focusStatusText')?.textContent`);

          // 2. Two running tasks + expand to Tasks home + long title overflow check
          mainWindow.webContents.send('snapshot-updated', makeVirtualSnapshot('running2'));
          await wait(300);
          report.checks.twoRunningCollapsed = await mainWindow.webContents.executeJavaScript(`document.getElementById('focusStatusText')?.textContent`);
          mainWindow.webContents.send('island-command', { action: 'expand' });
          await wait(500);
          fs.writeFileSync(path.join(outDir, '02_tasks_home.png'), (await mainWindow.webContents.capturePage()).toPNG());

          // Check transparent click-through hit test (top-left empty corner vs island center)
          report.checks.transparentHitTest = await mainWindow.webContents.executeJavaScript(`(() => {
            const empty = document.elementFromPoint(8, 8);
            const onIsland = document.elementFromPoint(370, 30);
            return {
              emptyPassThrough: !(empty && empty.closest('[data-interactive="true"]')),
              islandCaptures: Boolean(onIsland && onIsland.closest('[data-interactive="true"]'))
            };
          })()`);

          // Check Esc layered close + draft protection
          await mainWindow.webContents.executeJavaScript(`document.querySelector('.session-card[data-sess-id="v-run-1"]')?.click()`);
          await wait(250);
          const detailOpenBeforeEsc = await mainWindow.webContents.executeJavaScript(`!document.getElementById('detailDrawer').classList.contains('hidden')`);
          await mainWindow.webContents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
          await wait(200);
          const detailClosedAfterEsc1 = await mainWindow.webContents.executeJavaScript(`document.getElementById('detailDrawer').classList.contains('hidden') && document.getElementById('island').classList.contains('expanded')`);
          await mainWindow.webContents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
          await wait(250);
          const collapsedAfterEsc2 = await mainWindow.webContents.executeJavaScript(`document.getElementById('island').classList.contains('collapsed')`);
          report.checks.escLayered = { detailOpenBeforeEsc, detailClosedAfterEsc1, collapsedAfterEsc2 };

          // 3. Pending approval -> check focus text -> expand -> Privacy mode check -> resolve & fallback
          const demo = approvalServer.createApproval({
            type: 'command',
            provider: 'codex',
            title: '运行虚拟发布前校验脚本',
            command: 'npm run verify:virtual -- --secret-free',
            cwd: 'D:\\VirtualDemo\\agent-island-demo',
            reason: '虚拟验收测试',
            isDemo: true
          });
          await wait(450);
          report.checks.pendingCollapsed = await mainWindow.webContents.executeJavaScript(`document.getElementById('focusStatusText')?.textContent`);
          // Privacy mode screenshot with approval + tasks
          mainWindow.webContents.send('settings-updated', { ...DEFAULT_SETTINGS, theme: 'black', topBarMode: 'focus', privacyMode: true, hoverExpand: false, showQuotaPill: true });
          await wait(350);
          fs.writeFileSync(path.join(outDir, '04_privacy_mode.png'), (await mainWindow.webContents.capturePage()).toPNG());
          report.checks.privacyNoLeak = await mainWindow.webContents.executeJavaScript(`(() => {
            const txt = document.getElementById('island').innerText;
            return {
              noRawCommand: !txt.includes('verify:virtual'),
              noRawDir: !txt.includes('VirtualDemo'),
              noRawTitle: !txt.includes('多显示器高分屏'),
              hasJumpOriginBtn: Boolean(document.getElementById('btnPrivJumpOrigin'))
            };
          })()`);

          // Resolve approval and verify fallback
          approvalServer.resolveApproval(demo.id, { decision: 'approve', scope: 'once' });
          mainWindow.webContents.send('settings-updated', { ...DEFAULT_SETTINGS, theme: 'black', topBarMode: 'focus', privacyMode: false, hoverExpand: false, showQuotaPill: true });
          await wait(350);

          // 4. Usage page + Edge states (0%, stale, disconnected) + White theme polish check
          mainWindow.webContents.send('island-command', { action: 'open-usage' });
          await wait(450);
          fs.writeFileSync(path.join(outDir, '03_usage_page.png'), (await mainWindow.webContents.capturePage()).toPNG());

          // Capture White theme Usage (live + stale) & Radius Sand theme
          mainWindow.webContents.send('settings-updated', { ...DEFAULT_SETTINGS, theme: 'white', topBarMode: 'focus', privacyMode: false, hoverExpand: false, showQuotaPill: true });
          await wait(280);
          fs.writeFileSync(path.join(outDir, '03_usage_white_live.png'), (await mainWindow.webContents.capturePage()).toPNG());

          // Capture Radius Sand theme (vivid key) Usage & Full-Mode Collapsed Bar with Lyrics
          mainWindow.webContents.send('settings-updated', { ...DEFAULT_SETTINGS, theme: 'vivid', topBarMode: 'focus', privacyMode: false, hoverExpand: false, showQuotaPill: true });
          await wait(280);
          fs.writeFileSync(path.join(outDir, '03_usage_sand.png'), (await mainWindow.webContents.capturePage()).toPNG());
          await mainWindow.webContents.executeJavaScript(`document.querySelector('.tab-btn[data-tab="settings"]')?.click()`);
          await wait(220);
          fs.writeFileSync(path.join(outDir, '05_settings_sand.png'), (await mainWindow.webContents.capturePage()).toPNG());
          await mainWindow.webContents.executeJavaScript(`document.querySelector('.tab-btn[data-tab="tools"]')?.click()`);
          await wait(220);
          fs.writeFileSync(path.join(outDir, '06_toolbox_sand.png'), (await mainWindow.webContents.capturePage()).toPNG());

          // Capture Full-mode collapsed bar in Radius Sand with lyric preview
          mainWindow.webContents.send('snapshot-updated', makeVirtualSnapshot('idle'));
          mainWindow.webContents.send('settings-updated', { ...DEFAULT_SETTINGS, theme: 'vivid', topBarMode: 'full', privacyMode: false, hoverExpand: false, showQuotaPill: true });
          mainWindow.webContents.send('island-command', { action: 'toggle-expand' });
          await wait(260);
          await mainWindow.webContents.executeJavaScript(`(() => { const t = document.getElementById('collapsedTitle'); if (t) { t.classList.add('is-lyric'); t.textContent = '♪ 爱不说满到自己快淹灭'; } document.getElementById('collapsedMediaBtns')?.classList.remove('hidden'); document.getElementById('collapsedEq')?.classList.remove('hidden'); })()`);
          await wait(160);
          fs.writeFileSync(path.join(outDir, '01_collapsed_full_sand.png'), (await mainWindow.webContents.capturePage()).toPNG());
          mainWindow.webContents.send('island-command', { action: 'expand' });
          await mainWindow.webContents.executeJavaScript(`document.querySelector('.tab-btn[data-tab="usage"]')?.click()`);
          await wait(200);

          mainWindow.webContents.send('settings-updated', { ...DEFAULT_SETTINGS, theme: 'white', topBarMode: 'focus', privacyMode: false, hoverExpand: false, showQuotaPill: true });
          mainWindow.webContents.send('snapshot-updated', makeVirtualSnapshot('edge-stale'));
          await wait(220);
          fs.writeFileSync(path.join(outDir, '03_usage_white_stale.png'), (await mainWindow.webContents.capturePage()).toPNG());

          // Check overview tab in white theme too
          await mainWindow.webContents.executeJavaScript(`document.querySelector('.source-pill[data-source="overview"]')?.click()`);
          await wait(250);
          fs.writeFileSync(path.join(outDir, '03_usage_white_overview.png'), (await mainWindow.webContents.capturePage()).toPNG());

          // Switch back to codex and capture Tasks page in white theme
          await mainWindow.webContents.executeJavaScript(`document.querySelector('.source-pill[data-source="codex"]')?.click()`);
          mainWindow.webContents.send('snapshot-updated', makeVirtualSnapshot('running2'));
          await mainWindow.webContents.executeJavaScript(`document.querySelector('.tab-btn[data-tab="tasks"]')?.click()`);
          await wait(250);
          fs.writeFileSync(path.join(outDir, '02_tasks_white.png'), (await mainWindow.webContents.capturePage()).toPNG());

          // Restore black theme for edge checks
          mainWindow.webContents.send('settings-updated', { ...DEFAULT_SETTINGS, theme: 'black', topBarMode: 'focus', privacyMode: false, hoverExpand: false, showQuotaPill: true });
          mainWindow.webContents.send('island-command', { action: 'open-usage' });
          await wait(200);

          mainWindow.webContents.send('snapshot-updated', makeVirtualSnapshot('edge-zero'));
          await wait(200);
          const edgeZero = await mainWindow.webContents.executeJavaScript(`({ big: document.getElementById('usagePercentBig').textContent, pill: document.getElementById('pillText').textContent })`);
          mainWindow.webContents.send('snapshot-updated', makeVirtualSnapshot('edge-stale'));
          await wait(200);
          const edgeStale = await mainWindow.webContents.executeJavaScript(`({ big: document.getElementById('usagePercentBig').textContent, sub: document.getElementById('usagePercentSub').textContent, pill: document.getElementById('pillText').textContent })`);
          mainWindow.webContents.send('snapshot-updated', makeVirtualSnapshot('edge-disconnected'));
          await wait(200);
          const edgeDisc = await mainWindow.webContents.executeJavaScript(`({ big: document.getElementById('usagePercentBig').textContent, pill: document.getElementById('pillText').textContent })`);
          report.checks.edgeStates = { edgeZero, edgeStale, edgeDisc };

          const fastMode = process.argv.includes('--fast');
          let fIdx = 0;
          if (!fastMode) {
            // 5. Record 12-second real expand/collapse video frames (10 fps = 120 frames)
            mainWindow.webContents.send('snapshot-updated', makeVirtualSnapshot('idle'));
            mainWindow.webContents.send('island-command', { action: 'toggle-expand' });
            await wait(300);
            const grabFrames = async (count, intervalMs = 100) => {
              for (let i = 0; i < count; i++) {
                const png = (await mainWindow.webContents.capturePage()).toPNG();
                fs.writeFileSync(path.join(framesDir, `f_${String(fIdx++).padStart(4, '0')}.png`), png);
                await wait(intervalMs);
              }
            };
            // 0-1.5s: idle collapsed
            await grabFrames(15, 90);
            // 1.5-3s: 2 tasks running (collapsed status change)
            mainWindow.webContents.send('snapshot-updated', makeVirtualSnapshot('running2'));
            await grabFrames(15, 90);
            // 3-5.5s: click expand to Tasks home
            mainWindow.webContents.send('island-command', { action: 'expand' });
            await grabFrames(25, 90);
            // 5.5-7.5s: open detail drawer -> Esc close detail
            await mainWindow.webContents.executeJavaScript(`document.querySelector('.session-card[data-sess-id="v-run-1"]')?.click()`);
            await grabFrames(14, 90);
            await mainWindow.webContents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
            await grabFrames(8, 90);
            // 7.5-9.5s: trigger pending approval -> approve & fallback
            const vAppr = approvalServer.createApproval({ type: 'command', provider: 'codex', title: '虚拟校验：执行构建测试', command: 'npm run test:virtual', cwd: 'D:\\VirtualDemo', isDemo: true });
            await grabFrames(16, 90);
            approvalServer.resolveApproval(vAppr.id, { decision: 'approve', scope: 'once' });
            await grabFrames(8, 90);
            // 9.5-11s: Usage page
            mainWindow.webContents.send('island-command', { action: 'open-usage' });
            await grabFrames(12, 90);
            // 11-12.5s: Collapse back to idle focus pill
            mainWindow.webContents.send('snapshot-updated', makeVirtualSnapshot('idle'));
            await mainWindow.webContents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
            await grabFrames(12, 90);
          }

          report.totalFrames = fIdx;
          report.shortcutStatus = shortcutStatus;
          fs.writeFileSync(path.join(outDir, 'verify_report.json'), JSON.stringify(report, null, 2), 'utf8');
        } finally {
          app.quit();
        }
      });
    }

    // ==================== ONE-TAKE LIVE INTERACTION RECORDER (--record-demo=<dir>) ====================
    if (recordDemoArg) {
      const outDir = recordDemoArg.slice('--record-demo='.length);
      const framesDir = path.join(outDir, 'frames');
      fs.mkdirSync(framesDir, { recursive: true });
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const nowTs = Date.now();
      const mkHeatmap = (seed = 1) => {
        const cells = [];
        for (let i = 0; i < 196; i++) {
          const v = i > 150 ? ((i * 37 * seed) % 5) * 420000 : ((i * 19 * seed) % 4 === 0 ? 120000 : 0);
          cells.push({ date: `2026-11-${String((i % 28) + 1).padStart(2, '0')}`, value: v, level: v === 0 ? 0 : Math.min(4, Math.ceil(v / 420000)) });
        }
        return { weeks: 28, cells, months: [{ weekIndex: 0, label: '6月' }, { weekIndex: 5, label: '7月' }, { weekIndex: 10, label: '8月' }, { weekIndex: 15, label: '9月' }, { weekIndex: 20, label: '10月' }, { weekIndex: 24, label: '11月' }] };
      };
      const demoSnap = {
        updatedAt: nowTs,
        activeCount: 2,
        stalledCount: 0,
        providers: {
          codex: {
            id: 'codex', name: 'Codex', available: true, online: true,
            quota: { quotaState: 'live', remainingPercent: 72, usedPercent: 28, resetLabel: '4天12时重置', resetShort: '4天重置', periodLabel: '每周额度', planLabel: 'Pro Plan', syncedAt: nowTs - 120000, secondaryState: 'live', secondaryRemaining: 88, secondaryResetLabel: '3时40分重置' },
            burnRate: { label: '按今日强度约 3.8 天见底' },
            stats: { tokens1d: 1450000, tokens30d: 21800000, tokensTotal: 48200000, cost1d: 1.92, cost30d: 16.40, dailyCosts: [0.6, 1.4, 2.2, 2.8, 0.5, 0.9, 1.7, 2.4, 3.1, 0.4, 0.8, 1.5, 2.1, 2.9, 0.6, 1.1, 1.8, 2.5, 3.0, 0.7] },
            heatmap: mkHeatmap(1)
          },
          antigravity: {
            id: 'antigravity', name: 'Antigravity', available: true, online: true,
            quota: { quotaState: 'unsynced', remainingPercent: null, usedPercent: null, resetLabel: '仅本地会话统计', periodLabel: '本地统计', planLabel: 'Antigravity', syncedAt: nowTs - 60000 },
            stats: { tokens1d: 690000, tokens30d: 4800000, tokensTotal: 11200000, cost1d: 0.45, cost30d: 4.10, dailyCosts: [0.3, 0.6, 0.9, 1.1, 0.4, 0.8, 1.3, 0.5, 0.9, 1.2, 0.7, 1.0, 1.4, 0.6, 0.8, 1.1, 0.9, 1.3, 1.5, 0.5] },
            heatmap: mkHeatmap(2)
          },
          workbuddy: { id: 'workbuddy', name: 'WorkBuddy', available: true, online: true, quota: { quotaState: 'live', remainingPercent: 86, usedPercent: 14, resetLabel: '正常同步', periodLabel: '月度积分', planLabel: 'Pro', creditsUsed: 24.5, syncedAt: nowTs - 90000 }, stats: { tokens1d: 320000, tokens30d: 2900000, tokensTotal: 6400000, cost1d: 1.2, cost30d: 24.5, dailyCosts: new Array(20).fill(0.9) }, heatmap: mkHeatmap(3) },
          claude: { id: 'claude', name: 'Claude Code', available: true, online: false, quota: { quotaState: 'unsynced', remainingPercent: null, usedPercent: null, resetLabel: '仅本地统计', periodLabel: '本地统计', planLabel: 'Claude Code', syncedAt: nowTs - 180000 }, stats: { tokens1d: 180000, tokens30d: 1200000, tokensTotal: 2600000, cost1d: 0.2, cost30d: 1.8, dailyCosts: new Array(20).fill(0.3) }, heatmap: mkHeatmap(4) },
          api: { id: 'api', name: 'DeepSeek', available: false, online: false, quota: { quotaState: 'disconnected', remainingPercent: null }, stats: { tokens1d: 0, tokens30d: 0, tokensTotal: 0, cost1d: 0, cost30d: 0, dailyCosts: new Array(20).fill(0) }, heatmap: mkHeatmap(1) }
        },
        overview: { mvp: { name: 'Codex' }, tokens1d: 2640000, tokens30d: 30700000, tokensTotal: 68400000, cost1d: 2.57, cost30d: 22.30, dailyCosts: [0.9, 1.8, 2.9, 3.6, 0.8, 1.4, 2.5, 3.2, 4.1, 0.9, 1.3, 2.2, 3.0, 3.8, 1.0, 1.6, 2.6, 3.4, 4.2, 1.1], heatmap: mkHeatmap(1) },
        sessions: [
          { id: 'v-run-1', provider: 'codex', providerLabel: 'Codex', title: '优化多显示器 DPI 缩放与透明区鼠标穿透', status: 'thinking', updatedAt: nowTs - 15000, model: 'gpt-5-codex', tokens: 128400, cwd: 'D:\\Projects\\AgentIsland', lastCommand: 'npm run verify:dpi', detailMarkdown: '已完成多显示器工作区坐标校准，透明区域已开启鼠标事件穿透，正在复核 125% 与 150% 缩放。', summary: '正在执行多屏 DPI 校验' },
          { id: 'v-run-2', provider: 'antigravity', providerLabel: 'Antigravity', title: '接入 Windows SMTC 毫秒级同步歌词引擎', status: 'thinking', updatedAt: nowTs - 42000, model: 'Gemini 2.5 Pro', tokens: 64200, cwd: 'D:\\Projects\\AgentIsland', lastCommand: 'node src/systemService.js', detailMarkdown: '已打通网易云与 LRCLIB 双源歌词同步与本地 LRU 缓存。', summary: '实时歌词时间轴校准中' },
          { id: 'v-done-1', provider: 'workbuddy', providerLabel: 'WorkBuddy', title: '生成高定三色主题配色方案（曜石黑/瓷釉白/暖砂金）', status: 'completed', updatedAt: nowTs - 480000, model: 'Claude Sonnet', tokens: 41200, cwd: 'D:\\Projects\\AgentIsland', detailMarkdown: '三套高定主题全部验收通过。', summary: '已完成' }
        ]
      };

      mainWindow.webContents.once('did-finish-load', async () => {
        const timeline = [];
        let fIdx = 0;
        let curX = 370, curY = 240;

        const getRect = async (sel) => {
          return await mainWindow.webContents.executeJavaScript(`(() => {
            const el = document.querySelector(${JSON.stringify(sel)});
            if (!el) return null;
            const r = el.getBoundingClientRect();
            return { cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2) };
          })()`);
        };

        const captureStep = async (count, targetX, targetY, stage, zoom = 1.0, clickAtIdx = -1, onClickSel = null, delayMs = 45) => {
          const sx = curX, sy = curY;
          for (let i = 0; i < count; i++) {
            const prog = count > 1 ? i / (count - 1) : 1;
            const ease = prog * prog * (3 - 2 * prog);
            curX = Math.round(sx + (targetX - sx) * ease);
            curY = Math.round(sy + (targetY - sy) * ease);
            let clicked = false;
            if (i === clickAtIdx && onClickSel) {
              clicked = true;
              await mainWindow.webContents.executeJavaScript(`document.querySelector(${JSON.stringify(onClickSel)})?.click()`);
              await wait(30);
            }
            const png = (await mainWindow.webContents.capturePage()).toPNG();
            const fname = `f_${String(fIdx++).padStart(4, '0')}.png`;
            fs.writeFileSync(path.join(framesDir, fname), png);
            timeline.push({ frame: fname, cx: curX, cy: curY, clicked, zoom, stage });
            await wait(delayMs);
          }
        };

        try {
          await wait(500);
          // 1. Start in Radius Sand Full-Mode Collapsed with live lyrics rolling!
          settings = { ...DEFAULT_SETTINGS, theme: 'vivid', topBarMode: 'full', privacyMode: false, hoverExpand: false, showQuotaPill: true };
          mainWindow.webContents.send('settings-updated', settings);
          mainWindow.webContents.send('snapshot-updated', { ...demoSnap, activeCount: 0, sessions: demoSnap.sessions.map((s) => ({ ...s, status: 'completed' })) });
          await wait(300);
          await mainWindow.webContents.executeJavaScript(`(() => { const t = document.getElementById('collapsedTitle'); if (t) { t.classList.add('is-lyric'); t.textContent = '♪ 爱不说满到自己快淹灭'; } document.getElementById('collapsedMediaBtns')?.classList.remove('hidden'); document.getElementById('collapsedEq')?.classList.remove('hidden'); })()`);
          const barR = (await getRect('#collapsedBar')) || { cx: 370, cy: 28 };
          await captureStep(26, barR.cx - 40, barR.cy + 6, 'lyrics', 1.65);
          // Real live lyric line transition!
          await mainWindow.webContents.executeJavaScript(`(() => { const t = document.getElementById('collapsedTitle'); if (t) { t.textContent = '♪ 那是无法解释矛盾的死结'; t.classList.remove('lyric-pop'); void t.offsetWidth; t.classList.add('lyric-pop'); } })()`);
          await captureStep(22, barR.cx, barR.cy, 'lyrics', 1.72, 16, '#collapsedBar');

          // 2. Expanded -> Tasks Hub with live running sessions + open Detail Drawer!
          mainWindow.webContents.send('snapshot-updated', demoSnap);
          await wait(200);
          const taskR = (await getRect('.session-card[data-sess-id="v-run-1"]')) || { cx: 320, cy: 175 };
          await captureStep(22, taskR.cx, taskR.cy, 'tasks', 1.15, 14, '.session-card[data-sess-id="v-run-1"]');
          await captureStep(26, 480, 405, 'detail', 1.42);
          await mainWindow.webContents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
          await wait(120);

          // 3. Click Usage tab -> Zoom into 5h/weekly quota & click Daily/Weekly/Cumulative heatmap!
          const usageBtn = (await getRect('.seg-btn[data-tab="usage"]')) || { cx: 180, cy: 48 };
          await captureStep(18, usageBtn.cx, usageBtn.cy, 'usage', 1.12, 10, '.seg-btn[data-tab="usage"]');
          await captureStep(22, 320, 265, 'usage_quota', 1.42);
          const hmWk = (await getRect('[data-hm="weekly"]')) || { cx: 560, cy: 480 };
          await captureStep(18, hmWk.cx, hmWk.cy, 'usage_hm', 1.52, 10, '[data-hm="weekly"]');
          const hmCum = (await getRect('[data-hm="cumulative"]')) || { cx: 605, cy: 480 };
          await captureStep(18, hmCum.cx, hmCum.cy, 'usage_hm', 1.52, 10, '[data-hm="cumulative"]');
          const hmDay = (await getRect('[data-hm="daily"]')) || { cx: 515, cy: 480 };
          await captureStep(14, hmDay.cx, hmDay.cy, 'usage_hm', 1.25, 8, '[data-hm="daily"]');

          // 4. Click Toolbox tab -> Start real Pomodoro countdown!
          const toolBtn = (await getRect('.seg-btn[data-tab="tools"]')) || { cx: 235, cy: 48 };
          await captureStep(16, toolBtn.cx, toolBtn.cy, 'tools', 1.12, 10, '.seg-btn[data-tab="tools"]');
          const pomoBtn = (await getRect('#btnPomoToggle')) || { cx: 470, cy: 365 };
          await captureStep(26, pomoBtn.cx, pomoBtn.cy, 'tools_pomo', 1.38, 10, '#btnPomoToggle');

          // 5. Click Settings tab -> Real live click Obsidian -> Porcelain -> Radius Sand themes!
          const setBtn = (await getRect('.seg-btn[data-tab="settings"]')) || { cx: 295, cy: 48 };
          await captureStep(16, setBtn.cx, setBtn.cy, 'themes', 1.12, 10, '.seg-btn[data-tab="settings"]');
          const thBlk = (await getRect('.theme-opt[data-theme="black"]')) || { cx: 190, cy: 175 };
          await captureStep(20, thBlk.cx, thBlk.cy, 'theme_black', 1.28, 8, '.theme-opt[data-theme="black"]');
          const thWht = (await getRect('.theme-opt[data-theme="white"]')) || { cx: 370, cy: 175 };
          await captureStep(20, thWht.cx, thWht.cy, 'theme_white', 1.28, 8, '.theme-opt[data-theme="white"]');
          const thSnd = (await getRect('.theme-opt[data-theme="vivid"]')) || { cx: 545, cy: 175 };
          await captureStep(20, thSnd.cx, thSnd.cy, 'theme_sand', 1.28, 8, '.theme-opt[data-theme="vivid"]');

          // 6. Click Tasks + Privacy Mode -> trigger pending approval -> show masked anti-blind-approval!
          const tskBtn = (await getRect('.seg-btn[data-tab="tasks"]')) || { cx: 130, cy: 48 };
          await captureStep(12, tskBtn.cx, tskBtn.cy, 'privacy', 1.10, 8, '.seg-btn[data-tab="tasks"]');
          const privBtn = (await getRect('#btnPrivacy')) || { cx: 560, cy: 48 };
          await captureStep(14, privBtn.cx, privBtn.cy, 'privacy', 1.28, 8, '#btnPrivacy');
          const demoAppr = approvalServer.createApproval({ type: 'command', provider: 'codex', title: '执行生产环境部署脚本', command: 'rm -rf /tmp/build && deploy --prod', cwd: 'D:\\SecretProject', isDemo: true, isDangerous: true });
          await wait(120);
          await captureStep(26, 560, 210, 'privacy_appr', 1.38);
          approvalServer.resolveApproval(demoAppr.id, { decision: 'approve', scope: 'once' });

          // 7. Collapse smoothly back to minimal capsule!
          const colBtn = (await getRect('#btnCollapse')) || { cx: 625, cy: 48 };
          await captureStep(20, colBtn.cx, colBtn.cy, 'outro_collapse', 1.05, 8, '#btnCollapse');

          fs.writeFileSync(path.join(outDir, 'timeline.json'), JSON.stringify({ frames: timeline }, null, 2), 'utf8');
        } finally {
          app.quit();
        }
      });
    }
  });

  app.on('will-quit', () => {
    try {
      globalShortcut.unregisterAll();
    } catch {}
  });

  app.on('before-quit', () => {
    if (pollTimer) clearInterval(pollTimer);
    if (shieldTimer) clearInterval(shieldTimer);
    if (approvalServer) approvalServer.stop();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
