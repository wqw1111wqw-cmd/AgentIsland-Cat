const fs = require('fs');
const path = require('path');
const os = require('os');
const {
  DatabaseSync,
  cleanCwd,
  cleanTitle,
  dayKey,
  formatResetEta,
  formatShortReset,
  walkFiles
} = require('./utils');

const CODEX_DIR = path.join(os.homedir(), '.codex');
const jsonlCache = new Map();

function extractCommandFromToolPayload(payload) {
  if (!payload) return '';
  try {
    const rawArgs = payload.arguments || payload.input || '';
    if (typeof rawArgs === 'string') {
      const parsed = JSON.parse(rawArgs);
      if (parsed.cmd) return String(parsed.cmd);
      if (parsed.command) return Array.isArray(parsed.command) ? parsed.command.join(' ') : String(parsed.command);
      if (parsed.CommandLine) return String(parsed.CommandLine);
    } else if (rawArgs && typeof rawArgs === 'object') {
      if (rawArgs.cmd) return String(rawArgs.cmd);
      if (rawArgs.command) return Array.isArray(rawArgs.command) ? rawArgs.command.join(' ') : String(rawArgs.command);
    }
  } catch {
    if (typeof payload.input === 'string' && payload.input.length < 220) {
      return payload.input.trim();
    }
  }
  return payload.name ? `${payload.name}()` : '';
}

function parseCodexJsonl(fileInfo) {
  const cached = jsonlCache.get(fileInfo.path);
  if (cached && cached.mtimeMs === fileInfo.mtimeMs && cached.size === fileInfo.size) {
    const p = cached.parsed;
    const isRecent = Date.now() - p.mtimeMs < 45000;
    let status = 'completed';
    if (p.lastEventType === 'turn_aborted') status = 'aborted';
    else if (isRecent && p.lastEventType !== 'task_complete') status = 'thinking';
    return { ...p, status };
  }

  let content = '';
  try {
    content = fs.readFileSync(fileInfo.path, 'utf8');
  } catch {
    return null;
  }

  const lines = content.split('\n');
  let sessionId = null;
  let cwd = '';
  let model = '';
  let rateLimits = null;
  let rateTimestamp = 0;
  let totalTokens = 0;
  let inputTokens = 0;
  let cachedInputTokens = 0;
  let outputTokens = 0;
  let lastEventType = '';
  let lastSummary = '';
  let lastFullReply = '';
  let lastCommand = '';
  let firstUserMsg = '';
  const dailyTokens = new Map();
  let prevTotal = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }

    const ts = obj.timestamp ? Date.parse(obj.timestamp) : fileInfo.mtimeMs;
    const validTs = Number.isFinite(ts) ? ts : fileInfo.mtimeMs;

    if (obj.type === 'session_meta' && obj.payload) {
      sessionId = obj.payload.id || sessionId;
      cwd = obj.payload.cwd || cwd;
      if (obj.payload.model) model = obj.payload.model;
    } else if (obj.type === 'turn_context' && obj.payload) {
      if (obj.payload.model) model = obj.payload.model;
    } else if (obj.type === 'event_msg' && obj.payload) {
      const pt = obj.payload.type;
      if (pt === 'task_started' || pt === 'task_complete' || pt === 'turn_aborted') {
        lastEventType = pt;
      }
      if (pt === 'token_count') {
        if (obj.payload.rate_limits && obj.payload.rate_limits.primary) {
          rateLimits = obj.payload.rate_limits;
          rateTimestamp = validTs;
        }
        const tu = obj.payload.info && obj.payload.info.total_token_usage;
        if (tu && typeof tu.total_tokens === 'number') {
          const delta = Math.max(0, tu.total_tokens - prevTotal);
          if (delta > 0) {
            const dk = dayKey(validTs);
            dailyTokens.set(dk, (dailyTokens.get(dk) || 0) + delta);
          }
          prevTotal = tu.total_tokens;
          totalTokens = tu.total_tokens;
          inputTokens = tu.input_tokens || inputTokens;
          cachedInputTokens = tu.cached_input_tokens || cachedInputTokens;
          outputTokens = tu.output_tokens || outputTokens;
        }
      }
    } else if (obj.type === 'response_item' && obj.payload) {
      const pt = obj.payload.type;
      if (pt === 'function_call' || pt === 'custom_tool_call') {
        const cmd = extractCommandFromToolPayload(obj.payload);
        if (cmd) lastCommand = cmd.slice(0, 260);
      } else if (pt === 'message' && obj.payload.role === 'user' && !firstUserMsg) {
        const parts = obj.payload.content;
        if (Array.isArray(parts)) {
          const textPart = parts.find((p) => p && (p.type === 'input_text' || p.type === 'text') && p.text);
          if (textPart) firstUserMsg = textPart.text;
        }
      } else if (pt === 'message' && obj.payload.role === 'assistant') {
        const parts = obj.payload.content;
        if (Array.isArray(parts)) {
          const textPart = parts.find((p) => p && (p.type === 'output_text' || p.type === 'text') && p.text);
          if (textPart && textPart.text) {
            const cleaned = textPart.text.trim();
            lastFullReply = cleaned.slice(0, 1200);
            lastSummary = cleaned.replace(/\s+/g, ' ').slice(0, 140);
          }
        }
      }
    }
  }

  const isRecent = Date.now() - fileInfo.mtimeMs < 15000;
  let status = 'completed';
  if (lastEventType === 'turn_aborted') status = 'aborted';
  else if (isRecent && lastEventType !== 'task_complete') status = 'thinking';

  const parsed = {
    sessionId,
    cwd,
    model: model || 'codex',
    rateLimits,
    rateTimestamp,
    totalTokens,
    inputTokens,
    cachedInputTokens,
    outputTokens,
    lastEventType,
    status,
    lastSummary,
    lastFullReply,
    lastCommand,
    firstUserMsg,
    mtimeMs: fileInfo.mtimeMs,
    dailyTokens: Array.from(dailyTokens.entries())
  };

  jsonlCache.set(fileInfo.path, { mtimeMs: fileInfo.mtimeMs, size: fileInfo.size, parsed });
  return parsed;
}

