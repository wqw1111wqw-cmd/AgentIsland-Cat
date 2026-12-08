const fs = require('fs');
const path = require('path');
const os = require('os');
const { DatabaseSync, cleanCwd, cleanTitle, dayKey } = require('./utils');

const WORKBUDDY_DIR = path.join(os.homedir(), '.workbuddy');

function collect() {
  const result = {
    provider: 'workbuddy',
    name: 'WorkBuddy',
    available: fs.existsSync(WORKBUDDY_DIR),
    quota: {
      quotaState: 'unsynced',
      remainingPercent: null,
      usedPercent: null,
      periodLabel: '最新会话上下文',
      resetLabel: '未同步',
      resetShort: '未同步',
      resetAt: null,
      syncedAt: null,
      planLabel: 'WorkBuddy',
      creditsUsed: 0,
      contextUsed: 0,
      contextSize: 300000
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

  const dbPath = path.join(WORKBUDDY_DIR, 'workbuddy.db');
  const dailyMap = new Map();
  const now = Date.now();
  const oneDayAgo = now - 86400 * 1000;
  const thirtyDaysAgo = now - 30 * 86400 * 1000;

  if (DatabaseSync && fs.existsSync(dbPath)) {
    try {
      const db = new DatabaseSync(dbPath, { readOnly: true });
      const usageRows = db
        .prepare('SELECT session_id, used, size, updated_at, credit_json FROM session_usage ORDER BY updated_at DESC')
        .all();

      const usageBySession = new Map();
      let totalCredits = 0;
      let credits30d = 0;
      let credits1d = 0;

      for (const u of usageRows) {
        let sessionCredits = 0;
        let turnCount = 0;
        if (u.credit_json) {
          try {
            const cj = JSON.parse(u.credit_json);
            const vals = Object.values(cj).filter((v) => typeof v === 'number' && Number.isFinite(v));
            turnCount = vals.length;
            sessionCredits = vals.reduce((a, b) => a + b, 0);
          } catch {}
        }
        usageBySession.set(u.session_id, {
          used: u.used || 0,
          size: u.size || 300000,
          updatedAt: u.updated_at || 0,
          credits: sessionCredits,
          turnCount
        });
        totalCredits += sessionCredits;
        const ts = u.updated_at || 0;
        if (ts >= thirtyDaysAgo) credits30d += sessionCredits;
        if (ts >= oneDayAgo) credits1d += sessionCredits;

        const usedToks = u.used || 0;
        result.stats.tokensTotal += usedToks;
        if (ts >= thirtyDaysAgo) result.stats.tokens30d += usedToks;
        if (ts >= oneDayAgo) result.stats.tokens1d += usedToks;
        if (ts > 0 && usedToks > 0) {
          const dk = dayKey(ts);
          dailyMap.set(dk, (dailyMap.get(dk) || 0) + usedToks);
        }
      }

      if (usageRows[0]) {
        const latest = usageRows[0];
        const size = latest.size || 300000;
        const used = latest.used || 0;
        const usedPct = Math.min(100, Math.max(0, Math.round((used / size) * 100)));
        const ts = latest.updated_at || 0;
        const isOld = Boolean(ts && Date.now() - ts > 24 * 3600 * 1000);
        result.quota.usedPercent = usedPct;
        result.quota.remainingPercent = Math.max(0, 100 - usedPct);
        result.quota.contextUsed = used;
        result.quota.contextSize = size;
        result.quota.syncedAt = ts || null;
        result.quota.quotaState = isOld ? 'stale' : 'live';
        result.quota.resetShort = `积分 ${totalCredits.toFixed(0)}`;
        result.quota.resetLabel = `累计消耗 ${totalCredits.toFixed(1)} 积分`;
      } else {
        result.quota.quotaState = 'unsynced';
        result.quota.remainingPercent = null;
        result.quota.usedPercent = null;
        result.quota.resetShort = '未同步';
      }

      result.quota.creditsUsed = totalCredits;
      result.stats.cost30d = credits30d;
      result.stats.cost1d = credits1d;

      const sessRows = db
        .prepare(
          'SELECT id, cwd, title, custom_title, status, updated_at, last_activity_at FROM sessions WHERE deleted_at IS NULL ORDER BY updated_at DESC LIMIT 15'
        )
        .all();

      for (const s of sessRows) {
        const u = usageBySession.get(s.id);
        const upd = s.last_activity_at || s.updated_at || 0;
        const isActive = s.status === 'running' || s.status === 'thinking' || now - upd < 45000;
        const mappedStatus = isActive ? 'thinking' : s.status === 'interrupted' ? 'aborted' : 'completed';
        const cleanDir = cleanCwd(s.cwd || '');
        const detailLines = [];
        if (u) {
          detailLines.push(
            `- **上下文占用**：\`${(u.used / 1000).toFixed(1)}K / ${(u.size / 1000).toFixed(0)}K\`（${Math.round((u.used / u.size) * 100)}%）`
          );
          detailLines.push(`- **积分消耗**：\`${u.credits.toFixed(1)} 积分\`（共 ${u.turnCount} 轮调用）`);
        }
        if (cleanDir) detailLines.push(`- **工作区**：\`${cleanDir}\``);

        result.sessions.push({
          id: `wb-${s.id}`,
          provider: 'workbuddy',
          providerLabel: 'WorkBuddy',
          title: cleanTitle(s.custom_title || s.title, 'WorkBuddy 会话'),
          model: u ? `上下文 ${Math.round((u.used / u.size) * 100)}%` : 'WorkBuddy',
          status: mappedStatus,
          tokens: u ? u.used : 0,
          credits: u ? Number(u.credits.toFixed(1)) : 0,
          updatedAt: upd,
          cwd: cleanDir,
          lastCommand: '',
          summary: u
            ? `上下文 ${(u.used / 1000).toFixed(1)}K / ${(u.size / 1000).toFixed(0)}K · 消耗 ${u.credits.toFixed(1)} 积分`
            : 'WorkBuddy 本地会话',
          detailMarkdown: detailLines.join('\n') || 'WorkBuddy 本地会话记录'
        });
      }

      db.close();
    } catch {}
  }

  result.dailyMap = Object.fromEntries(dailyMap.entries());
  return result;
}

module.exports = { id: 'workbuddy', collect };
