const https = require('https');
const http = require('http');

/**
 * Custom API / Relay Balance Adapter
 * Supports:
 *  - deepseek:   GET https://api.deepseek.com/user/balance
 *  - openrouter: GET https://openrouter.ai/api/v1/credits
 *  - custom:     GET <baseUrl>/dashboard/billing/credit_grants or custom URL
 */
let cachedBalance = {
  ts: 0,
  keyHash: '',
  balanceText: '未配置',
  currency: 'USD',
  balanceNum: null,
  budgetNum: null,
  remainingPercent: null,
  statusText: '在设置中填入 Key 即可监控',
  error: null
};

let inflight = false;

function fetchJson(urlStr, headers = {}, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(urlStr);
    } catch (e) {
      reject(e);
      return;
    }
    const lib = parsed.protocol === 'http:' ? http : https;
    const req = lib.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'http:' ? 80 : 443),
        path: parsed.pathname + parsed.search,
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'AgentIsland/2.0',
          ...headers
        },
        timeout: timeoutMs
      },
      (res) => {
        let data = '';
        res.on('data', (c) => {
          data += c;
          if (data.length > 500_000) req.destroy();
        });
        res.on('end', () => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            reject(new Error(`HTTP ${res.statusCode}`));
            return;
          }
          try {
            resolve(JSON.parse(data));
          } catch {
            reject(new Error('Invalid JSON'));
          }
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Timeout'));
    });
    req.end();
  });
}

async function refreshBalanceAsync(cfg) {
  if (!cfg || !cfg.enabled || !cfg.apiKey) return;
  if (inflight) return;
  const sig = `${cfg.preset}|${cfg.endpoint}|${cfg.apiKey.slice(-6)}|${cfg.budget}`;
  if (cachedBalance.keyHash === sig && Date.now() - cachedBalance.ts < 60000) return;

  inflight = true;
  try {
    const preset = cfg.preset || 'deepseek';
    const headers = { Authorization: `Bearer ${cfg.apiKey.trim()}` };
    let url = cfg.endpoint || '';
    if (preset === 'deepseek') url = 'https://api.deepseek.com/user/balance';
    else if (preset === 'openrouter') url = 'https://openrouter.ai/api/v1/credits';

    const json = await fetchJson(url, headers);
    let balanceNum = null;
    let currency = 'USD';

    if (preset === 'deepseek' && Array.isArray(json.balance_infos) && json.balance_infos[0]) {
      const info = json.balance_infos[0];
      balanceNum = parseFloat(info.total_balance);
      currency = info.currency || 'CNY';
    } else if (preset === 'openrouter' && json.data) {
      const total = Number(json.data.total_credits || 0);
      const used = Number(json.data.total_usage || 0);
      balanceNum = Math.max(0, total - used);
      currency = 'USD';
    } else {
      // Generic OpenAI / OneAPI / NewAPI credit_grants / balance shapes
      const cand =
        json.total_available ??
        json.remaining ??
        json.balance ??
        (json.data && (json.data.balance ?? json.data.quota ?? json.data.total_available));
      if (cand !== undefined && Number.isFinite(Number(cand))) {
        balanceNum = Number(cand);
      }
      currency = cfg.currency || 'CNY';
    }

    const budgetNum = Number(cfg.budget) > 0 ? Number(cfg.budget) : Math.max(10, balanceNum || 10);
    const pct =
      balanceNum !== null ? Math.min(100, Math.max(0, Math.round((balanceNum / budgetNum) * 100))) : null;
    const sym = currency === 'CNY' ? '¥' : '$';

    cachedBalance = {
      ts: Date.now(),
      keyHash: sig,
      balanceText: balanceNum !== null ? `${sym}${balanceNum.toFixed(2)}` : '已连接',
      currency,
      balanceNum,
      budgetNum,
      remainingPercent: pct,
      statusText: balanceNum !== null ? `余额 ${sym}${balanceNum.toFixed(2)}` : '连接成功',
      error: null
    };
  } catch (err) {
    cachedBalance = {
      ...cachedBalance,
      ts: Date.now(),
      keyHash: sig,
      statusText: `查询失败: ${err.message}`,
      error: err.message
    };
  } finally {
    inflight = false;
  }
}

function collect(cfg) {
  const enabled = Boolean(cfg && cfg.enabled && cfg.apiKey);
  if (enabled) {
    refreshBalanceAsync(cfg);
  }

  const label =
    (cfg && cfg.name && cfg.name.trim()) ||
    (cfg && cfg.preset === 'openrouter'
      ? 'OpenRouter'
      : cfg && cfg.preset === 'custom'
      ? '中转 API'
      : 'DeepSeek API');

  let qState = 'disconnected';
  if (enabled) {
    if (cachedBalance.error) {
      qState = cachedBalance.balanceNum !== null ? 'stale' : 'unsynced';
    } else if (cachedBalance.balanceNum !== null) {
      qState = Date.now() - cachedBalance.ts > 30 * 60 * 1000 ? 'stale' : 'live';
    } else {
      qState = 'unsynced';
    }
  }

  return {
    provider: 'api',
    name: label,
    available: enabled,
    online: enabled && !cachedBalance.error,
    quota: {
      quotaState: qState,
      remainingPercent: enabled && cachedBalance.remainingPercent !== null ? cachedBalance.remainingPercent : null,
      usedPercent:
        enabled && cachedBalance.remainingPercent !== null ? 100 - cachedBalance.remainingPercent : null,
      periodLabel: '账户余额占比',
      resetLabel: enabled ? cachedBalance.statusText : '未连接',
      resetShort: enabled ? cachedBalance.balanceText : '未连接',
      resetAt: null,
      syncedAt: cachedBalance.ts || null,
      planLabel: label,
      balanceText: cachedBalance.balanceText
    },
    stats: {
      tokens1d: 0,
      tokens30d: 0,
      tokensTotal: 0,
      cost30d: cachedBalance.balanceNum || 0,
      cost1d: 0
    },
    dailyMap: {},
    sessions: []
  };
}

module.exports = { id: 'api', collect };
