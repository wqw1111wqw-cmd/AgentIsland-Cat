(() => {
  const api = window.agentIsland;
  const snd = window.AgentSound;

  const BRAND_SVGS = {
    codex: `<svg viewBox="0 0 24 24" class="q-brand-svg" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a4.2 4.2 0 0 1 3.6 2.1l2.8 4.8a4.2 4.2 0 0 1-1.5 5.7l-1.3.8"/><path d="M19.8 12a4.2 4.2 0 0 1-2.1 3.6l-4.8 2.8a4.2 4.2 0 0 1-5.7-1.5l-.8-1.3"/><path d="M12 21a4.2 4.2 0 0 1-3.6-2.1l-2.8-4.8a4.2 4.2 0 0 1 1.5-5.7l1.3-.8"/><path d="M4.2 12a4.2 4.2 0 0 1 2.1-3.6l4.8-2.8a4.2 4.2 0 0 1 5.7 1.5l.8 1.3"/><circle cx="12" cy="12" r="2.2"/></svg>`,
    antigravity: `<svg viewBox="0 0 24 24" class="q-brand-svg" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18.5C7 10 9.8 5.5 12 5.5s5 4.5 8 13"/><path d="M7.5 14.5c2.2-1.8 6.8-1.8 9 0"/><circle cx="12" cy="10.2" r="1.4" fill="currentColor" stroke="none"/></svg>`,
    workbuddy: `<svg viewBox="0 0 24 24" class="q-brand-svg" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 7.5L8 16.5L12 9.5L16 16.5L19.5 7.5"/><circle cx="12" cy="5.5" r="1.4" fill="currentColor" stroke="none"/></svg>`,
    claude: `<svg viewBox="0 0 24 24" class="q-brand-svg" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9"/></svg>`,
    api: `<svg viewBox="0 0 24 24" class="q-brand-svg" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M9 12h6M12 9v6"/></svg>`
  };

  const ARCHIVE_SVG = `<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>`;
  const JUMP_SVG = `<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`;
  const BOLT_SVG = `<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" stroke="none"><path d="M13 2L4.5 13.5h6L9.5 22 19.5 10.5h-6L13 2z"/></svg>`;
  const SHIELD_SVG = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`;
  const WARN_SVG = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;

  const state = {
    expanded: false,
    activeTab: 'tasks',
    usageSource: 'codex',
    sessionFilter: 'all',
    heatmapMode: 'daily',
    showAllSessions: false,
    selectedSessionId: null,
    selectedScope: 'once',
    selectedOptionId: '',
    customAnswer: '',
    snapshot: null,
    prevActiveCount: 0,
    lastActivityTs: Date.now(),
    happyUntilTs: 0,
    approvals: [],
    externalTasks: [],
    shelfItems: [],
    approvalPort: 17890,
    sysStatus: { resource: { memoryMB: 0, cpuPercent: 0 }, media: null, gpu: null, net: null },
    pomo: { running: false, remainingSec: 25 * 60, timer: null },
    settings: {
      theme: 'black',
      cardEffect: 'quantum-dust',
      bootAnimEnabled: true,
      orbStyle: 'pet',
      glassOpacity: 94,
      privacyMode: false,
      pinned: false,
      hoverExpand: true,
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
      displayIndex: 0,
      autoLaunch: false,
      archivedIds: [],
      snippets: [],
      customApi: { enabled: false, preset: 'deepseek', name: 'DeepSeek', endpoint: '', apiKey: '', budget: 50, currency: 'CNY' }
    }
  };

  // DOM refs
  const island = document.getElementById('island');
  const quotaPill = document.getElementById('quotaPill');
  const collapsedBar = document.getElementById('collapsedBar');
  const collapsedTitle = document.getElementById('collapsedTitle');
  const collapsedCount = document.getElementById('collapsedCount');
  const collapsedEq = document.getElementById('collapsedEq');
  const collapsedMediaBtns = document.getElementById('collapsedMediaBtns');
  const collapsedPomoBadge = document.getElementById('collapsedPomoBadge');
  const dropOverlay = document.getElementById('dropOverlay');
  const collapsedPendingBadge = document.getElementById('collapsedPendingBadge');
  const collapsedNetDot = document.getElementById('collapsedNetDot');
  const collapsedDots = document.getElementById('collapsedDots');
  const pillRingFg = document.getElementById('pillRingFg');
  const pillText = document.getElementById('pillText');
  const tabPendingCount = document.getElementById('tabPendingCount');
  const quotaStrip = document.getElementById('quotaStrip');
  const approvalZone = document.getElementById('approvalZone');
  const externalTasksZone = document.getElementById('externalTasksZone');
  const sessionList = document.getElementById('sessionList');
  const detailDrawer = document.getElementById('detailDrawer');
  const footerSummary = document.getElementById('footerSummary');
  const btnRestoreArchived = document.getElementById('btnRestoreArchived');
  const btnToggleHistory = document.getElementById('btnToggleHistory');
  const btnSoundQuick = document.getElementById('btnSoundQuick');
  const btnPrivacy = document.getElementById('btnPrivacy');
  const btnPin = document.getElementById('btnPin');
  const btnCollapse = document.getElementById('btnCollapse');
  const btnRefresh = document.getElementById('btnRefresh');
  const toastEl = document.getElementById('toast');

  // ==================== HELPERS ====================
  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2200);
  }

  function fmtTokens(n) {
    if (!n || n <= 0) return '0';
    if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
    return String(Math.round(n));
  }

  function fmtRelTime(ts) {
    if (!ts) return '';
    const diff = Math.max(0, Date.now() - ts);
    const min = Math.floor(diff / 60000);
    if (min < 1) return '刚刚';
    if (min < 60) return `${min} 分钟前`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr} 小时前`;
    return `${Math.floor(hr / 24)} 天前`;
  }

  function fmtMMSS(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function colorForPct(pct) {
    if (pct === null || pct === undefined) return '#94a3b8';
    if (pct >= 50) return '#34d399';
    if (pct >= 25) return '#fbbf24';
    return '#fb7185';
  }

  function gradientForPct(pct) {
    if (pct === null || pct === undefined) return 'linear-gradient(90deg, #64748b, #94a3b8)';
    if (pct >= 50) return 'linear-gradient(90deg, #10b981, #34d399)';
    if (pct >= 25) return 'linear-gradient(90deg, #f59e0b, #fbbf24)';
    return 'linear-gradient(90deg, #f43f5e, #fb7185)';
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderLightMarkdown(md) {
    const safe = escapeHtml(md || '');
    return safe
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<strong style="color:var(--accent-blue)">$1</strong>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\n/g, '<br/>');
  }

  // ==================== CLICK-THROUGH + SPECULAR SPOTLIGHT ====================
  let lastIgnore = true;
  let leaveTimer = null;

  function handlePointerMove(e) {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const hit = Boolean(el && el.closest('[data-interactive="true"]'));
    const shouldIgnore = !hit;
    if (shouldIgnore !== lastIgnore) {
      lastIgnore = shouldIgnore;
      api.setIgnoreMouse(shouldIgnore);
    }

    const card = el && el.closest('.spotlight, .q-tile, .session-card');
    if (card) {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      card.style.setProperty('--my', `${e.clientY - rect.top}px`);
    }
  }

  window.addEventListener('mousemove', handlePointerMove, { passive: true });
  window.addEventListener('mouseleave', () => {
    if (!lastIgnore) {
      lastIgnore = true;
      api.setIgnoreMouse(true);
    }
  });

  island.addEventListener('mouseenter', () => {
    clearTimeout(leaveTimer);
    const barMode = state.settings.topBarMode || 'focus';
    if (!state.expanded && state.settings.hoverExpand && barMode !== 'focus') {
      setExpanded(true, true);
    }
  });

  // Opened panel never auto-collapses merely on mouseleave; user closes via Collapse, Esc, Hotkey, or Tray
  collapsedBar.addEventListener('click', (e) => {
    if (e.target.closest('.mini-media-btns, .bar-icon-chip, .bar-countdown')) return;
    setActiveTab('tasks');
    setExpanded(true, true);
    if (state.approvals.length === 0 && state.snapshot) {
      const running = (state.snapshot.sessions || []).find((s) => s.status === 'thinking');
      if (running) {
        state.selectedSessionId = running.id;
        renderSessions();
        renderDetailDrawer();
      }
    }
  });
  document.getElementById('barMusicBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    setActiveTab('tools');
    setExpanded(true);
  });
  document.getElementById('barCountdown').addEventListener('click', (e) => {
    e.stopPropagation();
    setActiveTab('settings');
    setExpanded(true);
  });
  document.getElementById('barShelfBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    setActiveTab('tools');
    setExpanded(true);
  });
  document.getElementById('barQuickBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    setActiveTab('tools');
    setExpanded(true);
  });

  function updateCountdownWidget() {
    const lbl = (state.settings.countdownLabel || '放假').slice(0, 4);
    const dateStr = state.settings.countdownDate || '2027-01-01';
    const targetMs = Date.parse(dateStr + 'T00:00:00');
    const days = Number.isFinite(targetMs) ? Math.max(0, Math.ceil((targetMs - Date.now()) / 86400000)) : 0;
    const numEl = document.getElementById('cdNum');
    const lblEl = document.getElementById('cdLabel');
    if (numEl) numEl.textContent = String(days);
    if (lblEl) lblEl.textContent = lbl;
  }

  // Real system battery status (graceful fallback on desktop PCs)
  if (navigator.getBattery) {
    navigator.getBattery().then((bat) => {
      const syncBat = () => {
        const pct = Math.round(bat.level * 100);
        const fill = document.getElementById('batFill');
        const wrap = document.getElementById('barBattery');
        if (fill) {
          fill.style.width = `${pct}%`;
          fill.classList.toggle('bat-low', !bat.charging && pct <= 20);
        }
        if (wrap) wrap.title = `电量 ${pct}%${bat.charging ? ' · 充电中' : ''}`;
      };
      syncBat();
      bat.addEventListener('levelchange', syncBat);
      bat.addEventListener('chargingchange', syncBat);
    }).catch(() => {});
  }
  collapsedBar.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    api.showContextMenu();
  });
  quotaPill.addEventListener('click', () => {
    setActiveTab('usage');
    setExpanded(true);
  });
  quotaPill.addEventListener('mouseenter', () => {
    if (!state.expanded && state.settings.hoverExpand && (state.settings.topBarMode || 'pet-only') === 'auto-hide') {
      setExpanded(true);
    }
  });

  function updateTopBarClock() {
    const tEl = document.getElementById('barClockTime');
    const dEl = document.getElementById('barClockDate');
    if (!tEl || !dEl) return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    const days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    tEl.textContent = `${hh}:${mm}:${ss}`;
    dEl.textContent = `${days[now.getDay()]} ${now.getMonth() + 1}/${now.getDate()}`;
  }
  updateTopBarClock();
  setInterval(updateTopBarClock, 1000);

  // ==================== STATE & SETTINGS ====================
  let rafId = null;
  const reducedMotionMq = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  state.windowVisible = true;
  state.reducedMotion = Boolean(reducedMotionMq && reducedMotionMq.matches);
  state.pulseUntilTs = 0;
  state.escConfirmTs = 0;

  if (reducedMotionMq && reducedMotionMq.addEventListener) {
    reducedMotionMq.addEventListener('change', (e) => {
      state.reducedMotion = Boolean(e.matches);
      ensureAnimLoop();
    });
  }

  function triggerStatePulse() {}
  function shouldAnimate() { return false; }
  function ensureAnimLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function setExpanded(val, announce = false) {
    const next = Boolean(val);
    const changed = next !== state.expanded;
    state.expanded = next;
    island.classList.toggle('expanded', state.expanded);
    island.classList.toggle('collapsed', !state.expanded);
    if (state.expanded) {
      if (!state.activeTab) setActiveTab('tasks');
    }
    updateQuotaPillVisibility();
    if (changed) {
      triggerStatePulse(1400);
      if (announce) showToast(state.expanded ? '已展开 AgentIsland' : '已收起灵动岛');
    }
    ensureAnimLoop();
  }

  function updateQuotaPillVisibility() {
    const barMode = state.settings.topBarMode || 'focus';
    // Keep only ONE quota entry: hide redundant top bar quota number when bottom pill is shown
    const barQ = document.getElementById('barQuotaNum');
    const showPill = Boolean(state.settings.showQuotaPill);
    quotaPill.classList.toggle('hidden', !showPill);
    if (barQ) barQ.classList.toggle('hidden', showPill || barMode === 'focus');
  }

  function setActiveTab(tab) {
    state.activeTab = tab;
    document.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    document.querySelectorAll('.tab-view').forEach((v) => v.classList.toggle('active', v.id === `tab-${tab}`));
    if (tab === 'usage') renderUsage();
    if (tab === 'tools') renderTools();
    if (tab === 'settings') refreshSystemStatus();
    ensureAnimLoop();
  }

  function applyGlassOpacity() {
    const pct = Math.max(80, Math.min(99, Number(state.settings.glassOpacity) || 96));
    const a1 = (pct / 100).toFixed(2);
    const a2 = Math.min(0.99, (pct + 2) / 100).toFixed(2);
    const theme = state.settings.theme || 'black';
    let bg;
    if (theme === 'white') {
      bg = `linear-gradient(180deg, rgba(242, 245, 249, ${a1}) 0%, rgba(235, 239, 245, ${a2}) 100%)`;
    } else if (theme === 'vivid') {
      bg = `linear-gradient(180deg, rgba(240, 234, 223, ${a1}) 0%, rgba(232, 225, 212, ${a2}) 100%)`;
    } else {
      bg = `linear-gradient(180deg, rgba(16, 18, 24, ${a1}) 0%, rgba(10, 11, 15, 0.99) 100%)`;
    }
    document.documentElement.style.setProperty('--island-bg', bg);
  }

  function applySettings() {
    const s = state.settings;
    document.documentElement.setAttribute('data-theme', s.theme || 'black');
    applyGlassOpacity();

    btnSoundQuick.classList.toggle('active', Boolean(s.soundEnabled));
    btnPrivacy.classList.toggle('active', Boolean(s.privacyMode));
    btnPin.classList.toggle('active', Boolean(s.pinned));
    quotaPill.classList.toggle('hidden', !s.showQuotaPill);

    document.querySelectorAll('.theme-opt').forEach((b) => b.classList.toggle('active', b.dataset.theme === s.theme));
    document.querySelectorAll('#orbStylePicker .mini-seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.orb === (s.orbStyle || 'pet')));
    const barMode = s.topBarMode || 'focus';
    document.querySelectorAll('#topBarModePicker .mini-seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.barmode === barMode));
    island.classList.remove('bar-mode-focus', 'bar-mode-pet-only', 'bar-mode-clock', 'bar-mode-auto-hide', 'bar-mode-full');
    island.classList.add(`bar-mode-${barMode}`);
    const focusStage = document.getElementById('barFocusStage');
    const minStage = document.getElementById('barMinimalStage');
    const clkView = document.getElementById('barClockView');
    const promoBar = document.getElementById('focusPromoBar');
    if (focusStage) focusStage.classList.toggle('hidden', barMode !== 'focus');
    if (minStage) minStage.classList.toggle('hidden', barMode !== 'pet-only' && barMode !== 'clock');
    if (clkView) clkView.classList.toggle('hidden', barMode !== 'clock');
    if (promoBar) promoBar.classList.toggle('hidden', barMode === 'focus');
    if (petRunway) petRunway.classList.toggle('hidden', (s.orbStyle || 'pet') !== 'pet');
    updateQuotaPillVisibility();
    ensureAnimLoop();

    const opSlider = document.getElementById('optGlassOpacity');
    const opLbl = document.getElementById('opacityValLabel');
    if (opSlider) opSlider.value = String(s.glassOpacity || 94);
    if (opLbl) opLbl.textContent = `${s.glassOpacity || 94}%`;

    const bindChk = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.checked = Boolean(val);
    };
    bindChk('optHoverExpand', s.hoverExpand);
    bindChk('optQuotaPill', s.showQuotaPill);
    bindChk('optFullscreenShield', s.fullscreenShieldEnabled);
    bindChk('optMediaControl', s.mediaControlEnabled);
    bindChk('optSound', s.soundEnabled);
    bindChk('optWatchdog', s.watchdogEnabled);
    bindChk('optAutoLaunch', s.autoLaunch);
    bindChk('optGpuMonitor', s.gpuMonitorEnabled);
    bindChk('optNetMonitor', s.networkMonitorEnabled);
    bindChk('optWebhook', s.webhookEnabled);
    bindChk('optApiEnabled', s.customApi && s.customApi.enabled);

    const lowSel = document.getElementById('optLowThreshold');
    if (lowSel) lowSel.value = String(s.lowQuotaThreshold ?? 25);
    const cdLblInp = document.getElementById('optCountdownLabel');
    const cdDateInp = document.getElementById('optCountdownDate');
    if (cdLblInp) cdLblInp.value = s.countdownLabel || '放假';
    if (cdDateInp) cdDateInp.value = s.countdownDate || '2027-01-01';
    updateCountdownWidget();

    const whFields = document.getElementById('webhookFields');
    if (whFields) whFields.classList.toggle('hidden', !s.webhookEnabled);
    const whUrl = document.getElementById('webhookUrlInput');
    if (whUrl && s.webhookUrl) whUrl.value = s.webhookUrl;

    const apiFields = document.getElementById('apiConfigFields');
    if (apiFields) apiFields.classList.toggle('hidden', !(s.customApi && s.customApi.enabled));
    if (s.customApi) {
      const pre = document.getElementById('apiPreset');
      const nm = document.getElementById('apiName');
      const ep = document.getElementById('apiEndpoint');
      const bg = document.getElementById('apiBudget');
      if (pre) pre.value = s.customApi.preset || 'deepseek';
      if (nm) nm.value = s.customApi.name || 'DeepSeek';
      if (ep) {
        ep.value = s.customApi.endpoint || '';
        ep.classList.toggle('hidden', (s.customApi.preset || 'deepseek') !== 'custom');
      }
      if (bg) bg.value = String(s.customApi.budget || 50);
    }
  }

  // ==================== 60FPS ANIMATION LOOP (IDLE SLEEP WHEN COLLAPSED) ====================
  const orbCanvas = document.getElementById('miniOrb');
  const petRunway = document.getElementById('petRunway');
  const petSoloRunway = document.getElementById('petSoloRunway');
  // Animation loop removed for zero idle CPU/GPU overhead
  function tickAnimations() { rafId = null; }

  // ==================== POMODORO TIMER ====================
  function updatePomoUI() {
    const txt = fmtMMSS(state.pomo.remainingSec);
    const clock = document.getElementById('pomoClock');
    const tag = document.getElementById('pomoStateTag');
    const btn = document.getElementById('btnPomoToggle');
    if (clock) clock.textContent = txt;
    if (tag) tag.textContent = state.pomo.running ? '专注中' : '待机';
    if (btn) btn.textContent = state.pomo.running ? '暂停' : '开始';
    collapsedPomoBadge.textContent = txt;
    collapsedPomoBadge.classList.toggle('hidden', !state.pomo.running);
  }

  function togglePomo() {
    if (state.pomo.running) {
      clearInterval(state.pomo.timer);
      state.pomo.running = false;
    } else {
      state.pomo.running = true;
      state.pomo.timer = setInterval(() => {
        state.pomo.remainingSec -= 1;
        if (state.pomo.remainingSec <= 0) {
          clearInterval(state.pomo.timer);
          state.pomo.running = false;
          state.pomo.remainingSec = 25 * 60;
          if (state.settings.soundEnabled) snd.playPomodoro();
          showToast('专注番茄钟已完成！');
        }
        updatePomoUI();
      }, 1000);
    }
    updatePomoUI();
  }

  function resetPomo() {
    clearInterval(state.pomo.timer);
    state.pomo.running = false;
    state.pomo.remainingSec = 25 * 60;
    updatePomoUI();
  }

  // ==================== RENDERING ====================
  function renderAll() {
    renderCollapsed();
    renderQuotaStrip();
    renderApprovals();
    renderExternalTasks();
    renderSessions();
    renderDetailDrawer();
    if (state.activeTab === 'usage') renderUsage();
    if (state.activeTab === 'tools') renderTools();
  }

  // ==================== LIVE SYNCED LYRICS TICKER (FULL MODE IDLE ONLY) ====================
  let lyricTickerId = null;
  let lastRenderedLyricText = '';

  function getCurrentLyricLine(media) {
    if (!media || !Array.isArray(media.lyrics) || media.lyrics.length === 0) return null;
    const basePos = Number(media.positionMs) || 0;
    const elapsed = media.playing && media.sampledAt ? Math.max(0, Date.now() - media.sampledAt) : 0;
    const posMs = basePos + elapsed;
    const lines = media.lyrics;
    // Before first lyric line (intro)
    if (posMs + 250 < lines[0].t) return null;
    let lo = 0;
    let hi = lines.length - 1;
    let ans = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (lines[mid].t <= posMs + 250) {
        ans = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return lines[ans] ? lines[ans].text : null;
  }

  function updateFullBarLyricLine(media) {
    if (!collapsedTitle || !media) return;
    const fullSong = `${media.title}${media.artist ? ' · ' + media.artist : ''}`;
    const line = getCurrentLyricLine(media);
    const nextText = line ? `♪ ${line}` : `♫ ${fullSong}`;
    collapsedTitle.classList.add('is-lyric');
    collapsedTitle.title = `${fullSong}（正在播放）`;
    if (nextText !== lastRenderedLyricText) {
      lastRenderedLyricText = nextText;
      collapsedTitle.textContent = nextText;
      collapsedTitle.classList.remove('lyric-pop');
      // Force lightweight reflow only on lyric line change (every 3-6 seconds)
      void collapsedTitle.offsetWidth;
      collapsedTitle.classList.add('lyric-pop');
    } else if (collapsedTitle.textContent !== nextText) {
      collapsedTitle.textContent = nextText;
    }
  }

  function syncLyricTicker(shouldRun) {
    if (!shouldRun) {
      if (lyricTickerId) {
        clearInterval(lyricTickerId);
        lyricTickerId = null;
      }
      lastRenderedLyricText = '';
      return;
    }
    if (lyricTickerId) return;
    lyricTickerId = setInterval(() => {
      const topMode = state.settings.topBarMode || 'focus';
      const media = state.settings.mediaControlEnabled ? state.sysStatus.media : null;
      const snap = state.snapshot;
      const pendingCount = state.approvals.length;
      const runningCount = snap ? (snap.sessions || []).filter((s) => s.status === 'thinking').length + state.externalTasks.length : 0;
      if (topMode !== 'full' || !media || !media.playing || pendingCount > 0 || runningCount > 0 || !Array.isArray(media.lyrics) || media.lyrics.length === 0) {
        syncLyricTicker(false);
        return;
      }
      updateFullBarLyricLine(media);
    }, 350);
  }

  function renderCollapsed() {
    const snap = state.snapshot;
    const pendingCount = state.approvals.length;
    const isPriv = Boolean(state.settings.privacyMode);

    island.classList.toggle('has-pending', pendingCount > 0);
    collapsedPendingBadge.classList.toggle('hidden', pendingCount === 0);
    collapsedPendingBadge.textContent = `待确认 ${pendingCount}`;
    tabPendingCount.classList.toggle('hidden', pendingCount === 0);
    tabPendingCount.textContent = String(pendingCount);

    // Network health dot
    if (state.settings.networkMonitorEnabled && state.sysStatus.net) {
      collapsedNetDot.classList.remove('hidden');
      collapsedNetDot.classList.toggle('down', !state.sysStatus.net.ok);
      collapsedNetDot.title = state.sysStatus.net.ok
        ? `AI 线路正常 (${state.sysStatus.net.latencyMs}ms)`
        : state.sysStatus.net.label;
    } else {
      collapsedNetDot.classList.add('hidden');
    }

    if (!snap) return;

    const codex = snap.providers.codex;
    const ag = snap.providers.antigravity;
    const wb = snap.providers.workbuddy;
    const claude = snap.providers.claude;
    const apiP = snap.providers.api;

    document.getElementById('filterClaudeBtn').classList.toggle('hidden', !claude.available);
    document.getElementById('usageClaudePill').classList.toggle('hidden', !claude.available);
    document.getElementById('usageApiPill').classList.toggle('hidden', !apiP.available);

    const dots = collapsedDots.querySelectorAll('.p-dot');
    if (dots[0]) dots[0].classList.toggle('online', Boolean(codex.online || codex.available));
    if (dots[1]) dots[1].classList.toggle('online', Boolean(ag.online || ag.available));
    if (dots[2]) dots[2].classList.toggle('online', Boolean(wb.online || wb.available));

    const friendlyProvider = (p) => (p === 'antigravity' ? '反重力' : p === 'codex' ? 'Codex' : p === 'workbuddy' ? 'WorkBuddy' : p === 'claude' ? 'Claude' : 'AI');

    // Focus Status Island (Priority: Pending > Running > Playing Music > Idle)
    const focusIcon = document.getElementById('focusStatusIcon');
    const focusText = document.getElementById('focusStatusText');
    const focusRisk = document.getElementById('focusRiskTag');
    const runningSessions = (snap.sessions || []).filter((s) => s.status === 'thinking');
    const runningCount = runningSessions.length + state.externalTasks.length;

    const media = state.settings.mediaControlEnabled ? state.sysStatus.media : null;
    const isMusicIdle = Boolean(media && media.playing && pendingCount === 0 && runningCount === 0);

    if (focusIcon && focusText && focusRisk) {
      focusIcon.classList.remove('state-idle', 'state-running', 'state-pending', 'state-danger', 'state-music');
      focusRisk.classList.add('hidden');
      focusRisk.classList.remove('is-danger');

      if (pendingCount > 0) {
        const first = state.approvals[0];
        const hasDanger = state.approvals.some((a) => a.isDangerous);
        focusIcon.classList.add(hasDanger ? 'state-danger' : 'state-pending');
        focusText.textContent = `${friendlyProvider(first.provider)} · ${pendingCount} 项待确认`;
        focusRisk.classList.remove('hidden');
        focusRisk.textContent = hasDanger ? '高危' : '待处理';
        if (hasDanger) focusRisk.classList.add('is-danger');
        collapsedBar.title = '点击展开处理待确认任务';
      } else if (runningCount > 0) {
        focusIcon.classList.add('state-running');
        if (runningCount === 1 && runningSessions[0]) {
          focusText.textContent = `${friendlyProvider(runningSessions[0].provider)} · 正在处理`;
        } else if (runningCount === 1 && state.externalTasks[0]) {
          focusText.textContent = isPriv ? 'AI · 正在处理' : `${state.externalTasks[0].title} · 进行中`;
        } else {
          focusText.textContent = `${runningCount} 项任务正在处理`;
        }
        collapsedBar.title = '点击展开查看运行中的任务';
      } else if (isMusicIdle) {
        focusIcon.classList.add('state-music');
        const fullSongTip = `${media.title}${media.artist ? ' · ' + media.artist : ''}`;
        // Focus mode: strictly song title only for calm minimalism
        focusText.textContent = `♫ ${media.title}`;
        collapsedBar.title = `正在播放：${fullSongTip}（点击展开）`;
      } else {
        focusIcon.classList.add('state-idle');
        focusText.textContent = '当前无任务';
        collapsedBar.title = '点击展开 AgentIsland';
      }
    }

    collapsedCount.classList.toggle('hidden', pendingCount > 0);
    collapsedCount.textContent = `${snap.sessions.length} 会话`;

    collapsedEq.classList.toggle('hidden', !isMusicIdle);
    collapsedMediaBtns.classList.toggle('hidden', !isMusicIdle);
    const miniTgl = document.getElementById('miniToggle');
    if (miniTgl && media) miniTgl.textContent = media.playing ? '⏸' : '▶';

    const topMode = state.settings.topBarMode || 'focus';
    const shouldShowLyrics = Boolean(isMusicIdle && topMode === 'full' && media && Array.isArray(media.lyrics) && media.lyrics.length > 0);

    if (pendingCount > 0) {
      const first = state.approvals[0];
      collapsedTitle.classList.remove('is-lyric');
      collapsedTitle.textContent = isPriv
        ? `${first.isDangerous ? '高危 · ' : ''}${friendlyProvider(first.provider)} · ${pendingCount} 项待确认`
        : `${first.isDangerous ? '高危 · ' : ''}${first.providerLabel} · ${first.title}`;
    } else if (state.externalTasks.length > 0) {
      const t = state.externalTasks[0];
      collapsedTitle.classList.remove('is-lyric');
      collapsedTitle.textContent = isPriv ? '外部任务 · 正在处理' : `${t.title} · ${t.progress}%`;
    } else if (snap.activeCount > 0) {
      const running = runningSessions[0];
      collapsedTitle.classList.remove('is-lyric');
      collapsedTitle.textContent = isPriv
        ? `${friendlyProvider(running.provider)} · 正在处理`
        : `${running.stalled ? '疑似卡住 · ' : '正在处理 · '}${running.title}`;
    } else if (isMusicIdle) {
      if (shouldShowLyrics) {
        updateFullBarLyricLine(media);
      } else {
        collapsedTitle.classList.remove('is-lyric');
        collapsedTitle.textContent = `${media.title}${media.artist ? ' · ' + media.artist : ''}`;
        collapsedTitle.title = `${media.title}${media.artist ? ' · ' + media.artist : ''}`;
      }
    } else {
      collapsedTitle.classList.remove('is-lyric');
      collapsedTitle.textContent = '当前无任务';
      collapsedTitle.title = '';
    }
    syncLyricTicker(shouldShowLyrics);

    // Strict quota formatting — NEVER substitute Antigravity for Codex weekly quota, NEVER fabricate %
    const qState = codex.quota.quotaState || 'unsynced';
    const codexPct = codex.quota.remainingPercent;
    const hasCodexPct = (qState === 'live' || qState === 'stale') && typeof codexPct === 'number';

    const barQ = document.getElementById('barQuotaNum');
    if (barQ) {
      barQ.textContent = hasCodexPct ? `${codexPct}%` : qState === 'disconnected' ? '未连' : '未同步';
      barQ.style.color = hasCodexPct ? colorForPct(codexPct) : 'var(--text-muted)';
      barQ.title = 'Codex 周额度（点击底部胶囊或展开查看详情）';
    }
    updateQuotaPillVisibility();

    const barShelfBadge = document.getElementById('barShelfCount');
    if (barShelfBadge) {
      barShelfBadge.classList.toggle('hidden', state.shelfItems.length === 0);
      barShelfBadge.textContent = String(state.shelfItems.length);
    }

    const circ = 47.12;
    const secHasData =
      (codex.quota.secondaryState === 'live' || codex.quota.secondaryState === 'stale') &&
      typeof codex.quota.secondaryRemaining === 'number';
    const secSeg = document.getElementById('pillSecText') && document.getElementById('pillSecText').closest('.pill-seg');
    const pillDivider = quotaPill.querySelector('.pill-divider');
    if (secSeg) secSeg.classList.toggle('hidden', !secHasData);
    if (pillDivider) pillDivider.classList.toggle('hidden', !secHasData);
    if (secHasData) {
      const secPct = codex.quota.secondaryRemaining;
      const pillRingSec = document.getElementById('pillRingSec');
      const pillSecText = document.getElementById('pillSecText');
      if (pillRingSec) {
        pillRingSec.style.strokeDashoffset = String(circ * (1 - secPct / 100));
        pillRingSec.style.stroke = colorForPct(secPct);
      }
      if (pillSecText) pillSecText.textContent = `5小时 ${secPct}%`;
    }

    if (hasCodexPct) {
      pillRingFg.style.strokeDashoffset = String(circ * (1 - codexPct / 100));
      pillRingFg.style.stroke = qState === 'stale' ? '#94a3b8' : colorForPct(codexPct);
      const resetShort = codex.quota.resetShort || '';
      const lowThresh = Number(state.settings.lowQuotaThreshold) || 0;
      const isLow = qState === 'live' && lowThresh > 0 && codexPct <= lowThresh;
      quotaPill.classList.toggle('low-alert', isLow);
      if (qState === 'stale') {
        pillText.textContent = `Codex 周 ${codexPct}% · 已过期`;
      } else if (codexPct === 0) {
        pillText.textContent = `Codex 周 0% · 已耗尽`;
      } else {
        pillText.textContent = `Codex 周 ${codexPct}%${resetShort ? ' · ' + resetShort : ''}`;
      }
    } else {
      pillRingFg.style.strokeDashoffset = String(circ);
      pillRingFg.style.stroke = 'rgba(148, 163, 184, 0.35)';
      quotaPill.classList.remove('low-alert');
      pillText.textContent = qState === 'disconnected' ? 'Codex · 未连接' : 'Codex 周额度 · 未同步';
    }
  }

  // FIG 3: Silky GPT-Style Starry Intensity Slider + Per-AI Model Selector
  const EFFORT_TIERS = [
    { id: 'lite', label: 'Lite', pct: 26, color: '#60a5fa', grad: 'linear-gradient(90deg, #1d4ed8 0%, #38bdf8 100%)' },
    { id: 'standard', label: 'Standard', pct: 52, color: '#38bdf8', grad: 'linear-gradient(90deg, #0369a1 0%, #38bdf8 55%, #6366f1 100%)' },
    { id: 'high', label: 'High', pct: 77, color: '#818cf8', grad: 'linear-gradient(90deg, #1e40af 0%, #6366f1 55%, #a855f7 100%)' },
    { id: 'ultra', label: 'Ultra', pct: 100, color: '#a855f7', grad: 'linear-gradient(90deg, #1d4ed8 0%, #6366f1 48%, #a855f7 82%, #c084fc 100%)' }
  ];

  const AI_MODEL_CATALOG = {
    codex: ['gpt-6.2-sol', 'gpt-6.2-astra', 'gpt-6.1-terra', 'gpt-5.4-codex'],
    antigravity: ['Gemini 4 Pro', 'Gemini 4 Flash', 'Gemini 3.5 Ultra', 'Claude 4 Sonnet'],
    workbuddy: ['Claude 4.5 Opus', 'GPT-5.4', 'DeepSeek R1', 'Qwen3 Max'],
    api: ['DeepSeek R1', 'DeepSeek V3', 'Claude 4.5', 'Custom Model']
  };
  const TIER_TO_CODEX_EFFORT = { lite: 'low', standard: 'medium', high: 'high', ultra: 'xhigh' };
  const CODEX_EFFORT_TO_TIER = { low: 'lite', medium: 'standard', high: 'high', xhigh: 'ultra' };

  let openModelPopoverKey = null;

  function getTierById(id) {
    return EFFORT_TIERS.find((t) => t.id === id) || EFFORT_TIERS[3];
  }

  function getTierFromRatio(ratio) {
    if (ratio < 0.37) return EFFORT_TIERS[0];
    if (ratio < 0.63) return EFFORT_TIERS[1];
    if (ratio < 0.87) return EFFORT_TIERS[2];
    return EFFORT_TIERS[3];
  }

  function gradientForRatio(key, ratio) {
    if (key === 'workbuddy') {
      const h2 = Math.round(158 + ratio * 34);
      return `linear-gradient(90deg, #047857 0%, #10b981 52%, hsl(${h2}, 82%, 58%) 100%)`;
    }
    if (key === 'antigravity') {
      const h2 = Math.round(196 + ratio * 46);
      return `linear-gradient(90deg, #0369a1 0%, #38bdf8 52%, hsl(${h2}, 86%, 68%) 100%)`;
    }
    // Codex / GPT exact Reference 4 blue -> luminous purple shift
    const h2 = Math.round(225 + ratio * 48);
    return `linear-gradient(90deg, #1d4ed8 0%, #5b50f2 50%, hsl(${h2}, 90%, 68%) 100%)`;
  }

  function renderQuotaStrip() {
    if (!quotaStrip) return;
    quotaStrip.innerHTML = '';
  }

  function _legacyQuotaStripUnused() {
    if (!state.snapshot) return;
    const p = state.snapshot.providers;
    const savedEfforts = state.settings.aiEfforts || { codex: 'ultra', antigravity: 'high', workbuddy: 'standard', api: 'high' };
    const savedModels = state.settings.aiModels || {
      codex: 'GPT-6.2 Sol',
      antigravity: 'Gemini 4 Pro',
      workbuddy: 'Claude 4.5 Opus',
      api: 'DeepSeek R1'
    };

    const items = [
      {
        key: 'codex',
        modelName: savedModels.codex || 'GPT-6.2 Sol',
        pctText: `余 ${p.codex.quota.remainingPercent ?? '--'}%`,
        effortId: savedEfforts.codex || 'ultra'
      },
      {
        key: 'antigravity',
        modelName: savedModels.antigravity || 'Gemini 4 Pro',
        pctText: `余 ${p.antigravity.quota.remainingPercent ?? '--'}%`,
        effortId: savedEfforts.antigravity || 'high'
      },
      {
        key: 'workbuddy',
        modelName: savedModels.workbuddy || 'Claude 4.5 Opus',
        pctText: `余 ${p.workbuddy.quota.remainingPercent ?? '--'}%`,
        effortId: savedEfforts.workbuddy || 'standard'
      }
    ];
    if (p.api && p.api.available) {
      items.push({
        key: 'api',
        modelName: savedModels.api || p.api.name,
        pctText: `余 ${p.api.quota.remainingPercent ?? '--'}%`,
        effortId: savedEfforts.api || 'high'
      });
    }

    quotaStrip.style.gridTemplateColumns = `repeat(${items.length}, 1fr)`;
    quotaStrip.innerHTML = items
      .map((it) => {
        const tier = getTierById(it.effortId);
        const grad = gradientForRatio(it.key, tier.pct / 100);
        const models = AI_MODEL_CATALOG[it.key] || [it.modelName];
        const popoverHtml =
          openModelPopoverKey === it.key
            ? `<div class="model-popover" data-popover-key="${it.key}">
                ${models
                  .map(
                    (m) =>
                      `<button class="model-opt ${m === it.modelName ? 'selected' : ''}" data-pick-key="${it.key}" data-pick-model="${escapeHtml(m)}">
                        <span>${escapeHtml(m)}</span>
                        <span>${m === it.modelName ? '✓' : ''}</span>
                      </button>`
                  )
                  .join('')}
              </div>`
            : '';

        return `
          <div class="gpt-quota-tile" data-jump-usage="${it.key}" title="左右拖动滑块调推理强度，点击模型名切换模型，点击卡片查看用量">
            <div class="gpt-tile-head">
              <span class="gpt-bolt" data-bolt-for="${it.key}" style="color:${tier.color}">${BOLT_SVG}</span>
              <div class="gpt-tile-center">
                <div class="gpt-tier" data-tier-for="${it.key}" style="color:${tier.color}">${tier.label}</div>
                <button class="gpt-model-btn" data-open-models="${it.key}" title="点击切换模型">
                  <span data-model-label="${it.key}">${escapeHtml(it.modelName)}</span>
                  <span style="opacity:0.65">· ${it.pctText} ›</span>
                </button>
              </div>
              <button class="gpt-mini-ref" data-mini-ref="1" title="刷新">↻</button>
            </div>
            ${popoverHtml}
            <div class="star-slider-track" data-slider-key="${it.key}">
              <div class="star-slider-fill" style="width:${tier.pct}%;background:${grad}"></div>
              <div class="star-slider-thumb" style="left:clamp(11.5px, ${tier.pct}%, calc(100% - 11.5px))"></div>
            </div>
          </div>`;
      })
      .join('');

    quotaStrip.querySelectorAll('[data-open-models]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const k = btn.dataset.openModels;
        openModelPopoverKey = openModelPopoverKey === k ? null : k;
        renderQuotaStrip();
      });
    });

    quotaStrip.querySelectorAll('[data-pick-model]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const key = btn.dataset.pickKey;
        const model = btn.dataset.pickModel;
        openModelPopoverKey = null;
        if (state.settings.soundEnabled) snd.playClick();
        const nextModels = Object.assign(
          { codex: 'gpt-6.1-terra', antigravity: 'Gemini 4 Pro', workbuddy: 'Claude 4.5 Opus', api: 'DeepSeek R1' },
          state.settings.aiModels || {},
          { [key]: model }
        );
        state.settings = await api.saveSettings({ aiModels: nextModels });
        renderQuotaStrip();
        if (key === 'codex' && api.syncCodexConfig) {
          const res = await api.syncCodexConfig({ model });
          showToast(res && res.ok ? `已真实写入 Codex 模型：${model} ✓` : `Codex 写入失败：${(res && res.reason) || '未知错误'}`);
        } else {
          showToast(`已记录模型偏好：${model}（该应用暂未开放外部配置接口）`);
        }
      });
    });

    quotaStrip.querySelectorAll('[data-mini-ref]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        state.snapshot = await api.refreshNow();
        renderAll();
        showToast('额度与状态已同步 ✓');
      });
    });

    // Silky continuous drag with zero DOM teardown + spring settle on release
    quotaStrip.querySelectorAll('.star-slider-track').forEach((track) => {
      track.addEventListener('click', (e) => e.stopPropagation());
      track.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        if (openModelPopoverKey) {
          openModelPopoverKey = null;
          const oldPop = quotaStrip.querySelector('.model-popover');
          if (oldPop) oldPop.remove();
        }
        const key = track.dataset.sliderKey;
        const fill = track.querySelector('.star-slider-fill');
        const thumb = track.querySelector('.star-slider-thumb');
        const tierEl = quotaStrip.querySelector(`[data-tier-for="${key}"]`);
        const boltEl = quotaStrip.querySelector(`[data-bolt-for="${key}"]`);
        let activeTier = getTierById((state.settings.aiEfforts && state.settings.aiEfforts[key]) || 'ultra');
        let lastTierId = activeTier.id;

        track.classList.add('dragging');

        const applyVisual = (pct, ratio, tier) => {
          if (fill) {
            fill.style.width = `${pct}%`;
            fill.style.background = gradientForRatio(key, ratio);
          }
          if (thumb) {
            thumb.style.left = `clamp(11.5px, ${pct}%, calc(100% - 11.5px))`;
          }
          if (tierEl) {
            tierEl.textContent = tier.label;
            tierEl.style.color = tier.color;
          }
          if (boltEl) boltEl.style.color = tier.color;
        };

        const updateFromX = (clientX) => {
          const rect = track.getBoundingClientRect();
          const ratio = Math.max(0.05, Math.min(1, (clientX - rect.left) / rect.width));
          const livePct = Math.max(18, Math.min(100, ratio * 100));
          activeTier = getTierFromRatio(ratio);
          if (activeTier.id !== lastTierId) {
            lastTierId = activeTier.id;
            if (state.settings.soundEnabled) snd.playClick();
          }
          applyVisual(livePct, ratio, activeTier);
        };

        updateFromX(e.clientX);
        const onMove = (ev) => updateFromX(ev.clientX);
        const onUp = async () => {
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
          // Remove dragging class FIRST so spring CSS transition smoothly glides to snapped tier!
          track.classList.remove('dragging');
          applyVisual(activeTier.pct, activeTier.pct / 100, activeTier);
          const nextEfforts = Object.assign(
            { codex: 'ultra', antigravity: 'high', workbuddy: 'standard', api: 'high' },
            state.settings.aiEfforts || {},
            { [key]: activeTier.id }
          );
          state.settings = await api.saveSettings({ aiEfforts: nextEfforts });
          if (key === 'codex' && api.syncCodexConfig) {
            const effVal = TIER_TO_CODEX_EFFORT[activeTier.id] || 'high';
            const res = await api.syncCodexConfig({ reasoningEffort: effVal });
            showToast(res && res.ok ? `已真实写入 Codex 强度：${activeTier.label} (${effVal}) ✓` : `Codex 写入失败`);
          } else {
            showToast(`已记录强度偏好：${activeTier.label}（该应用需在客户端内切换）`);
          }
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      });
    });

    quotaStrip.querySelectorAll('[data-jump-usage]').forEach((el) => {
      el.addEventListener('click', () => {
        if (openModelPopoverKey) {
          openModelPopoverKey = null;
          renderQuotaStrip();
          return;
        }
        state.usageSource = el.dataset.jumpUsage;
        document.querySelectorAll('.source-pill').forEach((b) => b.classList.toggle('active', b.dataset.source === state.usageSource));
        setActiveTab('usage');
      });
    });
  }

  function renderExternalTasks() {
    if (!state.externalTasks || state.externalTasks.length === 0) {
      externalTasksZone.classList.add('hidden');
      externalTasksZone.innerHTML = '';
      return;
    }
    externalTasksZone.classList.remove('hidden');
    externalTasksZone.innerHTML = state.externalTasks
      .slice(0, 2)
      .map(
        (t) => `
        <div class="ext-task-card">
          <div class="card-row-between">
            <span class="sess-title">${escapeHtml(t.title)}</span>
            <div style="display:flex;align-items:center;gap:6px">
              <span class="muted-xs">${t.progress}%</span>
              <button class="snippet-del" data-del-ext="${escapeHtml(t.id)}" title="移除">✕</button>
            </div>
          </div>
          ${t.detail ? `<div class="muted-xs" style="margin-top:2px">${escapeHtml(t.detail)}</div>` : ''}
          <div class="ext-task-bar"><div class="ext-task-bar-fill" style="width:${t.progress}%"></div></div>
        </div>
      `
      )
      .join('');

    externalTasksZone.querySelectorAll('[data-del-ext]').forEach((btn) => {
      btn.addEventListener('click', () => api.removeExternalTask(btn.dataset.delExt));
    });
  }

  function renderApprovals() {
    if (state.approvals.length === 0) {
      approvalZone.classList.add('hidden');
      approvalZone.innerHTML = '';
      return;
    }

    approvalZone.classList.remove('hidden');
    const item = state.approvals[0];
    const isPriv = Boolean(state.settings.privacyMode);

    if (item.type === 'question') {
      if (!state.selectedOptionId && item.options.length > 0) state.selectedOptionId = item.options[0].id;
      const optsHtml = isPriv
        ? ''
        : item.options
            .map(
              (o) => `
          <div class="q-opt ${state.selectedOptionId === o.id ? 'selected' : ''}" data-opt-id="${escapeHtml(o.id)}">
            <div>
              <div class="q-opt-label">${escapeHtml(o.label)}</div>
              ${o.desc ? `<div class="q-opt-desc">${escapeHtml(o.desc)}</div>` : ''}
            </div>
            <div class="q-radio"></div>
          </div>`
            )
            .join('');

      const privJumpHtml = isPriv
        ? `<div class="privacy-jump-bar">
            <span class="privacy-jump-text">隐私模式已隐藏原始提问与选项，请先跳回原应用核对，避免盲批。</span>
            <button class="chip-btn" id="btnPrivJumpOrigin">跳回原应用</button>
          </div>`
        : '';

      approvalZone.innerHTML = `
        <div class="approval-card">
          <div class="approval-head">
            <span class="approval-tag">● 待确认 · ${escapeHtml(item.providerLabel)} 提问</span>
            <span class="muted-xs">${state.approvals.length > 1 ? `队列 ${state.approvals.length}` : '需要你处理'}</span>
          </div>
          <div class="approval-title">${isPriv ? `${escapeHtml(item.providerLabel)} 发来 1 项提问（隐私已脱敏）` : escapeHtml(item.question || item.title)}</div>
          ${privJumpHtml}
          <div class="question-opts">${optsHtml}</div>
          ${!isPriv ? `<input id="customAnswerInput" class="q-custom-input" type="text" placeholder="或自行输入补充说明..." value="${escapeHtml(state.customAnswer)}" />` : ''}
          <div class="approval-actions two-col">
            <button class="act-btn ghost" id="btnApprovalSkip">跳过</button>
            <button class="act-btn primary" id="btnApprovalConfirmQ">${isPriv ? '已在原应用核对，确认 →' : '确认发送 →'}</button>
          </div>
        </div>`;

      const jumpBtn = document.getElementById('btnPrivJumpOrigin');
      if (jumpBtn) {
        jumpBtn.addEventListener('click', async () => {
          const ok = await api.focusWindow(item.provider);
          showToast(ok ? '已跳回原应用窗口核对' : '未检测到运行中的原应用窗口');
        });
      }
      approvalZone.querySelectorAll('.q-opt').forEach((el) => {
        el.addEventListener('click', () => {
          state.selectedOptionId = el.dataset.optId;
          renderApprovals();
        });
      });
      const inp = document.getElementById('customAnswerInput');
      if (inp) inp.addEventListener('input', (e) => (state.customAnswer = e.target.value));
      document.getElementById('btnApprovalSkip').addEventListener('click', () => submitApproval(item.id, { decision: 'skip' }));
      document.getElementById('btnApprovalConfirmQ').addEventListener('click', () =>
        submitApproval(item.id, { decision: 'approve', selectedOption: state.selectedOptionId, answer: state.customAnswer })
      );
      return;
    }

    const scopes = [
      { id: 'once', title: '仅一次', desc: '下次仍需确认' },
      { id: 'session', title: '本会话', desc: '本次会话内有效' },
      { id: 'always', title: '始终允许', desc: '写入规则放行' }
    ];

    const allowBtnHtml = item.isDangerous
      ? `<button class="act-btn hold-btn" id="btnApprovalHold"><span class="hold-btn-fill" id="holdFill"></span><span class="hold-btn-label" id="holdLabel">长按 1.5s 放行</span></button>`
      : `<button class="act-btn primary" id="btnApprovalAllow">允许执行 →</button>`;

    const privBanner = isPriv
      ? `<div class="privacy-jump-bar">
          <span class="privacy-jump-text">隐私模式已隐藏原始命令与目录，请先跳回原应用核对后再批准。</span>
          <button class="chip-btn" id="btnPrivJumpOrigin">跳回原应用</button>
        </div>`
      : '';

    approvalZone.innerHTML = `
      <div class="approval-card ${item.isDangerous ? 'danger-shield' : ''}">
        <div class="approval-head">
          <span class="approval-tag">${item.isDangerous ? `${SHIELD_SVG}高危风险 · 需长按二次确认` : `● 待确认 · ${escapeHtml(item.providerLabel)} 命令审批`}</span>
          <span class="muted-xs">${state.approvals.length > 1 ? `队列 ${state.approvals.length}` : '需人工确认'}</span>
        </div>
        ${item.isDangerous ? `<div class="danger-banner">${WARN_SVG}风险提示：${isPriv ? '检测到高危操作指令，请跳回原应用核对' : escapeHtml(item.dangerReason || '涉及潜在高风险操作')}</div>` : ''}
        <div class="approval-title">${isPriv ? `${escapeHtml(item.providerLabel)} 请求执行命令（隐私已隐藏）` : escapeHtml(item.title)}</div>
        ${privBanner}
        ${!isPriv && item.command ? `<div class="approval-cmd-box">${escapeHtml(item.command)}</div>` : ''}
        ${!isPriv && item.cwd ? `<div class="approval-cwd">目录：${escapeHtml(item.cwd)}</div>` : ''}
        <div class="scope-grid">
          ${scopes
            .map(
              (sc) => `
            <button class="scope-opt ${state.selectedScope === sc.id ? 'selected' : ''}" data-scope="${sc.id}">
              <div class="scope-opt-title">${sc.title}</div>
              <div class="scope-opt-desc">${sc.desc}</div>
            </button>`
            )
            .join('')}
        </div>
        <div class="approval-actions">
          <button class="act-btn ghost" id="btnApprovalCancel">取消请求</button>
          <button class="act-btn danger" id="btnApprovalReject">拒绝</button>
          ${allowBtnHtml}
        </div>
      </div>`;

    const jumpBtn = document.getElementById('btnPrivJumpOrigin');
    if (jumpBtn) {
      jumpBtn.addEventListener('click', async () => {
        const ok = await api.focusWindow(item.provider);
        showToast(ok ? '已跳回原应用窗口核对' : '未检测到运行中的原应用窗口');
      });
    }

    approvalZone.querySelectorAll('.scope-opt').forEach((el) => {
      el.addEventListener('click', () => {
        state.selectedScope = el.dataset.scope;
        renderApprovals();
      });
    });
    document.getElementById('btnApprovalCancel').addEventListener('click', () => submitApproval(item.id, { decision: 'cancel', scope: state.selectedScope }));
    document.getElementById('btnApprovalReject').addEventListener('click', () => submitApproval(item.id, { decision: 'reject', scope: state.selectedScope }));

    if (item.isDangerous) {
      const holdBtn = document.getElementById('btnApprovalHold');
      const holdFill = document.getElementById('holdFill');
      const holdLabel = document.getElementById('holdLabel');
      let holdStart = 0;
      let holdRaf = null;
      const DURATION = 1500;

      const cancelHold = () => {
        if (holdRaf) cancelAnimationFrame(holdRaf);
        holdRaf = null;
        holdStart = 0;
        if (holdFill) holdFill.style.width = '0%';
        if (holdLabel) holdLabel.textContent = '长按 1.5s 放行';
      };

      const stepHold = () => {
        if (!holdStart) return;
        const pct = Math.min(100, ((Date.now() - holdStart) / DURATION) * 100);
        holdFill.style.width = `${pct}%`;
        holdLabel.textContent = pct >= 100 ? '已确认执行' : `按住确认 ${Math.round(pct)}%`;
        if (pct >= 100) {
          cancelHold();
          submitApproval(item.id, { decision: 'approve', scope: state.selectedScope });
          return;
        }
        holdRaf = requestAnimationFrame(stepHold);
      };

      holdBtn.addEventListener('mousedown', () => {
        holdStart = Date.now();
        holdRaf = requestAnimationFrame(stepHold);
      });
      holdBtn.addEventListener('mouseup', cancelHold);
      holdBtn.addEventListener('mouseleave', cancelHold);
    } else {
      document.getElementById('btnApprovalAllow').addEventListener('click', () => submitApproval(item.id, { decision: 'approve', scope: state.selectedScope }));
    }
  }

  async function submitApproval(id, payload) {
    if (state.settings.soundEnabled) snd.playClick();
    state.selectedScope = 'once';
    state.selectedOptionId = '';
    state.customAnswer = '';
    await api.decideApproval(id, payload);
  }

  function getVisibleSessions() {
    if (!state.snapshot) return { visible: [], filtered: [], archivedCount: 0 };
    const archivedSet = new Set(state.settings.archivedIds || []);
    const allRaw = (state.snapshot.sessions || []).filter((s) => !archivedSet.has(s.id));
    const filtered = state.sessionFilter === 'all' ? allRaw : allRaw.filter((s) => s.provider === state.sessionFilter);

    // Strict priority sort: Running/Thinking first, then Recent Completed/Aborted by updatedAt desc
    const sortedFiltered = [...filtered].sort((a, b) => {
      const rank = (s) => (s.status === 'thinking' ? 0 : s.status === 'completed' ? 1 : 2);
      const ra = rank(a);
      const rb = rank(b);
      if (ra !== rb) return ra - rb;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });

    const defaultLimit = state.approvals.length > 0 || state.selectedSessionId ? 2 : 4;
    let visible;
    if (state.showAllSessions) {
      visible = sortedFiltered.slice(0, 15);
    } else {
      visible = sortedFiltered.slice(0, defaultLimit);
      if (state.selectedSessionId && !visible.some((v) => v.id === state.selectedSessionId)) {
        const sel = sortedFiltered.find((f) => f.id === state.selectedSessionId);
        if (sel) visible = [sel, ...visible.slice(0, Math.max(0, defaultLimit - 1))];
      }
    }

    return { visible, filtered: sortedFiltered, archivedCount: archivedSet.size };
  }

  function renderSessions() {
    if (!state.snapshot) return;
    const { visible, filtered, archivedCount } = getVisibleSessions();

    btnToggleHistory.textContent = state.showAllSessions ? '收起精简' : `展开全部 (${filtered.length})`;
    btnRestoreArchived.classList.toggle('hidden', archivedCount === 0);
    btnRestoreArchived.textContent = `恢复归档 (${archivedCount})`;

    if (visible.length === 0) {
      sessionList.innerHTML = `<div class="session-card"><div class="sess-source-meta">当前无任务记录</div></div>`;
    } else {
      const isPriv = Boolean(state.settings.privacyMode);
      const inPulse = Date.now() < state.pulseUntilTs;
      sessionList.innerHTML = visible
        .map((s) => {
          const isSelected = state.selectedSessionId === s.id;
          const title = isPriv ? `${s.providerLabel} 会话任务` : s.title;
          const statusLabel = s.stalled
            ? `静默 ${s.idleMin}m`
            : s.status === 'thinking'
            ? '进行中'
            : s.status === 'aborted'
            ? '已中断'
            : '已完成';
          const statusCls = s.stalled
            ? 'st-pending'
            : s.status === 'thinking'
            ? 'st-thinking'
            : s.status === 'aborted'
            ? 'st-aborted'
            : 'st-completed';
          const provName = s.provider === 'antigravity' ? '反重力 (Antigravity)' : s.providerLabel;

          return `
            <div class="session-card ${s.status === 'thinking' ? 'thinking' : 'completed-glow'} ${isSelected ? 'selected-detail' : ''}" data-sess-id="${escapeHtml(s.id)}">
              <div class="sess-row">
                <div class="sess-avatar ${s.provider}">${BRAND_SVGS[s.provider] || ''}</div>
                <div class="sess-body">
                  <div class="sess-top">
                    <span class="sess-title" title="${escapeHtml(title)}">${escapeHtml(title)}</span>
                    <span class="status-badge ${statusCls}">${statusLabel}</span>
                  </div>
                  <div class="sess-sub-row">
                    <span class="sess-source-meta">${escapeHtml(provName)} · ${fmtRelTime(s.updatedAt)}</span>
                    <div class="sess-meta-wrap">
                      <button class="jump-btn" data-jump-prov="${escapeHtml(s.provider)}" title="跳转到原应用窗口">${JUMP_SVG}</button>
                      <button class="archive-btn" data-archive-id="${escapeHtml(s.id)}" title="归档隐藏">${ARCHIVE_SVG}</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>`;
        })
        .join('');

      sessionList.querySelectorAll('.jump-btn').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const ok = await api.focusWindow(btn.dataset.jumpProv);
          showToast(ok ? '已切换到目标窗口' : '未检测到运行中的窗口');
        });
      });

      sessionList.querySelectorAll('.archive-btn').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const id = btn.dataset.archiveId;
          const next = Array.from(new Set([...(state.settings.archivedIds || []), id]));
          if (state.selectedSessionId === id) state.selectedSessionId = null;
          state.settings = await api.saveSettings({ archivedIds: next });
          renderAll();
        });
      });

      sessionList.querySelectorAll('.session-card[data-sess-id]').forEach((el) => {
        el.addEventListener('click', () => {
          const id = el.dataset.sessId;
          state.selectedSessionId = state.selectedSessionId === id ? null : id;
          renderSessions();
          renderDetailDrawer();
        });
      });
    }

    const active = state.snapshot.activeCount || 0;
    const pend = state.approvals.length;
    const stalled = state.snapshot.stalledCount || 0;
    footerSummary.textContent = `${filtered.length} 个会话${stalled ? ` · ${stalled} 静默` : ''}${pend ? ` · ${pend} 待确认` : ''}`;
    const activePill = document.getElementById('footerActivePill');
    if (activePill) activePill.textContent = `${active} 工作中`;
  }

  function renderDetailDrawer() {
    if (!state.selectedSessionId || !state.snapshot || state.approvals.length > 0) {
      detailDrawer.classList.add('hidden');
      detailDrawer.innerHTML = '';
      return;
    }

    const sess = (state.snapshot.sessions || []).find((s) => s.id === state.selectedSessionId);
    if (!sess) {
      detailDrawer.classList.add('hidden');
      return;
    }

    detailDrawer.classList.remove('hidden');
    const isPriv = state.settings.privacyMode;
    const headerTitle = sess.status === 'thinking' ? '任务进展' : '任务详情';
    const tokStr =
      sess.provider === 'workbuddy' && sess.credits ? `${sess.credits} 积分` : `${fmtTokens(sess.tokens)} tokens`;
    const bodyHtml = isPriv
      ? '<span class="muted-label">隐私模式已开启，已隐藏任务正文、命令、路径与文件名。可点击下方按钮跳回原应用核对。</span>'
      : renderLightMarkdown(sess.detailMarkdown || sess.summary);

    detailDrawer.innerHTML = `
      <div class="drawer-head">
        <div class="drawer-title">
          ${BRAND_SVGS[sess.provider] || ''}
          <span>${headerTitle} · ${escapeHtml(sess.providerLabel)}</span>
        </div>
        <button id="btnCloseDrawer" class="icon-btn sm" title="关闭详情 (Esc)">✕</button>
      </div>
      <div class="drawer-tech-strip">
        <span class="tech-chip">模型：${escapeHtml(sess.model || '未知')}</span>
        <span class="tech-chip">消耗：${escapeHtml(tokStr)}</span>
        ${sess.contextWarn ? `<span class="tech-chip" style="color:#fbbf24">${escapeHtml(sess.contextWarn)}</span>` : ''}
      </div>
      ${sess.lastCommand && !isPriv ? `<div class="drawer-cmd">$ ${escapeHtml(sess.lastCommand)}</div>` : ''}
      <div class="drawer-body">${bodyHtml}</div>
      <div class="drawer-actions">
        <span class="drawer-cwd">${sess.cwd && !isPriv ? escapeHtml(sess.cwd) : '路径已隐藏或无本地目录'}</span>
        <div class="drawer-btns">
          <button id="btnDrawerJumpApp" class="chip-btn">跳回原应用</button>
          ${!isPriv ? '<button id="btnCopyDetail" class="chip-btn">复制结果</button>' : ''}
          ${sess.cwd && !isPriv ? '<button id="btnOpenCwd" class="chip-btn">打开目录</button>' : ''}
        </div>
      </div>`;

    document.getElementById('btnCloseDrawer').addEventListener('click', () => {
      state.selectedSessionId = null;
      renderSessions();
      renderDetailDrawer();
    });

    const drawerJump = document.getElementById('btnDrawerJumpApp');
    if (drawerJump) {
      drawerJump.addEventListener('click', async () => {
        const ok = await api.focusWindow(sess.provider);
        showToast(ok ? '已跳回原应用窗口' : '未检测到运行中的原应用窗口');
      });
    }

    const copyBtn = document.getElementById('btnCopyDetail');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(sess.detailMarkdown || sess.summary || '').then(() => showToast('已复制任务结果 ✓'));
      });
    }

    const openBtn = document.getElementById('btnOpenCwd');
    if (openBtn) openBtn.addEventListener('click', () => api.openPath(sess.cwd));
  }

  function fmtSyncTime(ts) {
    if (!ts) return '未同步';
    const d = new Date(ts);
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function renderUsage() {
    if (!state.snapshot) return;
    const src = state.usageSource;
    const isOverview = src === 'overview';
    const prov = isOverview ? null : state.snapshot.providers[src];

    const platformBadgeEl = document.getElementById('usagePlatformBadge');
    const quotaTitleEl = document.getElementById('usageQuotaTitle');
    const resetEtaEl = document.getElementById('usageResetEta');
    const pctBigEl = document.getElementById('usagePercentBig');
    const pctSubEl = document.getElementById('usagePercentSub');
    const usedTextEl = document.getElementById('usageUsedText');
    const progBarEl = document.getElementById('usageProgressBar');
    const syncRowEl = document.getElementById('usageSyncRow');
    const burnRow = document.getElementById('burnRateRow');
    const burnText = document.getElementById('burnRateText');
    const secRow = document.getElementById('secondaryQuotaRow');
    const secBar = document.getElementById('secProgressBar');
    const secText = document.getElementById('secQuotaText');
    const secResetEta = document.getElementById('secResetEta');
    const planEl = document.getElementById('usageAccountPlan');
    const extraLabelEl = document.getElementById('usageExtraLabel');
    const extraValEl = document.getElementById('usageExtraVal');
    const silverTagEl = document.getElementById('silverCardTag');
    const costTitleEl = document.getElementById('costTitle');
    const cost30El = document.getElementById('cost30dVal');
    const cost1El = document.getElementById('cost1dVal');

    secRow.classList.add('hidden');
    burnRow.classList.add('hidden');

    let stats, heatmap;
    if (isOverview) {
      if (platformBadgeEl) platformBadgeEl.textContent = '总览';
      const syncedList = [
        state.snapshot.providers.codex,
        state.snapshot.providers.workbuddy,
        state.snapshot.providers.api
      ].filter((p) => p && (p.quota.quotaState === 'live' || p.quota.quotaState === 'stale') && typeof p.quota.remainingPercent === 'number');

      quotaTitleEl.textContent = '已同步平台概览';
      resetEtaEl.textContent = `${syncedList.length} 项已同步`;
      if (syncedList.length > 0) {
        const minPct = Math.min(...syncedList.map((p) => p.quota.remainingPercent));
        pctBigEl.textContent = `${minPct}%`;
        if (pctSubEl) pctSubEl.textContent = '最低余量';
        usedTextEl.textContent = '各平台周期独立，请分平台查看';
        progBarEl.style.width = `${minPct}%`;
        progBarEl.style.background = gradientForPct(minPct);
      } else {
        pctBigEl.textContent = '--';
        if (pctSubEl) pctSubEl.textContent = '未同步';
        usedTextEl.textContent = '暂无已同步额度数据';
        progBarEl.style.width = '0%';
      }
      if (syncRowEl) syncRowEl.textContent = `最后汇总：${fmtSyncTime(state.snapshot.updatedAt)}`;
      planEl.textContent = 'AgentIsland';
      extraLabelEl.textContent = '今日最活跃';
      extraValEl.textContent = (state.snapshot.overview.mvp && state.snapshot.overview.mvp.name) || '--';
      extraValEl.className = 'acct-status-pill state-neutral';
      const procElOv = document.getElementById('usageProcVal');
      if (procElOv) {
        const onlineCount = Object.values(state.snapshot.providers || {}).filter((p) => p && p.online).length;
        procElOv.textContent = onlineCount > 0 ? `${onlineCount} 平台在线` : '全部待机';
        procElOv.classList.toggle('is-online', onlineCount > 0);
      }
      silverTagEl.textContent = 'ALL IN ONE';
      costTitleEl.textContent = '总成本估算（非账单）';
      cost30El.textContent = `$${state.snapshot.overview.cost30d.toFixed(2)}`;
      cost1El.textContent = `$${state.snapshot.overview.cost1d.toFixed(2)}`;
      stats = state.snapshot.overview;
      heatmap = state.snapshot.overview.heatmap;
    } else {
      const q = prov.quota;
      const qState = q.quotaState || 'unsynced';
      const isLocalOnly = qState === 'unsynced' && (src === 'antigravity' || src === 'claude');
      const hasPct = (qState === 'live' || qState === 'stale') && typeof q.remainingPercent === 'number';
      const stateNameMap = {
        live: q.remainingPercent === 0 ? '已耗尽' : q.remainingPercent === 100 ? '满额' : '已同步',
        stale: q.isExpired ? '已过期' : '旧缓存',
        unsynced: isLocalOnly ? '仅本地统计' : '未同步',
        disconnected: '未连接'
      };
      const stateToneMap = {
        live: q.remainingPercent === 0 ? 'state-danger' : 'state-ok',
        stale: 'state-warn',
        unsynced: 'state-neutral',
        disconnected: 'state-neutral'
      };

      if (platformBadgeEl) platformBadgeEl.textContent = prov.name || src;
      quotaTitleEl.textContent = q.periodLabel || (src === 'codex' ? '每周额度' : '额度周期');
      resetEtaEl.textContent = q.resetLabel || stateNameMap[qState];

      if (hasPct) {
        const pct = q.remainingPercent;
        const used = typeof q.usedPercent === 'number' ? q.usedPercent : Math.max(0, 100 - pct);
        pctBigEl.textContent = `${pct}%`;
        if (pctSubEl) pctSubEl.textContent = qState === 'stale' ? (q.isExpired ? '已过期' : '旧缓存') : '剩余';
        usedTextEl.textContent = `已用 ${used}%`;
        progBarEl.style.width = `${pct}%`;
        progBarEl.style.background = qState === 'stale' ? 'linear-gradient(90deg, #d97706, #f59e0b)' : gradientForPct(pct);
      } else {
        pctBigEl.textContent = stateNameMap[qState];
        if (pctSubEl) pctSubEl.textContent = '';
        usedTextEl.textContent =
          qState === 'disconnected'
            ? '未检测到本地目录或未启用'
            : isLocalOnly
            ? '官方未开放剩余百分比接口，仅统计本地 Token'
            : '无官方额度数据，不猜测百分比';
        progBarEl.style.width = '0%';
        progBarEl.style.background = 'rgba(148, 163, 184, 0.25)';
      }

      if (syncRowEl) {
        syncRowEl.textContent = isLocalOnly
          ? `本地统计更新：${fmtSyncTime(q.syncedAt || state.snapshot.updatedAt)}`
          : q.syncedAt
          ? `最后同步：${fmtSyncTime(q.syncedAt)}${qState === 'stale' ? (q.isExpired ? '（周期已过，等待重置）' : '（超 24h 未更新）') : ''}`
          : '最后同步：尚未同步到官方额度记录';
      }

      if (src === 'codex' && qState === 'live' && prov.burnRate && prov.burnRate.label) {
        burnRow.classList.remove('hidden');
        burnText.textContent = `参考估算：${prov.burnRate.label}`;
      }

      // Separate 5-hour quota row for Codex
      if (src === 'codex') {
        secRow.classList.remove('hidden');
        const secState = q.secondaryState || 'unsynced';
        const secHas = (secState === 'live' || secState === 'stale') && typeof q.secondaryRemaining === 'number';
        if (secHas) {
          secBar.style.width = `${q.secondaryRemaining}%`;
          secText.textContent = `${q.secondaryRemaining}%`;
          if (secResetEta) secResetEta.textContent = q.secondaryResetLabel || '已同步';
        } else {
          secBar.style.width = '0%';
          secText.textContent = '未同步';
          if (secResetEta) secResetEta.textContent = '当前套餐未返回 5h 窗口';
        }
      }

      planEl.textContent = q.planLabel || prov.name;
      extraLabelEl.textContent = src === 'workbuddy' ? '累计积分' : '同步状态';
      extraValEl.textContent = src === 'workbuddy' ? `${(q.creditsUsed || 0).toFixed(1)}` : stateNameMap[qState];
      extraValEl.className = `acct-status-pill ${src === 'workbuddy' ? 'state-ok' : stateToneMap[qState]}`;
      const procEl = document.getElementById('usageProcVal');
      if (procEl) {
        procEl.textContent = prov.online ? '运行中' : '待机';
        procEl.classList.toggle('is-online', Boolean(prov.online));
      }
      silverTagEl.textContent = String(prov.name || src).toUpperCase();

      if (src === 'workbuddy') {
        costTitleEl.textContent = '积分消耗（估算）';
        cost30El.textContent = `${prov.stats.cost30d.toFixed(1)} 积分`;
        cost1El.textContent = `${prov.stats.cost1d.toFixed(1)} 积分`;
      } else {
        costTitleEl.textContent = '成本估算（非账单）';
        cost30El.textContent = `$${(prov.stats.cost30d || 0).toFixed(2)}`;
        cost1El.textContent = `$${(prov.stats.cost1d || 0).toFixed(2)}`;
      }
      stats = prov.stats;
      heatmap = prov.heatmap;
    }

    document.getElementById('statTokens1d').textContent = fmtTokens(stats.tokens1d);
    document.getElementById('statTokens30d').textContent = fmtTokens(stats.tokens30d);
    document.getElementById('statTokensTotal').textContent = fmtTokens(stats.tokensTotal);

    const barChart = document.getElementById('miniBarChart');
    barChart.innerHTML = (heatmap.bars || [])
      .map((b) => `<div class="mini-bar" style="height:${Math.max(8, Math.round(b.ratio * 100))}%" title="${b.date}: ${fmtTokens(b.value)} tokens"></div>`)
      .join('');

    renderHeatmap(heatmap);

    const d = new Date(state.snapshot.updatedAt);
    document.getElementById('usageUpdatedAt').textContent = `更新于 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function renderHeatmap(heatmap) {
    const grid = document.getElementById('heatmapGrid');
    const monthsEl = document.getElementById('heatmapMonths');
    const tooltip = document.getElementById('heatmapTooltip');
    const cells = heatmap.cells || [];
    const weeks = heatmap.weeks || 28;

    if (state.heatmapMode === 'daily') {
      grid.innerHTML = cells
        .map((c) => `<div class="hm-cell ${c.level ? 'l' + c.level : ''}" data-tip="${c.date} · ${fmtTokens(c.value)} tokens"></div>`)
        .join('');
    } else {
      const weekSums = [];
      for (let w = 0; w < weeks; w++) {
        let sum = 0;
        for (let r = 0; r < 7; r++) {
          const c = cells[w * 7 + r];
          if (c) sum += c.value;
        }
        weekSums.push(sum);
      }
      let series = weekSums;
      if (state.heatmapMode === 'cumulative') {
        let acc = 0;
        series = weekSums.map((v) => (acc += v));
      }
      const maxS = Math.max(1, ...series);
      let html = '';
      for (let w = 0; w < weeks; w++) {
        const val = series[w];
        const filled = val > 0 ? Math.max(1, Math.round((val / maxS) * 7)) : 0;
        const tip = `第 ${w + 1} 周 · ${fmtTokens(val)} tokens`;
        for (let r = 0; r < 7; r++) {
          const fromBottom = 7 - r;
          const active = fromBottom <= filled;
          const lvl = active ? Math.min(4, Math.ceil((fromBottom / 7) * 4)) : 0;
          html += `<div class="hm-cell ${lvl ? 'l' + lvl : ''}" data-tip="${tip}"></div>`;
        }
      }
      grid.innerHTML = html;
    }

    // Prevent overlapping month labels (skip stub month if next month starts within 3 weeks)
    const cleanMonths = [];
    const rawMonths = (heatmap.months || []).filter((m) => m.weekIndex <= weeks - 2);
    for (let i = 0; i < rawMonths.length; i++) {
      const curr = rawMonths[i];
      const next = rawMonths[i + 1];
      if (i === 0 && next && next.weekIndex - curr.weekIndex < 3) continue;
      cleanMonths.push(curr);
    }
    monthsEl.innerHTML = cleanMonths
      .map((m) => `<span class="hm-month-label" style="left:${((m.weekIndex / weeks) * 100).toFixed(1)}%">${m.label}</span>`)
      .join('');

    grid.querySelectorAll('.hm-cell').forEach((el) => {
      el.addEventListener('mouseenter', () => (tooltip.textContent = el.dataset.tip));
    });
  }

  function renderTools() {
    // 1. Media card
    const media = state.sysStatus.media;
    const mTitle = document.getElementById('mediaTitle');
    const mArtist = document.getElementById('mediaArtist');
    const mDisc = document.getElementById('mediaDisc');
    const mToggle = document.getElementById('btnMediaToggle');
    if (media && media.title) {
      mTitle.textContent = media.title;
      mArtist.textContent = media.artist || '正在播放媒体';
      mDisc.classList.toggle('spinning', Boolean(media.playing));
      mToggle.textContent = media.playing ? '⏸' : '▶';
    } else {
      mTitle.textContent = '未检测到正在播放的音乐';
      mArtist.textContent = '播放网易云 / QQ音乐 / Spotify / 浏览器自动接管';
      mDisc.classList.remove('spinning');
      mToggle.textContent = '▶';
    }

    // 2. Drop Shelf
    const shelfEl = document.getElementById('shelfList');
    const clearBtn = document.getElementById('btnClearShelf');
    clearBtn.classList.toggle('hidden', state.shelfItems.length === 0);
    if (state.shelfItems.length === 0) {
      shelfEl.innerHTML = `<div class="shelf-empty">把截图、文档或代码文件拖到顶部灵动岛松手暂存，可随时拖出</div>`;
    } else {
      shelfEl.innerHTML = state.shelfItems
        .map(
          (it) => `
          <div class="shelf-chip" draggable="true" data-shelf-path="${escapeHtml(it.path)}" title="单击打开 · 按住可拖出到其他软件">
            <span class="shelf-ext">${escapeHtml(it.ext)}</span>
            <span class="shelf-name">${escapeHtml(it.name)}</span>
            <button class="snippet-del" data-del-shelf="${escapeHtml(it.id)}" title="移除">✕</button>
          </div>`
        )
        .join('');

      shelfEl.querySelectorAll('.shelf-chip').forEach((chip) => {
        chip.addEventListener('click', () => api.openPath(chip.dataset.shelfPath));
        chip.addEventListener('dragstart', (e) => {
          e.preventDefault();
          api.startDragFile(chip.dataset.shelfPath);
        });
      });
      shelfEl.querySelectorAll('[data-del-shelf]').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          state.shelfItems = await api.removeShelfItem(btn.dataset.delShelf);
          renderTools();
        });
      });
    }

    if (state.snapshot) {
      const ov = state.snapshot.overview || {};
      const mvp = ov.mvp || { name: 'Codex', tokens: 0 };
      document.getElementById('mvpNameVal').textContent = mvp.name;
      document.getElementById('mvpSubVal').textContent = `今日消耗 ${fmtTokens(mvp.tokens)} Tokens`;
      document.getElementById('mvpHoursBadge').textContent = `省 ~${ov.estHoursSaved || 0.5}h`;
    }

    updatePomoUI();

    // Telemetry strip (only if GPU or Network monitor enabled)
    const teleEl = document.getElementById('telemetryStrip');
    const cards = [];
    if (state.settings.gpuMonitorEnabled) {
      const g = state.sysStatus.gpu;
      cards.push(
        `<div class="tele-card"><span class="muted-xs">GPU 显存</span><span class="tele-val">${
          g ? `${(g.memUsedMB / 1024).toFixed(1)}/${(g.memTotalMB / 1024).toFixed(0)}G · ${g.tempC}°C` : '未检测到 N 卡'
        }</span></div>`
      );
    }
    if (state.settings.networkMonitorEnabled) {
      const n = state.sysStatus.net;
      cards.push(
        `<div class="tele-card"><span class="muted-xs">AI 线路</span><span class="tele-val" style="color:${
          n && n.ok ? 'var(--accent-green)' : 'var(--accent-red)'
        }">${n ? (n.ok ? `正常 · ${n.latencyMs}ms` : n.label) : '检测中...'}</span></div>`
      );
    }
    teleEl.classList.toggle('hidden', cards.length === 0);
    teleEl.innerHTML = cards.join('');

    // Quick prompt snippets
    const listEl = document.getElementById('snippetList');
    const snips = state.settings.snippets || [];
    listEl.innerHTML = snips
      .map(
        (txt, idx) => `
        <div class="snippet-item" data-snip-idx="${idx}">
          <span class="snippet-text">${escapeHtml(txt)}</span>
          <button class="snippet-del" data-del-snip="${idx}" title="删除">✕</button>
        </div>`
      )
      .join('');

    listEl.querySelectorAll('.snippet-item').forEach((el) => {
      el.addEventListener('click', () => {
        const txt = snips[Number(el.dataset.snipIdx)];
        if (txt) {
          navigator.clipboard.writeText(txt).then(() => {
            if (state.settings.soundEnabled) snd.playClick();
            showToast('提示词已复制到剪贴板 ✓');
          });
        }
      });
    });

    listEl.querySelectorAll('.snippet-del').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.delSnip);
        const next = snips.filter((_, i) => i !== idx);
        state.settings = await api.saveSettings({ snippets: next });
        renderTools();
      });
    });
  }

  function generateSimpleReportDataUrl(snap) {
    const cv = document.createElement('canvas');
    cv.width = 720;
    cv.height = 380;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#0b0d12';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, cv.width - 36, cv.height - 36);
    ctx.fillStyle = '#f3f5fa';
    ctx.font = 'bold 26px "Segoe UI", sans-serif';
    ctx.fillText('AgentIsland · 今日 AI 用量简报', 44, 72);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px "Segoe UI", sans-serif';
    ctx.fillText(`统计时间：${new Date().toLocaleString()}（估算数据，非官方账单）`, 44, 104);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 34px "Segoe UI", sans-serif';
    ctx.fillText(`近 1 天 Tokens：${fmtTokens(snap.overview.tokens1d)}`, 44, 178);
    ctx.fillStyle = '#34d399';
    ctx.fillText(`30 天累计：${fmtTokens(snap.overview.tokens30d)}`, 44, 232);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '18px "Segoe UI", sans-serif';
    ctx.fillText(`今日最活跃：${(snap.overview.mvp && snap.overview.mvp.name) || '--'} · 估算总成本 $${(snap.overview.cost30d || 0).toFixed(2)}`, 44, 296);
    return cv.toDataURL('image/png');
  }

  async function exportDailyReport() {
    if (!state.snapshot) return;
    const dataUrl = generateSimpleReportDataUrl(state.snapshot);
    const saved = await api.saveReportPng(dataUrl);
    if (state.settings.soundEnabled) snd.playComplete();
    showToast(saved ? '战报图已保存到桌面 ✓' : '保存失败');
  }

  async function refreshSystemStatus() {
    try {
      state.sysStatus = await api.getSystemStatus();
      const rf = document.getElementById('resourceFoot');
      if (rf && state.sysStatus.resource) {
        rf.textContent = `当前开销：内存 ${state.sysStatus.resource.memoryMB} MB · CPU ${state.sysStatus.resource.cpuPercent}%`;
      }
      renderCollapsed();
      if (state.activeTab === 'tools') renderTools();
    } catch {}
  }

  function buildEffectGrid() {}

  async function populateDisplays() {
    const sel = document.getElementById('optDisplayIndex');
    if (!sel) return;
    const list = await api.getDisplays();
    sel.innerHTML = list.map((d) => `<option value="${d.index}">${escapeHtml(d.label)}</option>`).join('');
    sel.value = String(state.settings.displayIndex || 0);
  }

  // ==================== EVENT BINDINGS ====================
  document.querySelectorAll('.seg-btn').forEach((b) => b.addEventListener('click', () => setActiveTab(b.dataset.tab)));
  document.querySelectorAll('.f-pill').forEach((b) => {
    b.addEventListener('click', () => {
      state.sessionFilter = b.dataset.filter;
      document.querySelectorAll('.f-pill').forEach((x) => x.classList.toggle('active', x === b));
      renderSessions();
    });
  });
  document.querySelectorAll('.source-pill').forEach((b) => {
    b.addEventListener('click', () => {
      state.usageSource = b.dataset.source;
      document.querySelectorAll('.source-pill').forEach((x) => x.classList.toggle('active', x === b));
      renderUsage();
    });
  });
  document.querySelectorAll('.hm-btn').forEach((b) => {
    b.addEventListener('click', () => {
      state.heatmapMode = b.dataset.mode;
      document.querySelectorAll('.hm-btn').forEach((x) => x.classList.toggle('active', x === b));
      renderUsage();
    });
  });

  btnToggleHistory.addEventListener('click', () => {
    state.showAllSessions = !state.showAllSessions;
    renderSessions();
  });
  btnRestoreArchived.addEventListener('click', async () => {
    state.settings = await api.saveSettings({ archivedIds: [] });
    renderAll();
  });
  btnSoundQuick.addEventListener('click', async () => {
    state.settings = await api.saveSettings({ soundEnabled: !state.settings.soundEnabled });
    applySettings();
    if (state.settings.soundEnabled) snd.playClick();
  });
  btnPrivacy.addEventListener('click', async () => {
    state.settings = await api.saveSettings({ privacyMode: !state.settings.privacyMode });
    applySettings();
    renderAll();
  });
  btnPin.addEventListener('click', async () => {
    state.settings = await api.saveSettings({ pinned: !state.settings.pinned });
    applySettings();
  });
  btnCollapse.addEventListener('click', async () => {
    if (state.settings.pinned) {
      state.settings = await api.saveSettings({ pinned: false });
      applySettings();
    }
    setExpanded(false);
  });
  btnRefresh.addEventListener('click', async () => {
    state.snapshot = await api.refreshNow();
    renderAll();
    showToast('数据已刷新 ✓');
  });

  document.getElementById('btnDemoCmd').addEventListener('click', () => api.triggerDemoApproval('command'));
  document.getElementById('btnDemoDanger').addEventListener('click', () => api.triggerDemoApproval('danger'));
  document.getElementById('btnDemoAsk').addEventListener('click', () => api.triggerDemoApproval('question'));
  document.getElementById('btnQuickReport').addEventListener('click', exportDailyReport);
  document.getElementById('btnExportReport').addEventListener('click', exportDailyReport);
  document.getElementById('btnPomoToggle').addEventListener('click', togglePomo);
  document.getElementById('btnPomoReset').addEventListener('click', resetPomo);

  const addSnippet = async () => {
    const inp = document.getElementById('newSnippetInput');
    const val = (inp.value || '').trim();
    if (!val) return;
    const next = [val, ...(state.settings.snippets || [])].slice(0, 12);
    inp.value = '';
    state.settings = await api.saveSettings({ snippets: next });
    renderTools();
    showToast('已添加到快捷提示词 ✓');
  };
  document.getElementById('btnAddSnippet').addEventListener('click', addSnippet);
  document.getElementById('newSnippetInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addSnippet();
  });

  // Theme, orb, opacity, export/import
  document.querySelectorAll('.theme-opt').forEach((b) => {
    b.addEventListener('click', async () => {
      state.settings = await api.saveSettings({ theme: b.dataset.theme });
      applySettings();
    });
  });
  document.querySelectorAll('#orbStylePicker .mini-seg-btn').forEach((b) => {
    b.addEventListener('click', async () => {
      state.settings = await api.saveSettings({ orbStyle: b.dataset.orb });
      applySettings();
    });
  });
  document.querySelectorAll('#topBarModePicker .mini-seg-btn').forEach((b) => {
    b.addEventListener('click', async () => {
      state.settings = await api.saveSettings({ topBarMode: b.dataset.barmode });
      applySettings();
      const labels = { 'pet-only': '只留活人小人跑道', clock: '时间 + 活人小人', 'auto-hide': '自动隐藏顶栏（双环胶囊常驻）', full: '完整微组件栏' };
      showToast(`顶栏已切换：${labels[b.dataset.barmode] || b.dataset.barmode}`);
    });
  });
  document.getElementById('optGlassOpacity').addEventListener('input', async (e) => {
    const val = Number(e.target.value) || 93;
    state.settings.glassOpacity = val;
    document.getElementById('opacityValLabel').textContent = `${val}%`;
    applyGlassOpacity();
  });
  document.getElementById('optGlassOpacity').addEventListener('change', async (e) => {
    state.settings = await api.saveSettings({ glassOpacity: Number(e.target.value) || 93 });
  });

  document.getElementById('btnExportTheme').addEventListener('click', () => {
    const code = JSON.stringify({
      theme: state.settings.theme,
      cardEffect: state.settings.cardEffect,
      orbStyle: state.settings.orbStyle,
      glassOpacity: state.settings.glassOpacity
    });
    navigator.clipboard.writeText(code).then(() => showToast('配色码已复制，可分享到评论区 ✓'));
  });
  document.getElementById('btnImportTheme').addEventListener('click', async () => {
    try {
      const txt = await navigator.clipboard.readText();
      const parsed = JSON.parse(txt);
      const patch = {};
      if (['black', 'white', 'vivid', 'obsidian-neon', 'frost-white', 'nebula-liquid'].includes(parsed.theme)) patch.theme = parsed.theme;
      if (typeof parsed.glassOpacity === 'number') patch.glassOpacity = Math.max(80, Math.min(99, parsed.glassOpacity));
      if (Object.keys(patch).length === 0) throw new Error('empty');
      state.settings = await api.saveSettings(patch);
      applySettings();
      showToast('已导入剪贴板配色方案 ✓');
    } catch {
      showToast('剪贴板里没有有效的配色码');
    }
  });

  // Media controls
  const doMedia = async (action) => {
    const m = await api.controlMedia(action);
    state.sysStatus.media = m;
    renderCollapsed();
    if (state.activeTab === 'tools') renderTools();
  };
  document.getElementById('btnMediaPrev').addEventListener('click', () => doMedia('prev'));
  document.getElementById('btnMediaToggle').addEventListener('click', () => doMedia('toggle'));
  document.getElementById('btnMediaNext').addEventListener('click', () => doMedia('next'));
  document.getElementById('miniPrev').addEventListener('click', (e) => { e.stopPropagation(); doMedia('prev'); });
  document.getElementById('miniToggle').addEventListener('click', (e) => { e.stopPropagation(); doMedia('toggle'); });
  document.getElementById('miniNext').addEventListener('click', (e) => { e.stopPropagation(); doMedia('next'); });

  // Drop Shelf drag-and-drop onto island
  let dragDepth = 0;
  island.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragDepth++;
    dropOverlay.classList.remove('hidden');
  });
  island.addEventListener('dragover', (e) => {
    e.preventDefault();
  });
  island.addEventListener('dragleave', (e) => {
    e.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dropOverlay.classList.add('hidden');
  });
  island.addEventListener('drop', async (e) => {
    e.preventDefault();
    dragDepth = 0;
    dropOverlay.classList.add('hidden');
    const files = Array.from(e.dataTransfer && e.dataTransfer.files ? e.dataTransfer.files : []);
    const paths = files.map((f) => api.getPathForFile(f)).filter(Boolean);
    if (paths.length > 0) {
      state.shelfItems = await api.addShelfPaths(paths);
      setActiveTab('tools');
      setExpanded(true);
      if (state.settings.soundEnabled) snd.playClick();
      showToast(`已存入 ${paths.length} 个文件到暂存架 ✓`);
    }
  });
  document.getElementById('btnClearShelf').addEventListener('click', async () => {
    state.shelfItems = await api.clearShelf();
    renderTools();
  });

  // 3D Tilt & Click to open Fig 2 Reset Card Modal
  const silverCard = document.getElementById('silverCard');
  const resetModal = document.getElementById('resetModal');
  let demoResetLeft = 2;

  function openResetModal() {
    if (!resetModal) return;
    const src = state.usageSource === 'overview' ? 'codex' : state.usageSource;
    const prov = state.snapshot && state.snapshot.providers[src];
    document.getElementById('resetModalTitle').textContent = `${(prov && prov.name) || 'Codex'} · 额度重置`;
    document.getElementById('resetCardLogo').innerHTML = BRAND_SVGS[src] || BRAND_SVGS.codex;
    document.getElementById('resetCountTitle').textContent = `额度重置 ${demoResetLeft} 次`;
    document.getElementById('resetAvailPct').textContent = `${(prov && prov.quota.remainingPercent) ?? 21}%`;
    const subHint = document.getElementById('resetSubHint');
    if (subHint) subHint.textContent = `重置后剩余 ${Math.max(0, demoResetLeft - 1)} 次`;
    const updEl = document.getElementById('resetUpdatedAt');
    if (updEl) {
      const d = new Date();
      updEl.textContent = `更新于 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    document.getElementById('resetSilverBig').classList.remove('dissolving');
    document.getElementById('resetActionPrimary').classList.remove('hidden');
    document.getElementById('resetConfirmBar').classList.add('hidden');
    resetModal.classList.remove('hidden');
  }

  if (silverCard) {
    silverCard.style.cursor = 'default';
    silverCard.title = '账户标识卡（重置卡动画演示已移至「设置 → 虚拟演示区」）';
  }
  const btnDemoResetCard = document.getElementById('btnDemoResetCard');
  if (btnDemoResetCard) {
    btnDemoResetCard.addEventListener('click', () => {
      setExpanded(true);
      openResetModal();
    });
  }
  const btnSwitchToFocus = document.getElementById('btnSwitchToFocus');
  if (btnSwitchToFocus) {
    btnSwitchToFocus.addEventListener('click', async () => {
      state.settings = await api.saveSettings({ topBarMode: 'focus', hoverExpand: false });
      applySettings();
      showToast('已切换为「专注」状态岛（可在设置随时切回原模式）');
    });
  }
  const btnGoUsage = document.getElementById('btnGoUsage');
  if (btnGoUsage) {
    btnGoUsage.addEventListener('click', () => setActiveTab('usage'));
  }

  // Layered Escape handling: Modal -> Detail Drawer -> Draft Guard -> Collapse Island
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !state.expanded) return;
    if (resetModal && !resetModal.classList.contains('hidden')) {
      resetModal.classList.add('hidden');
      showToast('已关闭演示弹窗');
      return;
    }
    if (state.selectedSessionId) {
      state.selectedSessionId = null;
      renderSessions();
      renderDetailDrawer();
      showToast('已关闭任务详情');
      return;
    }
    const snippetInput = document.getElementById('newSnippetInput');
    const hasDraft = Boolean(
      (state.customAnswer && state.customAnswer.trim()) ||
      (snippetInput && snippetInput.value && snippetInput.value.trim())
    );
    if (hasDraft) {
      const now = Date.now();
      if (now - state.escConfirmTs > 2500) {
        state.escConfirmTs = now;
        showToast('检测到正在填写的内容，再按一次 Esc 确认收起（内容将保留）');
        return;
      }
      state.escConfirmTs = 0;
    }
    setExpanded(false, true);
  });

  document.getElementById('btnResetBack').addEventListener('click', () => resetModal.classList.add('hidden'));
  const btnResetModalRefresh = document.getElementById('btnResetModalRefresh');
  if (btnResetModalRefresh) {
    btnResetModalRefresh.addEventListener('click', async () => {
      state.snapshot = await api.refreshNow();
      renderAll();
      openResetModal();
      showToast('额度已刷新 ✓');
    });
  }
  const btnResetModalSettings = document.getElementById('btnResetModalSettings');
  if (btnResetModalSettings) {
    btnResetModalSettings.addEventListener('click', () => {
      resetModal.classList.add('hidden');
      setActiveTab('settings');
    });
  }
  const btnFooterSettings = document.getElementById('btnFooterSettings');
  if (btnFooterSettings) {
    btnFooterSettings.addEventListener('click', () => setActiveTab('settings'));
  }
  document.getElementById('btnTriggerReset').addEventListener('click', () => {
    document.getElementById('resetActionPrimary').classList.add('hidden');
    document.getElementById('resetConfirmBar').classList.remove('hidden');
  });
  document.getElementById('btnResetCancel').addEventListener('click', () => {
    document.getElementById('resetConfirmBar').classList.add('hidden');
    document.getElementById('resetActionPrimary').classList.remove('hidden');
  });
  document.getElementById('btnResetConfirm').addEventListener('click', () => {
    if (demoResetLeft <= 0) return showToast('演示重置卡已用完');
    demoResetLeft -= 1;
    if (state.settings.soundEnabled) snd.playComplete();
    document.getElementById('resetCountTitle').textContent = `额度重置 ${demoResetLeft} 次`;
    document.getElementById('resetConfirmBar').classList.add('hidden');
    document.getElementById('resetActionPrimary').classList.remove('hidden');
    showToast('演示重置完成 ✓');
  });

  // Switches
  const bindSwitch = (id, key, after) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', async (e) => {
      state.settings = await api.saveSettings({ [key]: e.target.checked });
      applySettings();
      if (after) after();
    });
  };
  bindSwitch('optHoverExpand', 'hoverExpand');
  bindSwitch('optQuotaPill', 'showQuotaPill');
  bindSwitch('optFullscreenShield', 'fullscreenShieldEnabled');
  bindSwitch('optMediaControl', 'mediaControlEnabled', refreshSystemStatus);
  bindSwitch('optSound', 'soundEnabled');
  bindSwitch('optWatchdog', 'watchdogEnabled');
  bindSwitch('optAutoLaunch', 'autoLaunch');
  bindSwitch('optGpuMonitor', 'gpuMonitorEnabled', refreshSystemStatus);
  bindSwitch('optNetMonitor', 'networkMonitorEnabled', refreshSystemStatus);
  bindSwitch('optWebhook', 'webhookEnabled');

  document.getElementById('optLowThreshold').addEventListener('change', async (e) => {
    state.settings = await api.saveSettings({ lowQuotaThreshold: Number(e.target.value) || 0 });
    renderCollapsed();
  });
  document.getElementById('optCountdownLabel').addEventListener('change', async (e) => {
    state.settings = await api.saveSettings({ countdownLabel: (e.target.value || '放假').trim() });
    updateCountdownWidget();
  });
  document.getElementById('optCountdownDate').addEventListener('change', async (e) => {
    state.settings = await api.saveSettings({ countdownDate: e.target.value || '2027-01-01' });
    updateCountdownWidget();
  });
  document.getElementById('optDisplayIndex').addEventListener('change', async (e) => {
    state.settings = await api.saveSettings({ displayIndex: Number(e.target.value) || 0 });
  });

  document.getElementById('btnSaveWebhook').addEventListener('click', async () => {
    const url = (document.getElementById('webhookUrlInput').value || '').trim();
    state.settings = await api.saveSettings({ webhookUrl: url });
    showToast('远程推送地址已保存 ✓');
  });
  document.getElementById('btnTestWebhook').addEventListener('click', async () => {
    const url = (document.getElementById('webhookUrlInput').value || '').trim();
    if (!url) return showToast('请先填写 Webhook 地址');
    await api.testWebhook(url);
    showToast('已发送测试推送，请查看手机');
  });

  // Custom API config
  document.getElementById('optApiEnabled').addEventListener('change', async (e) => {
    state.settings = await api.saveSettings({ customApi: { enabled: e.target.checked } });
    applySettings();
  });
  document.getElementById('apiPreset').addEventListener('change', (e) => {
    const preset = e.target.value;
    const nm = document.getElementById('apiName');
    const ep = document.getElementById('apiEndpoint');
    if (preset === 'deepseek') nm.value = 'DeepSeek';
    else if (preset === 'openrouter') nm.value = 'OpenRouter';
    ep.classList.toggle('hidden', preset !== 'custom');
  });
  document.getElementById('btnSaveApiConfig').addEventListener('click', async () => {
    const patch = {
      enabled: true,
      preset: document.getElementById('apiPreset').value,
      name: (document.getElementById('apiName').value || 'API').trim(),
      endpoint: (document.getElementById('apiEndpoint').value || '').trim(),
      budget: Number(document.getElementById('apiBudget').value) || 50
    };
    const keyVal = (document.getElementById('apiKey').value || '').trim();
    if (keyVal) patch.apiKey = keyVal;
    state.settings = await api.saveSettings({ customApi: patch });
    applySettings();
    showToast('API 余额配置已保存并同步 ✓');
  });

  document.getElementById('btnCopyApi').addEventListener('click', () => {
    const cmd = `Invoke-RestMethod -Method Post -Uri http://127.0.0.1:${state.approvalPort}/approvals -ContentType 'application/json' -Body '{"type":"command","provider":"codex","title":"部署前确认","command":"npm run build","cwd":"D:\\\\Projects","wait":true}'`;
    navigator.clipboard.writeText(cmd).then(() => showToast('已复制审批测试命令 ✓'));
  });
  document.getElementById('btnCopyTaskApi').addEventListener('click', () => {
    const cmd = `Invoke-RestMethod -Method Post -Uri http://127.0.0.1:${state.approvalPort}/tasks -ContentType 'application/json' -Body '{"id":"build-1","title":"打包构建项目","detail":"正在编译前端资源...","progress":68,"status":"running"}'`;
    navigator.clipboard.writeText(cmd).then(() => showToast('已复制进度条测试命令 ✓'));
  });
  document.getElementById('btnQuitApp').addEventListener('click', () => api.quitApp());

  // ==================== IPC SUBSCRIPTIONS ====================
  api.onSnapshot((snap) => {
    const prev = state.prevActiveCount;
    const curr = snap ? snap.activeCount || 0 : 0;
    if (curr > 0) state.lastActivityTs = Date.now();
    if (prev > 0 && curr < prev) {
      state.happyUntilTs = Date.now() + 6500;
      state.lastActivityTs = Date.now();
      if (state.settings.soundEnabled) snd.playComplete();
    }
    state.prevActiveCount = curr;
    state.snapshot = snap;
    renderAll();
  });

  api.onApprovals(({ pending, newlyAdded, port }) => {
    state.approvals = pending || [];
    if (port) updateApiPortUI(port);
    if (newlyAdded) {
      if (state.settings.soundEnabled) {
        if (newlyAdded.isDangerous) snd.playDanger();
        else snd.playApproval();
      }
      setActiveTab('tasks');
      setExpanded(true);
    }
    renderAll();
  });

  api.onExternalTasks((tasks) => {
    state.externalTasks = tasks || [];
    renderAll();
  });

  api.onSettingsChanged((s) => {
    state.settings = s;
    applySettings();
    renderAll();
  });

  if (api.onWindowVisibility) {
    api.onWindowVisibility((payload) => {
      state.windowVisible = Boolean(payload && payload.visible);
      ensureAnimLoop();
    });
  }

  api.onCommand((cmd) => {
    if (!cmd) return;
    if (cmd.action === 'toggle-expand') setExpanded(!state.expanded);
    else if (cmd.action === 'expand') setExpanded(true);
    else if (cmd.action === 'open-usage') {
      setActiveTab('usage');
      setExpanded(true);
    } else if (cmd.action === 'open-tools') {
      setActiveTab('tools');
      setExpanded(true);
    } else if (cmd.action === 'open-settings') {
      setActiveTab('settings');
      setExpanded(true);
    } else if (cmd.action === 'open-reset-modal') {
      setExpanded(true);
      openResetModal();
    } else if (cmd.action === 'preview-theme' && cmd.theme) {
      state.settings.theme = cmd.theme;
      applySettings();
    } else if (cmd.action === 'preview-effect' && cmd.effect) {
      state.settings.cardEffect = cmd.effect;
      applySettings();
      renderSessions();
    }
  });

  function updateApiPortUI(port) {
    state.approvalPort = port;
    const badge = document.getElementById('apiPortBadge');
    const snip = document.getElementById('apiSnippet');
    if (badge) badge.textContent = `127.0.0.1:${port}`;
    if (snip) snip.textContent = `POST /approvals · POST /tasks (127.0.0.1:${port})`;
  }

  // ==================== BOOTSTRAP ====================
  async function init() {
    state.settings = await api.getSettings();
    if (api.readCodexConfig) {
      const realCodex = await api.readCodexConfig();
      if (realCodex) {
        if (realCodex.model) {
          state.settings.aiModels = Object.assign({ codex: realCodex.model }, state.settings.aiModels || {}, { codex: realCodex.model });
        }
        if (realCodex.reasoningEffort && CODEX_EFFORT_TO_TIER[realCodex.reasoningEffort]) {
          state.settings.aiEfforts = Object.assign({ codex: CODEX_EFFORT_TO_TIER[realCodex.reasoningEffort] }, state.settings.aiEfforts || {}, { codex: CODEX_EFFORT_TO_TIER[realCodex.reasoningEffort] });
        }
      }
    }
    buildEffectGrid();
    applySettings();
    await populateDisplays();

    const appr = await api.getApprovals();
    state.approvals = appr.pending || [];
    if (appr.port) updateApiPortUI(appr.port);

    state.externalTasks = (await api.getExternalTasks()) || [];
    state.shelfItems = (await api.getShelfItems()) || [];
    state.snapshot = await api.getSnapshot();
    state.prevActiveCount = state.snapshot ? state.snapshot.activeCount || 0 : 0;
    renderAll();

    if (api.getShortcutStatus) {
      const sc = await api.getShortcutStatus();
      if (sc) {
        const hintEl = document.querySelector('.hotkey-hint');
        if (hintEl) {
          hintEl.textContent = sc.key || '未绑定';
          hintEl.title = sc.message || '';
        }
        const noteEl = document.getElementById('shortcutStatusNote');
        if (noteEl) {
          noteEl.textContent = `快捷键状态：${sc.message}`;
          if (sc.conflict) noteEl.style.color = '#fbbf24';
        }
      }
    }

    refreshSystemStatus();
    setInterval(refreshSystemStatus, 6000);
  }

  init();
})();
