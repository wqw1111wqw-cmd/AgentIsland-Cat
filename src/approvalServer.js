const http = require('http');
const https = require('https');
const crypto = require('crypto');

const DANGER_PATTERNS = [
  { re: /\brm\s+-[a-z]*r[a-z]*f\b|\brm\s+-rf\b/i, reason: '递归强制删除文件' },
  { re: /\bremove-item\b.*-recurse/i, reason: 'PowerShell 递归删除' },
  { re: /\b(del|erase|rmdir|rd)\s+\/[sq]/i, reason: '静默批量删除目录/文件' },
  { re: /\b(drop\s+table|drop\s+database|truncate\s+table)\b/i, reason: '破坏性数据库删表操作' },
  { re: /\bgit\s+push\b.*(--force|-f)\b/i, reason: '强制覆盖远程 Git 历史' },
  { re: /\bgit\s+reset\s+--hard\b/i, reason: '强制丢弃本地未提交代码' },
  { re: /\b(format\s+[a-z]:|diskpart|shutdown\s+\/[sr])\b/i, reason: '高危系统级磁盘/关机命令' },
  { re: /\b(prod|production)\b.*\b(deploy|delete|drop|migrate)\b/i, reason: '涉及生产环境变更' }
];

function detectDanger(command = '', title = '') {
  const text = `${command} ${title}`;
  for (const p of DANGER_PATTERNS) {
    if (p.re.test(text)) return { isDangerous: true, dangerReason: p.reason };
  }
  return { isDangerous: false, dangerReason: '' };
}

function sendWebhook(urlStr, title, bodyText) {
  if (!urlStr || !/^https?:\/\//i.test(urlStr)) return;
  try {
    const u = new URL(urlStr);
    const isBark = u.hostname.includes('day.app') || u.pathname.includes('/push');
    const isFeishu = u.hostname.includes('feishu.cn') || u.hostname.includes('larksuite.com');
    const isDing = u.hostname.includes('dingtalk.com');

    let payload;
    if (isFeishu) {
      payload = JSON.stringify({ msg_type: 'text', content: { text: `【AgentIsland】${title}\n${bodyText}` } });
    } else if (isDing) {
      payload = JSON.stringify({ msgtype: 'text', text: { content: `【AgentIsland】${title}\n${bodyText}` } });
    } else if (isBark) {
      payload = JSON.stringify({ title: `AgentIsland · ${title}`, body: bodyText });
    } else {
      payload = JSON.stringify({ app: 'AgentIsland', title, body: bodyText, timestamp: Date.now() });
    }

    const mod = u.protocol === 'https:' ? https : http;
    const req = mod.request(
      u,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Length': Buffer.byteLength(payload)
        },
        timeout: 6000
      },
      (res) => res.resume()
    );
    req.on('error', () => {});
    req.write(payload);
    req.end();
  } catch {}
}

class ApprovalServer {
  constructor(port = 17890, onChange = () => {}, onTasksChange = () => {}, getSettings = () => ({})) {
    this.port = port;
    this.onChange = onChange;
    this.onTasksChange = onTasksChange;
    this.getSettings = getSettings;
    this.pending = new Map();
    this.externalTasks = new Map();
    this.history = [];
    this.server = null;
  }

  getPendingList() {
    return Array.from(this.pending.values()).map((entry) => entry.item);
  }

