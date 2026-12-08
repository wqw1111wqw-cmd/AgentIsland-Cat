const fs = require('fs');
const path = require('path');

let DatabaseSync = null;
try {
  ({ DatabaseSync } = require('node:sqlite'));
} catch {
  DatabaseSync = null;
}

function safeStat(p) {
  try {
    return fs.statSync(p);
  } catch {
    return null;
  }
}

function cleanCwd(p) {
  if (!p || typeof p !== 'string') return '';
  return p.replace(/^\\\\\?\\/, '').trim();
}

function cleanTitle(raw, fallback = '未命名会话') {
  if (!raw || typeof raw !== 'string') return fallback;
  let t = raw
    .replace(/<USER_REQUEST>/gi, '')
    .replace(/<\/USER_REQUEST>/gi, '')
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Beautify @[d:\\Users\\...\\FolderName] or @[C:/.../file.js] references
  t = t.replace(/@\[([^\]]+)\]/g, (_m, inner) => {
    const normalized = String(inner).replace(/\\\\/g, '/').replace(/\\/g, '/').replace(/\/+$/, '');
    const parts = normalized.split('/').filter(Boolean);
    const leaf = parts[parts.length - 1] || normalized;
    return `「${leaf}」`;
  });

  // Also tidy bare Windows absolute paths at the beginning
  t = t.replace(/^[a-zA-Z]:[\\/]{1,2}(?:[^\s]+[\\/]{1,2})+([^\s]+)/, '「$1」');

  t = t.replace(/\s+/g, ' ').trim();
  if (!t) return fallback;
  if (t.length > 46) t = t.slice(0, 46) + '…';
  return t;
}

function dayKey(tsMs) {
  const d = new Date(tsMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatResetEta(resetEpochSec) {
  if (!resetEpochSec || !Number.isFinite(resetEpochSec)) return '未同步';
  const diffMs = resetEpochSec * 1000 - Date.now();
  if (diffMs <= 0) return '即将重置';
  const totalMin = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days > 0) return `${days}天${hours}时重置`;
  if (hours > 0) return `${hours}时${mins}分重置`;
  return `${mins}分钟后重置`;
}

function formatShortReset(resetEpochSec) {
  if (!resetEpochSec || !Number.isFinite(resetEpochSec)) return '';
  const diffMs = resetEpochSec * 1000 - Date.now();
  if (diffMs <= 0) return '即将重置';
  const totalMin = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  if (days > 0) return `${days}天重置`;
  if (hours > 0) return `${hours}时重置`;
  return `${totalMin}分重置`;
}

function walkFiles(dir, ext, out = []) {
  if (!fs.existsSync(dir)) return out;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      walkFiles(full, ext, out);
    } else if (e.name.endsWith(ext)) {
      const st = safeStat(full);
      if (st) out.push({ path: full, mtimeMs: st.mtimeMs, size: st.size });
    }
  }
  return out;
}

function buildHeatmap(dailyMapObj) {
  const weeks = 28;
  const totalDays = weeks * 7;
  const today = new Date();
  today.setHours(12, 0, 0, 0);

  const cells = [];
  let maxVal = 0;
  for (let i = totalDays - 1; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400 * 1000);
    const k = dayKey(d.getTime());
    const v = dailyMapObj[k] || 0;
    if (v > maxVal) maxVal = v;
    cells.push({ date: k, value: v, month: d.getMonth() + 1, dayOfWeek: d.getDay() });
  }

  const months = [];
  let lastMonth = -1;
  for (let w = 0; w < weeks; w++) {
    const firstDayOfWeek = cells[w * 7];
    if (firstDayOfWeek && firstDayOfWeek.month !== lastMonth) {
      months.push({ weekIndex: w, label: `${firstDayOfWeek.month}月` });
      lastMonth = firstDayOfWeek.month;
    }
  }

  const bars = cells.slice(-20).map((c) => ({
    date: c.date,
    value: c.value,
    ratio: maxVal > 0 ? Math.min(1, c.value / maxVal) : 0
  }));

  return {
    weeks,
    maxVal,
    months,
    cells: cells.map((c) => ({
      ...c,
      level: c.value <= 0 ? 0 : (maxVal > 0 ? Math.min(4, Math.ceil((c.value / maxVal) * 4)) : 1)
    })),
    bars
  };
}

function mergeDailyMaps(...maps) {
  const out = {};
  for (const m of maps) {
    if (!m) continue;
    for (const [k, v] of Object.entries(m)) {
      out[k] = (out[k] || 0) + v;
    }
  }
  return out;
}

module.exports = {
  DatabaseSync,
  safeStat,
  cleanCwd,
  cleanTitle,
  dayKey,
  formatResetEta,
  formatShortReset,
  walkFiles,
  buildHeatmap,
  mergeDailyMaps
};