function estimateCodexCost(inputTokens, cachedInputTokens, outputTokens) {
  const uncachedIn = Math.max(0, inputTokens - cachedInputTokens);
  return (uncachedIn / 1e6) * 2.5 + (cachedInputTokens / 1e6) * 0.25 + (outputTokens / 1e6) * 10.0;
}

function collect() {
  const result = {
    provider: 'codex',
    name: 'Codex',
    available: fs.existsSync(CODEX_DIR),
    quota: {
      quotaState: 'unsynced',   // live | stale | unsynced | disconnected
      remainingPercent: null,
      usedPercent: null,
      periodLabel: '每周额度',
      resetLabel: '未同步',
      resetShort: '未同步',
      resetAt: null,
      syncedAt: null,
      secondaryState: 'unsynced',
      secondaryRemaining: null,
      secondaryUsedPercent: null,
      secondaryPeriodLabel: '5 小时额度',
      secondaryResetLabel: '未同步',
      secondaryResetAt: null,
      planLabel: 'Codex',
      credits: '0'
    },
    stats: { tokens1d: 0, tokens30d: 0, tokensTotal: 0, cost30d: 0, cost1d: 0 },
    dailyMap: {},
    sessions: []
  };
  if (!result.available) {
    result.quota.quotaState = 'disconnected';
    result.quota.resetLabel = '未连接';
    result.quota.resetShort = '未连接';
    return result;
  }

  const threadMetaMap = new Map();
  const stateDbPath = path.join(CODEX_DIR, 'state_5.sqlite');
  if (DatabaseSync && fs.existsSync(stateDbPath)) {
    try {
      const db = new DatabaseSync(stateDbPath, { readOnly: true });
      const rows = db.prepare(
        'SELECT id, name, title, model, reasoning_effort, tokens_used, updated_at, archived, cwd, rollout_path FROM threads ORDER BY updated_at DESC LIMIT 60'
      ).all();
      for (const r of rows) threadMetaMap.set(r.id, r);
      db.close();
    } catch {}
  }

  const files = walkFiles(path.join(CODEX_DIR, 'sessions'), '.jsonl').sort((a, b) => b.mtimeMs - a.mtimeMs);
  const now = Date.now();
  const oneDayAgo = now - 86400 * 1000;
  const thirtyDaysAgo = now - 30 * 86400 * 1000;
  const dailyMap = new Map();
  let newestRate = null;
  let newestRateTs = 0;
  const parsedSessions = [];

  for (const f of files.slice(0, 60)) {
    const p = parseCodexJsonl(f);
    if (!p) continue;
    parsedSessions.push(p);

    if (p.rateLimits && p.rateTimestamp >= newestRateTs) {
      newestRate = p.rateLimits;
      newestRateTs = p.rateTimestamp;
    }

    result.stats.tokensTotal += p.totalTokens;
    for (const [dk, toks] of p.dailyTokens) {
      dailyMap.set(dk, (dailyMap.get(dk) || 0) + toks);
      const dayTs = Date.parse(dk + 'T12:00:00');
      if (dayTs >= oneDayAgo) result.stats.tokens1d += toks;
      if (dayTs >= thirtyDaysAgo) result.stats.tokens30d += toks;
    }

    if (p.mtimeMs >= thirtyDaysAgo) {
      result.stats.cost30d += estimateCodexCost(p.inputTokens, p.cachedInputTokens, p.outputTokens);
    }
  }

  if (result.stats.tokens30d > 0 && result.stats.tokens1d > 0) {
    result.stats.cost1d = result.stats.cost30d * Math.min(1, result.stats.tokens1d / result.stats.tokens30d);
  }

  if (newestRate && newestRate.primary && typeof newestRate.primary.used_percent === 'number') {
    const used = Math.min(100, Math.max(0, Math.round(Number(newestRate.primary.used_percent))));
    const resetAtSec = newestRate.primary.resets_at || null;
    const isExpired = Boolean(resetAtSec && resetAtSec * 1000 <= Date.now());
    const isOldCache = Boolean(newestRateTs && Date.now() - newestRateTs > 24 * 3600 * 1000);
    result.quota.usedPercent = used;
    result.quota.remainingPercent = Math.max(0, 100 - used);
    result.quota.resetAt = resetAtSec;
    result.quota.syncedAt = newestRateTs || null;
    result.quota.quotaState = isExpired || isOldCache ? 'stale' : 'live';
    result.quota.isExpired = isExpired;
    result.quota.resetLabel = isExpired ? '周期已过期' : formatResetEta(resetAtSec);
    result.quota.resetShort = isExpired ? '已过期' : formatShortReset(resetAtSec);
    if (newestRate.secondary && typeof newestRate.secondary.used_percent === 'number') {
      const secUsed = Math.min(100, Math.max(0, Math.round(Number(newestRate.secondary.used_percent))));
      const secReset = newestRate.secondary.resets_at || null;
      const secExpired = Boolean(secReset && secReset * 1000 <= Date.now());
      result.quota.secondaryUsedPercent = secUsed;
      result.quota.secondaryRemaining = Math.max(0, 100 - secUsed);
      result.quota.secondaryResetAt = secReset;
      result.quota.secondaryState = secExpired || isOldCache ? 'stale' : 'live';
      result.quota.secondaryResetLabel = secExpired ? '已过期' : formatResetEta(secReset);
    }
    const pt = String(newestRate.plan_type || 'pro').toLowerCase();
    result.quota.planLabel = pt === 'prolite' ? 'Pro Lite' : pt === 'pro' ? 'Pro 5x' : pt.toUpperCase();
    result.quota.credits = newestRate.credits && newestRate.credits.balance ? String(newestRate.credits.balance) : '0';
  }

  const seen = new Set();
  for (const p of parsedSessions) {
    const dbRow = p.sessionId ? threadMetaMap.get(p.sessionId) : null;
    if (dbRow && dbRow.archived === 1) continue;
    const id = p.sessionId || `codex-${p.mtimeMs}`;
    seen.add(id);
    const title = cleanTitle((dbRow && (dbRow.name || dbRow.title)) || p.firstUserMsg, 'Codex 任务');
    const modelName = (dbRow && dbRow.model) || p.model || 'codex';
    const effort = dbRow && dbRow.reasoning_effort ? ` · ${dbRow.reasoning_effort}` : '';
    result.sessions.push({
      id,
      provider: 'codex',
      providerLabel: 'Codex',
      title,
      model: `${modelName}${effort}`,
      status: p.status,
      tokens: (dbRow && dbRow.tokens_used) || p.totalTokens || 0,
      updatedAt: Math.max(p.mtimeMs, dbRow && dbRow.updated_at ? dbRow.updated_at * 1000 : 0),
      cwd: cleanCwd((dbRow && dbRow.cwd) || p.cwd || ''),
      lastCommand: p.lastCommand || '',
      summary: p.lastSummary || '点击查看会话详情',
      detailMarkdown: p.lastFullReply || p.lastSummary || '暂无公开进展摘要'
    });
  }

  for (const [id, dbRow] of threadMetaMap.entries()) {
    if (seen.has(id) || dbRow.archived === 1) continue;
    result.sessions.push({
      id,
      provider: 'codex',
      providerLabel: 'Codex',
      title: cleanTitle(dbRow.name || dbRow.title, 'Codex 任务'),
      model: dbRow.model || 'codex',
      status: 'completed',
      tokens: dbRow.tokens_used || 0,
      updatedAt: (dbRow.updated_at || 0) * 1000,
      cwd: cleanCwd(dbRow.cwd || ''),
      lastCommand: '',
      summary: '已完成',
      detailMarkdown: dbRow.title ? String(dbRow.title).slice(0, 600) : '任务已完成'
    });
  }

  result.sessions.sort((a, b) => b.updatedAt - a.updatedAt);
  result.sessions = result.sessions.slice(0, 15);
  result.dailyMap = Object.fromEntries(dailyMap.entries());
  return result;
}

module.exports = { id: 'codex', collect };
