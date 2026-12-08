const fs = require('fs');
const path = require('path');
const os = require('os');
const { safeStat, cleanTitle, dayKey } = require('./utils');

const ANTIGRAVITY_BRAIN = path.join(os.homedir(), '.gemini', 'antigravity', 'brain');
const agCache = new Map();

function parseConversation(convId, dirPath) {
  const transcriptPath = path.join(dirPath, '.system_generated', 'logs', 'transcript.jsonl');
  const st = safeStat(transcriptPath) || safeStat(dirPath);
  if (!st) return null;

  const cached = agCache.get(convId);
  let base = null;
  if (cached && cached.mtimeMs === st.mtimeMs && cached.size === st.size) {
    base = cached.parsed;
    if (!base) return null;
  }

  if (!base) {
    let title = '';
    let hasUserRequest = false;
    let approxTokens = 0;
    let turns = 0;
    let lastSnippet = '';
    let lastStepIsTerminal = true;

    if (fs.existsSync(transcriptPath)) {
      try {
        const raw = fs.readFileSync(transcriptPath, 'utf8');
        approxTokens = Math.round(raw.length / 3.2);
        const lines = raw.split('\n').filter(Boolean);
        turns = lines.length;
        for (const l of lines.slice(0, 12)) {
          try {
            const obj = JSON.parse(l);
            const str = JSON.stringify(obj);
            const m = str.match(/<USER_REQUEST>\\n([\s\S]*?)\\n<\/USER_REQUEST>/);
            if (m && m[1]) {
              title = cleanTitle(m[1].replace(/\\n/g, ' '), '');
              hasUserRequest = true;
              break;
            }
          } catch {}
        }
        if (lines.length > 0) {
          try {
            const tail = JSON.parse(lines[lines.length - 1]);
            const hasPendingCalls = Array.isArray(tail.tool_calls) && tail.tool_calls.length > 0;
            const isPlannerDone = tail.type === 'PLANNER_RESPONSE' && tail.status === 'DONE' && !hasPendingCalls;
            lastStepIsTerminal = isPlannerDone;
          } catch {}
        }
        for (let i = lines.length - 1; i >= Math.max(0, lines.length - 8); i--) {
          try {
            const obj = JSON.parse(lines[i]);
            const txt = obj.text || obj.content || (obj.message && obj.message.content);
            if (typeof txt === 'string' && txt.trim().length > 8 && !txt.includes('<USER_REQUEST>')) {
              lastSnippet = txt.trim().slice(0, 800);
              break;
            }
          } catch {}
        }
      } catch {}
    }

    if (!hasUserRequest || !title) {
      agCache.set(convId, { mtimeMs: st.mtimeMs, size: st.size, parsed: null });
      return null;
    }

    base = {
      id: `ag-${convId}`,
      provider: 'antigravity',
      providerLabel: 'Antigravity',
      title,
      model: 'Gemini 4 Neon',
      tokens: approxTokens,
      turns,
      updatedAt: st.mtimeMs,
      cwd: '',
      lastCommand: '',
      lastSnippet,
      lastStepIsTerminal
    };
    agCache.set(convId, { mtimeMs: st.mtimeMs, size: st.size, parsed: base });
  }

  // Dynamically compute status on every poll so cache NEVER freezes 'thinking'
  const isActive = !base.lastStepIsTerminal && Date.now() - base.updatedAt < 45000;
  return {
    id: base.id,
    provider: base.provider,
    providerLabel: base.providerLabel,
    title: base.title,
    model: base.model,
    status: isActive ? 'thinking' : 'completed',
    tokens: base.tokens,
    updatedAt: base.updatedAt,
    cwd: base.cwd,
    lastCommand: base.lastCommand,
    summary: `共 ${base.turns} 条交互记录 · 约 ${(base.tokens / 1000).toFixed(1)}K tokens`,
    detailMarkdown:
      base.lastSnippet ||
      `- **交互轮次**：${base.turns} 条记录\n- **估算上下文**：约 \`${(base.tokens / 1000).toFixed(1)}K tokens\`\n- **状态**：${isActive ? '实时活跃中' : '已完成'}`
  };
}

function collect() {
  const result = {
    provider: 'antigravity',
    name: 'Antigravity',
    available: fs.existsSync(ANTIGRAVITY_BRAIN),
    quota: {
      quotaState: 'unsynced',
      remainingPercent: null,
      usedPercent: null,
      periodLabel: '官方额度',
      resetLabel: '无官方额度接口（仅本地会话统计）',
      resetShort: '未同步',
      resetAt: null,
      syncedAt: null,
      planLabel: 'Antigravity'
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

  let entries = [];
  try {
    entries = fs
      .readdirSync(ANTIGRAVITY_BRAIN, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name !== 'tempmediaStorage');
  } catch {
    return result;
  }

  const withTime = entries
    .map((e) => {
      const p = path.join(ANTIGRAVITY_BRAIN, e.name);
      const tPath = path.join(p, '.system_generated', 'logs', 'transcript.jsonl');
      const st = safeStat(tPath) || safeStat(p);
      return { name: e.name, path: p, mtimeMs: st ? st.mtimeMs : 0 };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  const now = Date.now();
  const oneDayAgo = now - 86400 * 1000;
  const thirtyDaysAgo = now - 30 * 86400 * 1000;
  const dailyMap = new Map();

  for (const item of withTime.slice(0, 30)) {
    const sess = parseConversation(item.name, item.path);
    if (!sess) continue;
    result.sessions.push(sess);
    result.stats.tokensTotal += sess.tokens;
    if (sess.updatedAt >= thirtyDaysAgo) result.stats.tokens30d += sess.tokens;
    if (sess.updatedAt >= oneDayAgo) result.stats.tokens1d += sess.tokens;
    if (sess.updatedAt > 0 && sess.tokens > 0) {
      const dk = dayKey(sess.updatedAt);
      dailyMap.set(dk, (dailyMap.get(dk) || 0) + sess.tokens);
    }
  }

  // Do not fabricate a fake percentage when Antigravity has no official quota API
  result.quota.quotaState = 'unsynced';
  result.quota.remainingPercent = null;
  result.quota.usedPercent = null;
  result.quota.syncedAt = result.sessions[0] ? result.sessions[0].updatedAt : null;
  result.quota.resetShort = `${result.sessions.length} 会话`;
  result.stats.cost30d = (result.stats.tokens30d / 1e6) * 1.25;
  result.stats.cost1d = (result.stats.tokens1d / 1e6) * 1.25;
  result.sessions = result.sessions.slice(0, 12);
  result.dailyMap = Object.fromEntries(dailyMap.entries());
  return result;
}

module.exports = { id: 'antigravity', collect };
