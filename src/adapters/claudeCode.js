const fs = require('fs');
const path = require('path');
const os = require('os');
const { cleanCwd, cleanTitle, dayKey, walkFiles } = require('./utils');

const CLAUDE_DIR = path.join(os.homedir(), '.claude');
const claudeCache = new Map();

function parseClaudeJsonl(fileInfo) {
  const cached = claudeCache.get(fileInfo.path);
  if (cached && cached.mtimeMs === fileInfo.mtimeMs && cached.size === fileInfo.size) {
    const p = cached.parsed;
    return { ...p, status: Date.now() - p.updatedAt < 30000 ? 'thinking' : 'completed' };
  }

  let raw = '';
  try {
    raw = fs.readFileSync(fileInfo.path, 'utf8');
  } catch {
    return null;
  }

  const lines = raw.split('\n');
  let sessionId = path.basename(fileInfo.path, '.jsonl');
  let cwd = '';
  let model = 'claude';
  let firstUser = '';
  let lastReply = '';
  let totalTokens = 0;
  let inputTokens = 0;
  let outputTokens = 0;
  const dailyTokens = new Map();

  for (const l of lines) {
    const trimmed = l.trim();
    if (!trimmed) continue;
    let obj;
    try {
      obj = JSON.parse(trimmed);
    } catch {
      continue;
    }

    if (obj.cwd && !cwd) cwd = obj.cwd;
    if (obj.sessionId) sessionId = obj.sessionId;

    const ts = obj.timestamp ? Date.parse(obj.timestamp) : fileInfo.mtimeMs;
    const validTs = Number.isFinite(ts) ? ts : fileInfo.mtimeMs;

    if (obj.type === 'user' && obj.message && !firstUser) {
      const c = obj.message.content;
      if (typeof c === 'string') firstUser = c;
      else if (Array.isArray(c)) {
        const tp = c.find((p) => p && p.type === 'text' && p.text);
        if (tp) firstUser = tp.text;
      }
    } else if (obj.type === 'assistant' && obj.message) {
      if (obj.message.model) model = obj.message.model;
      const u = obj.message.usage;
      if (u) {
        const inTok = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
        const outTok = u.output_tokens || 0;
        const delta = inTok + outTok;
        inputTokens += inTok;
        outputTokens += outTok;
        totalTokens += delta;
        if (delta > 0) {
          const dk = dayKey(validTs);
          dailyTokens.set(dk, (dailyTokens.get(dk) || 0) + delta);
        }
      }
      const c = obj.message.content;
      if (Array.isArray(c)) {
        const tp = c.find((p) => p && p.type === 'text' && p.text);
        if (tp) lastReply = tp.text.trim().slice(0, 1000);
      }
    }
  }

  const isRecent = Date.now() - fileInfo.mtimeMs < 45000;
  const parsed = {
    id: `cc-${sessionId}`,
    provider: 'claude',
    providerLabel: 'Claude Code',
    title: cleanTitle(firstUser, 'Claude Code 任务'),
    model,
    status: isRecent ? 'thinking' : 'completed',
    tokens: totalTokens,
    inputTokens,
    outputTokens,
    updatedAt: fileInfo.mtimeMs,
    cwd: cleanCwd(cwd),
    lastCommand: '',
    summary: lastReply ? lastReply.replace(/\s+/g, ' ').slice(0, 140) : 'Claude Code 本地会话',
    detailMarkdown: lastReply || 'Claude Code 本地会话',
    dailyTokens: Array.from(dailyTokens.entries())
  };

  claudeCache.set(fileInfo.path, { mtimeMs: fileInfo.mtimeMs, size: fileInfo.size, parsed });
  return parsed;
}

function collect() {
  const projectsDir = path.join(CLAUDE_DIR, 'projects');
  const available = fs.existsSync(projectsDir);
  const result = {
    provider: 'claude',
    name: 'Claude Code',
    available,
    quota: {
      quotaState: available ? 'unsynced' : 'disconnected',
      remainingPercent: null,
      usedPercent: null,
      periodLabel: '官方额度',
      resetLabel: available ? '无官方额度接口（仅本地会话统计）' : '未连接',
      resetShort: available ? '未同步' : '未连接',
      resetAt: null,
      syncedAt: null,
      planLabel: 'Claude Code'
    },
    stats: { tokens1d: 0, tokens30d: 0, tokensTotal: 0, cost30d: 0, cost1d: 0 },
    dailyMap: {},
    sessions: []
  };
  if (!available) return result;

  const files = walkFiles(projectsDir, '.jsonl').sort((a, b) => b.mtimeMs - a.mtimeMs);
  if (files.length === 0) {
    result.available = false;
    return result;
  }

  const now = Date.now();
  const oneDayAgo = now - 86400 * 1000;
  const thirtyDaysAgo = now - 30 * 86400 * 1000;
  const dailyMap = new Map();

  for (const f of files.slice(0, 40)) {
    const p = parseClaudeJsonl(f);
    if (!p) continue;
    result.sessions.push(p);
    result.stats.tokensTotal += p.tokens;
    for (const [dk, toks] of p.dailyTokens) {
      dailyMap.set(dk, (dailyMap.get(dk) || 0) + toks);
      const dayTs = Date.parse(dk + 'T12:00:00');
      if (dayTs >= oneDayAgo) result.stats.tokens1d += toks;
      if (dayTs >= thirtyDaysAgo) result.stats.tokens30d += toks;
    }
    if (p.updatedAt >= thirtyDaysAgo) {
      result.stats.cost30d += (p.inputTokens / 1e6) * 3.0 + (p.outputTokens / 1e6) * 15.0;
    }
  }

  if (result.stats.tokens30d > 0 && result.stats.tokens1d > 0) {
    result.stats.cost1d = result.stats.cost30d * Math.min(1, result.stats.tokens1d / result.stats.tokens30d);
  }

  // Never fabricate fake quota percentage when official quota API is absent
  result.quota.quotaState = 'unsynced';
  result.quota.remainingPercent = null;
  result.quota.usedPercent = null;
  result.quota.syncedAt = result.sessions[0] ? result.sessions[0].updatedAt : null;
  result.quota.resetShort = `${result.sessions.length} 会话`;
  result.sessions = result.sessions.slice(0, 12);
  result.dailyMap = Object.fromEntries(dailyMap.entries());
  return result;
}

module.exports = { id: 'claude', collect };