  getExternalTasks() {
    return Array.from(this.externalTasks.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  upsertExternalTask(payload) {
    const id = payload.id || crypto.randomUUID().slice(0, 8);
    const item = {
      id,
      title: String(payload.title || '外部任务').slice(0, 60),
      detail: String(payload.detail || '').slice(0, 120),
      progress: Math.max(0, Math.min(100, Number(payload.progress) || 0)),
      status: payload.status === 'done' || payload.status === 'error' ? payload.status : 'running',
      updatedAt: Date.now()
    };
    this.externalTasks.set(id, item);
    this.onTasksChange(this.getExternalTasks());
    return item;
  }

  removeExternalTask(id) {
    const ok = this.externalTasks.delete(id);
    if (ok) this.onTasksChange(this.getExternalTasks());
    return ok;
  }

  createApproval(payload, waiterResolve = null) {
    const id = payload.id || crypto.randomUUID().slice(0, 8);
    const type = payload.type === 'question' ? 'question' : 'command';
    const danger = type === 'command' ? detectDanger(payload.command, payload.title) : { isDangerous: false, dangerReason: '' };
    const isDangerous = Boolean(payload.isDangerous || danger.isDangerous);

    const item = {
      id,
      type,
      provider: payload.provider || 'custom',
      providerLabel:
        payload.providerLabel ||
        (payload.provider === 'codex'
          ? 'Codex'
          : payload.provider === 'antigravity'
          ? 'Antigravity'
          : payload.provider === 'workbuddy'
          ? 'WorkBuddy'
          : payload.provider === 'claude'
          ? 'Claude Code'
          : 'AI Agent'),
      title: payload.title || (type === 'question' ? 'AI 需要你的确认' : '请求执行命令'),
      command: payload.command || '',
      cwd: payload.cwd || '',
      reason: payload.reason || '',
      question: payload.question || '',
      options: Array.isArray(payload.options) ? payload.options : [],
      isDangerous,
      dangerReason: payload.dangerReason || danger.dangerReason || '',
      createdAt: Date.now(),
      isDemo: Boolean(payload.isDemo)
    };

    const timeoutMs = Number(payload.timeoutMs) || 300000;
    const timer = setTimeout(() => {
      this.resolveApproval(id, { decision: 'timeout', scope: 'once', answer: '' });
    }, timeoutMs);

    // Optional delayed phone/Webhook push if unattended
    let webhookTimer = null;
    const cfg = this.getSettings() || {};
    if (cfg.webhookEnabled && cfg.webhookUrl && !item.isDemo) {
      const delayMs = Math.max(5, Number(cfg.webhookDelaySec) || 30) * 1000;
      webhookTimer = setTimeout(() => {
        if (this.pending.has(id)) {
          sendWebhook(
            cfg.webhookUrl,
            `${item.isDangerous ? '⚠️高危审批' : '待确认'} · ${item.providerLabel}`,
            `${item.title}${item.command ? `\n命令：${item.command}` : ''}`
          );
        }
      }, delayMs);
    }

    this.pending.set(id, { item, resolveWaiter: waiterResolve, timer, webhookTimer });
    this.onChange(this.getPendingList(), item);
    return item;
  }

  resolveApproval(id, result) {
    const entry = this.pending.get(id);
    if (!entry) return false;
    clearTimeout(entry.timer);
    if (entry.webhookTimer) clearTimeout(entry.webhookTimer);
    this.pending.delete(id);

    const resolved = {
      id,
      decision: result.decision || 'approve',
      scope: result.scope || 'once',
      answer: result.answer || '',
      selectedOption: result.selectedOption || '',
      resolvedAt: Date.now()
    };

    this.history.unshift({ ...entry.item, ...resolved });
    if (this.history.length > 30) this.history.length = 30;

    if (typeof entry.resolveWaiter === 'function') {
      entry.resolveWaiter(resolved);
    }

    this.onChange(this.getPendingList(), null);
    return resolved;
  }

  triggerDemo(kind = 'command') {
    if (kind === 'danger') {
      return this.createApproval({
        type: 'command',
        provider: 'codex',
        title: '清理构建目录并强制推送',
        command: 'rm -rf ./dist && git push origin main --force',
        cwd: 'D:\\Projects\\AgentIsland',
        reason: '高危命令防手滑演示（需长按 1.5 秒确认）',
        isDemo: true
      });
    }
    if (kind === 'question') {
      return this.createApproval({
        type: 'question',
        provider: 'antigravity',
        title: '为组件选择合适的过渡曲线',
        question: '你希望灵动岛展开时采用哪种苹果弹簧曲线？',
        options: [
          { id: 'spring-snappy', label: '灵动回弹（推荐）', desc: '快速展开并带轻微阻尼过冲，贴近 iOS 灵动岛手感' },
          { id: 'smooth-glass', label: '丝滑液态', desc: '无过冲的柔和减速曲线，沉稳克制' },
          { id: 'instant', label: '极速响应', desc: '180ms 干脆直出，适合高频切换' }
        ],
        isDemo: true
      });
    }
    return this.createApproval({
      type: 'command',
      provider: 'codex',
      title: '运行测试并验证接口状态',
      command: 'npm test -- --reporter=spec',
      cwd: 'D:\\Projects\\AgentIsland',
      reason: '验证本地模块单元测试与健康检查',
      isDemo: true
    });
  }

  testWebhook(urlStr) {
    sendWebhook(urlStr, '测试推送成功', 'AgentIsland 已连通你的远程通知通道，以后任务卡审批时将自动提醒你。');
    return true;
  }

  start() {
    return new Promise((resolve) => {
      this.server = http.createServer((req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

        if (req.method === 'OPTIONS') {
          res.writeHead(204);
          res.end();
          return;
        }

        const url = new URL(req.url, `http://127.0.0.1:${this.port}`);

        if (req.method === 'GET' && url.pathname === '/health') {
          res.writeHead(200);
          res.end(
            JSON.stringify({
              ok: true,
              app: 'AgentIsland',
              port: this.port,
              pending: this.pending.size,
              externalTasks: this.externalTasks.size
            })
          );
          return;
        }

        if (req.method === 'GET' && url.pathname === '/tasks') {
          res.writeHead(200);
          res.end(JSON.stringify({ tasks: this.getExternalTasks() }));
          return;
        }

        if (req.method === 'POST' && url.pathname === '/tasks') {
          let body = '';
          req.on('data', (c) => (body += c));
          req.on('end', () => {
            let payload = {};
            try {
              payload = body ? JSON.parse(body) : {};
            } catch {
              res.writeHead(400);
              res.end(JSON.stringify({ error: 'Invalid JSON' }));
              return;
            }
            const task = this.upsertExternalTask(payload);
            res.writeHead(200);
            res.end(JSON.stringify({ ok: true, task }));
          });
          return;
        }

        const delTask = url.pathname.match(/^\/tasks\/([^/]+)$/);
        if (req.method === 'DELETE' && delTask) {
          const ok = this.removeExternalTask(delTask[1]);
          res.writeHead(ok ? 200 : 404);
          res.end(JSON.stringify({ ok }));
          return;
        }

        if (req.method === 'GET' && url.pathname === '/approvals') {
          res.writeHead(200);
          res.end(JSON.stringify({ pending: this.getPendingList(), history: this.history.slice(0, 10) }));
          return;
        }

        if (req.method === 'POST' && url.pathname === '/approvals') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
            if (body.length > 1_000_000) req.destroy();
          });
          req.on('end', () => {
            let payload = {};
            try {
              payload = body ? JSON.parse(body) : {};
            } catch {
              res.writeHead(400);
              res.end(JSON.stringify({ error: 'Invalid JSON' }));
              return;
            }

            if (payload.wait) {
              this.createApproval(payload, (resolved) => {
                if (!res.writableEnded) {
                  res.writeHead(200);
                  res.end(JSON.stringify({ ok: true, result: resolved }));
                }
              });
            } else {
              const item = this.createApproval(payload);
              res.writeHead(200);
              res.end(JSON.stringify({ ok: true, approval: item }));
            }
          });
          return;
        }

        const decideMatch = url.pathname.match(/^\/approvals\/([^/]+)\/decide$/);
        if (req.method === 'POST' && decideMatch) {
          let body = '';
          req.on('data', (c) => (body += c));
          req.on('end', () => {
            let payload = {};
            try {
              payload = body ? JSON.parse(body) : {};
            } catch {}
            const resolved = this.resolveApproval(decideMatch[1], payload);
            res.writeHead(resolved ? 200 : 404);
            res.end(JSON.stringify(resolved ? { ok: true, result: resolved } : { error: 'Not found' }));
          });
          return;
        }

        res.writeHead(404);
        res.end(JSON.stringify({ error: 'Not found' }));
      });

      this.server.on('error', () => {
        this.server.listen(0, '127.0.0.1', () => {
          this.port = this.server.address().port;
          resolve(this.port);
        });
      });

      this.server.listen(this.port, '127.0.0.1', () => {
        resolve(this.port);
      });
    });
  }

  stop() {
    for (const entry of this.pending.values()) {
      clearTimeout(entry.timer);
      if (entry.webhookTimer) clearTimeout(entry.webhookTimer);
    }
    this.pending.clear();
    if (this.server) {
      try {
        this.server.close();
      } catch {}
    }
  }
}

module.exports = { ApprovalServer };
