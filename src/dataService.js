const { execFileSync } = require('child_process');
const { buildHeatmap, mergeDailyMaps } = require('./adapters/utils');

const codexAdapter = require('./adapters/codex');
const antigravityAdapter = require('./adapters/antigravity');
const workbuddyAdapter = require('./adapters/workbuddy');
const claudeAdapter = require('./adapters/claudeCode');
const customApiAdapter = require('./adapters/customApi');

let cachedProcs = { ts: 0, online: { codex: false, antigravity: false, workbuddy: false, claude: false } };

function detectOnlineProcesses() {
  if (Date.now() - cachedProcs.ts < 8000) return cachedProcs.online;
  const online = { codex: false, antigravity: false, workbuddy: false, claude: false };
  try {
    const out = execFileSync('tasklist', ['/FO', 'CSV', '/NH'], {
      encoding: 'utf8',
      timeout: 2000,
      windowsHide: true
    });
    const lower = out.toLowerCase();
    online.codex = lower.includes('codex');
    online.antigravity = lower.includes('antigravity');
    online.workbuddy = lower.includes('workbuddy') || lower.includes('wkbuddy');
    online.claude = lower.includes('claude');
  } catch {}
  cachedProcs = { ts: Date.now(), online };
  return online;
}

function computeBurnRate(codex) {
  const rem = codex.quota.remainingPercent;
  const used = codex.quota.usedPercent;
  if (rem === null || rem === undefined || used === null) {
    return { label: '余量待同步', hoursLeft: null };
  }
  if (rem <= 0) return { label: '已耗尽，等待重置', hoursLeft: 0 };

  const t1d = codex.stats.tokens1d || 0;
  const t30d = codex.stats.tokens30d || 0;
  if (t1d <= 0) return { label: '今日暂未消耗，余量充裕', hoursLeft: null };

  // Estimate daily quota percent burned based on recent share of used quota
  const estDailyPct = Math.max(4, Math.min(85, used * (t1d / Math.max(t1d, t30d * 0.25))));
  const hoursLeft = Number(((rem / estDailyPct) * 24).toFixed(1));
  if (hoursLeft >= 48) {
    return { label: `按今日强度约 ${(hoursLeft / 24).toFixed(1)} 天见底`, hoursLeft };
  }
  return { label: `按今日强度约 ${hoursLeft} 小时见底`, hoursLeft };
}

function collectSnapshot(settings = {}) {
  const codex = codexAdapter.collect();
  const antigravity = antigravityAdapter.collect();
  const workbuddy = workbuddyAdapter.collect();
  const claude = claudeAdapter.collect();
  const apiProv = customApiAdapter.collect(settings.customApi);
  const online = detectOnlineProcesses();

  codex.online = online.codex;
  antigravity.online = online.antigravity;
  workbuddy.online = online.workbuddy;
  claude.online = online.claude;

  codex.burnRate = computeBurnRate(codex);

  const stallEnabled = settings.watchdogEnabled !== false;
  const stallMins = Math.max(1, Number(settings.watchdogMinutes) || 5);
  const now = Date.now();

  const allDaily = mergeDailyMaps(codex.dailyMap, antigravity.dailyMap, workbuddy.dailyMap, claude.dailyMap);
  const allSessions = [
    ...codex.sessions,
    ...antigravity.sessions,
    ...workbuddy.sessions,
    ...claude.sessions
  ]
    .map((s) => {
      const idleMin = Math.floor(Math.max(0, now - (s.updatedAt || now)) / 60000);
      const stalled = Boolean(stallEnabled && s.status === 'thinking' && idleMin >= stallMins);
      let contextWarn = '';
      if (s.provider === 'workbuddy' && s.model && s.model.includes('%')) {
        const m = s.model.match(/(\d+)%/);
        if (m && Number(m[1]) >= 75) contextWarn = `上下文已用 ${m[1]}%，建议适时开新会话`;
      } else if (s.provider === 'codex' && s.tokens >= 200_000_000) {
        contextWarn = '超长上下文会话，注意降智风险';
      }
      return { ...s, idleMin, stalled, contextWarn };
    })
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 48);

  const activeSessions = allSessions.filter((s) => s.status === 'thinking');
  const stalledSessions = allSessions.filter((s) => s.stalled);

  // Today's MVP & estimated saved hours
  const candidates = [
    { name: 'Codex', tokens: codex.stats.tokens1d },
    { name: 'Antigravity', tokens: antigravity.stats.tokens1d },
    { name: 'WorkBuddy', tokens: workbuddy.stats.tokens1d },
    { name: 'Claude Code', tokens: claude.stats.tokens1d }
  ].sort((a, b) => b.tokens - a.tokens);

  const tokens1dTotal =
    codex.stats.tokens1d + antigravity.stats.tokens1d + workbuddy.stats.tokens1d + claude.stats.tokens1d;
  const estHoursSaved = Number(Math.min(18, Math.max(0.5, tokens1dTotal / 25_000_000 + activeSessions.length * 0.4)).toFixed(1));

  return {
    updatedAt: now,
    providers: {
      codex: { ...codex, heatmap: buildHeatmap(codex.dailyMap) },
      antigravity: { ...antigravity, heatmap: buildHeatmap(antigravity.dailyMap) },
      workbuddy: { ...workbuddy, heatmap: buildHeatmap(workbuddy.dailyMap) },
      claude: { ...claude, heatmap: buildHeatmap(claude.dailyMap) },
      api: { ...apiProv, heatmap: buildHeatmap(apiProv.dailyMap) }
    },
    overview: {
      tokens1d: tokens1dTotal,
      tokens30d:
        codex.stats.tokens30d + antigravity.stats.tokens30d + workbuddy.stats.tokens30d + claude.stats.tokens30d,
      tokensTotal:
        codex.stats.tokensTotal +
        antigravity.stats.tokensTotal +
        workbuddy.stats.tokensTotal +
        claude.stats.tokensTotal,
      cost30d: codex.stats.cost30d + antigravity.stats.cost30d + claude.stats.cost30d,
      cost1d: codex.stats.cost1d + antigravity.stats.cost1d + claude.stats.cost1d,
      mvp: candidates[0] && candidates[0].tokens > 0 ? candidates[0] : { name: 'AgentIsland', tokens: 0 },
      estHoursSaved,
      burnRate: codex.burnRate,
      heatmap: buildHeatmap(allDaily)
    },
    sessions: allSessions,
    activeCount: activeSessions.length,
    stalledCount: stalledSessions.length
  };
}

module.exports = { collectSnapshot };
