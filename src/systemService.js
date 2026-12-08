const { execFile } = require('child_process');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PROVIDER_PROCESS_PATTERNS = {
  codex: 'codex',
  antigravity: 'Antigravity',
  workbuddy: 'WorkBuddy',
  claude: 'claude'
};

function focusAppWindow(provider) {
  return new Promise((resolve) => {
    const pattern = PROVIDER_PROCESS_PATTERNS[provider];
    if (!pattern) return resolve(false);

    const ps = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class WinFocus {
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr hWnd, int nCmdShow);
}
"@
$p = Get-Process | Where-Object { $_.ProcessName -match '${pattern}' -and $_.MainWindowHandle -ne 0 } | Select-Object -First 1
if ($p) {
  [WinFocus]::ShowWindowAsync($p.MainWindowHandle, 9) | Out-Null
  [WinFocus]::SetForegroundWindow($p.MainWindowHandle) | Out-Null
  Write-Output 'FOCUSED'
} else {
  Write-Output 'NOT_FOUND'
}
`;
    execFile(
      'powershell.exe',
      ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', ps],
      { timeout: 3000, windowsHide: true },
      (err, stdout) => {
        resolve(!err && String(stdout || '').includes('FOCUSED'));
      }
    );
  });
}

// ==================== WINDOWS SMTC MEDIA CONTROL & SYNCED LYRICS ====================
let cachedMedia = { ts: 0, data: null };
const lyricsCache = new Map(); // key -> { status: 'loading'|'ready'|'empty', lines: [{t,text}] }
const trackClockFallback = { key: '', startedAt: 0 };

function httpGetJson(url, headers = {}, timeoutMs = 4200) {
  return new Promise((resolve) => {
    try {
      const req = https.get(url, { headers: Object.assign({ 'User-Agent': 'AgentIsland/2.0' }, headers), timeout: timeoutMs }, (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          return resolve(null);
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch {
            resolve(null);
          }
        });
      });
      req.on('error', () => resolve(null));
      req.on('timeout', () => {
        req.destroy();
        resolve(null);
      });
    } catch {
      resolve(null);
    }
  });
}

function parseLrc(lrcText) {
  if (!lrcText || typeof lrcText !== 'string') return [];
  const lines = [];
  const rawLines = lrcText.split(/\r?\n/);
  const timeRe = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
  const metaNoiseRe = /^(作词|作曲|编曲|制作人|混音|母带|监制|词|曲|演唱|歌手|专辑|统筹|录音|和声|吉他|贝斯|鼓|弦乐|OP|SP|出品|发行|纯音乐|Lyricist|Composer|Arranger)\s*[:：]/i;
  for (const raw of rawLines) {
    const times = [];
    let m;
    timeRe.lastIndex = 0;
    while ((m = timeRe.exec(raw)) !== null) {
      const min = Number(m[1]) || 0;
      const sec = Number(m[2]) || 0;
      const fracStr = m[3] || '0';
      const ms = fracStr.length === 1 ? Number(fracStr) * 100 : fracStr.length === 2 ? Number(fracStr) * 10 : Number(fracStr);
      times.push((min * 60 + sec) * 1000 + ms);
    }
    if (times.length === 0) continue;
    const text = raw.replace(timeRe, '').replace(/\s+/g, ' ').trim();
    if (!text || text.length < 1) continue;
    if (metaNoiseRe.test(text)) continue;
    for (const t of times) {
      lines.push({ t, text });
    }
  }
  lines.sort((a, b) => a.t - b.t);
  return lines;
}

function cleanTrackMeta(title, artist) {
  const cleanTitle = String(title || '')
    .replace(/\s*[-–—]\s*(Official\s+Video|Official\s+MV|Lyrics|Audio|Live|Remix).*$/i, '')
    .replace(/\s*\((Official.*?|Live|MV|完整版|伴奏|纯音乐)\)\s*/gi, ' ')
    .replace(/\s*【.*?】\s*/g, ' ')
    .trim();
  const cleanArtist = String(artist || '')
    .split(/[,/、&]|feat\.|ft\./i)[0]
    .trim();
  return { cleanTitle: cleanTitle || String(title || '').trim(), cleanArtist };
}

async function fetchNeteaseLyrics(title, artist) {
  const q = artist ? `${title} ${artist}` : title;
  const search = await httpGetJson(
    `https://music.163.com/api/search/get?s=${encodeURIComponent(q)}&type=1&limit=3`,
    { 'User-Agent': 'Mozilla/5.0', Referer: 'https://music.163.com/' }
  );
  const songs = search && search.result && Array.isArray(search.result.songs) ? search.result.songs : [];
  for (const s of songs.slice(0, 2)) {
    if (!s || !s.id) continue;
    const lrcRes = await httpGetJson(
      `https://music.163.com/api/song/lyric?id=${s.id}&lv=1&kv=1&tv=-1`,
      { 'User-Agent': 'Mozilla/5.0', Referer: 'https://music.163.com/' }
    );
    const lrcStr = lrcRes && lrcRes.lrc && lrcRes.lrc.lyric;
    const parsed = parseLrc(lrcStr);
    if (parsed.length >= 3) return parsed;
  }
  return [];
}

async function fetchLrclibLyrics(title, artist, durationSec) {
  if (artist) {
    let url = `https://lrclib.net/api/get?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artist)}`;
    if (durationSec > 10) url += `&duration=${Math.round(durationSec)}`;
    const exact = await httpGetJson(url);
    if (exact && exact.syncedLyrics) {
      const parsed = parseLrc(exact.syncedLyrics);
      if (parsed.length >= 3) return parsed;
    }
  }
  const q = artist ? `${title} ${artist}` : title;
  const list = await httpGetJson(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`);
  if (Array.isArray(list)) {
    for (const item of list.slice(0, 4)) {
      if (item && item.syncedLyrics) {
        const parsed = parseLrc(item.syncedLyrics);
        if (parsed.length >= 3) return parsed;
      }
    }
  }
  return [];
}

function ensureLyricsForTrack(title, artist, durationMs) {
  const key = `${String(title || '').trim().toLowerCase()}||${String(artist || '').trim().toLowerCase()}`;
  if (!title) return null;
  const existing = lyricsCache.get(key);
  if (existing) return existing.status === 'ready' ? existing.lines : null;

  // Evict oldest if cache grows > 50 songs
  if (lyricsCache.size > 50) {
    const firstKey = lyricsCache.keys().next().value;
    if (firstKey) lyricsCache.delete(firstKey);
  }
  lyricsCache.set(key, { status: 'loading', lines: [] });

  const { cleanTitle, cleanArtist } = cleanTrackMeta(title, artist);
  const durationSec = durationMs ? durationMs / 1000 : 0;
  const hasCjk = /[\u4e00-\u9fff]/.test(`${cleanTitle} ${cleanArtist}`);

  (async () => {
    try {
      let lines = [];
      if (hasCjk) {
        lines = await fetchNeteaseLyrics(cleanTitle, cleanArtist);
        if (lines.length === 0) lines = await fetchLrclibLyrics(cleanTitle, cleanArtist, durationSec);
      } else {
        lines = await fetchLrclibLyrics(cleanTitle, cleanArtist, durationSec);
        if (lines.length === 0) lines = await fetchNeteaseLyrics(cleanTitle, cleanArtist);
      }
      lyricsCache.set(key, { status: lines.length > 0 ? 'ready' : 'empty', lines });
    } catch {
      lyricsCache.set(key, { status: 'empty', lines: [] });
    }
  })();

  return null;
}

const MEDIA_QUERY_PS = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function Await($op, $resType) {
  $t = $asTaskGeneric.MakeGenericMethod($resType).Invoke($null, @($op))
  $t.Wait(1500) | Out-Null
  return $t.Result
}
try {
  $mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
  $sess = $mgr.GetCurrentSession()
  if (-not $sess) { Write-Output '{}'; exit 0 }
  $info = $sess.GetPlaybackInfo()
  $props = Await ($sess.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
  $posMs = 0
  $durMs = 0
  $tlAgeMs = 0
  try {
    $tl = $sess.GetTimelineProperties()
    if ($tl) {
      $posMs = [int64]$tl.Position.TotalMilliseconds
      $durMs = [int64]$tl.EndTime.TotalMilliseconds
      if ($tl.LastUpdatedTime.Year -gt 2000) {
        $tlAgeMs = [int64]([DateTimeOffset]::UtcNow - $tl.LastUpdatedTime.ToUniversalTime()).TotalMilliseconds
        if ($tlAgeMs -lt 0 -or $tlAgeMs -gt 3600000) { $tlAgeMs = 0 }
      }
    }
  } catch {}
  $obj = @{
    title = $props.Title
    artist = $props.Artist
    album = $props.AlbumTitle
    playing = ($info.PlaybackStatus.ToString() -eq 'Playing')
    status = $info.PlaybackStatus.ToString()
    app = $sess.SourceAppUserModelId
    positionMs = $posMs
    durationMs = $durMs
    timelineAgeMs = $tlAgeMs
  }
  $obj | ConvertTo-Json -Compress
} catch {
  Write-Output '{}'
}
`;

function getMediaState(force = false) {
  return new Promise((resolve) => {
    if (!force && Date.now() - cachedMedia.ts < 2800) {
      if (cachedMedia.data) {
        const lrc = ensureLyricsForTrack(cachedMedia.data.title, cachedMedia.data.artist, cachedMedia.data.durationMs);
        if (lrc) cachedMedia.data.lyrics = lrc;
      }
      return resolve(cachedMedia.data);
    }
    execFile(
      'powershell.exe',
      ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', MEDIA_QUERY_PS],
      { timeout: 2600, windowsHide: true, encoding: 'utf8' },
      (err, stdout) => {
        if (err || !stdout) {
          cachedMedia = { ts: Date.now(), data: null };
          return resolve(null);
        }
        try {
          const parsed = JSON.parse(stdout.trim());
          let data = parsed && parsed.title ? parsed : null;
          if (data) {
            const now = Date.now();
            const trackKey = `${data.title}||${data.artist || ''}`;
            if (trackClockFallback.key !== trackKey) {
              trackClockFallback.key = trackKey;
              trackClockFallback.startedAt = now;
            }
            const rawPos = Number(data.positionMs) || 0;
            const tlAge = Number(data.timelineAgeMs) || 0;
            // Real-time adjusted position: if player reports timeline, add elapsed age while playing
            if (rawPos > 0 || (Number(data.durationMs) || 0) > 0) {
              data.positionMs = data.playing ? rawPos + tlAge : rawPos;
              data.hasTimeline = true;
            } else {
              // Fallback clock for players that don't expose SMTC timeline
              data.positionMs = data.playing ? now - trackClockFallback.startedAt : 0;
              data.hasTimeline = false;
            }
            data.sampledAt = now;
            data.lyrics = ensureLyricsForTrack(data.title, data.artist, data.durationMs);
          }
          cachedMedia = { ts: Date.now(), data };
          resolve(data);
        } catch {
          cachedMedia = { ts: Date.now(), data: null };
          resolve(null);
        }
      }
    );
  });
}

function controlMedia(action) {
  const methodMap = {
    toggle: 'TryTogglePlayPauseAsync',
    next: 'TrySkipNextAsync',
    prev: 'TrySkipPreviousAsync'
  };
  const method = methodMap[action];
  if (!method) return Promise.resolve(false);

  const ps = `
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function Await($op, $resType) {
  $t = $asTaskGeneric.MakeGenericMethod($resType).Invoke($null, @($op))
  $t.Wait(1500) | Out-Null
  return $t.Result
}
try {
  $mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
  $sess = $mgr.GetCurrentSession()
  if ($sess) {
    Await ($sess.${method}()) ([bool]) | Out-Null
    Write-Output 'OK'
  }
} catch {}
`;
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', ps],
      { timeout: 2500, windowsHide: true },
      (err, stdout) => {
        cachedMedia.ts = 0;
        resolve(!err && String(stdout || '').includes('OK'));
      }
    );
  });
}

// ==================== FULLSCREEN SHIELD DETECTION ====================
function checkFullscreenActive() {
  const ps = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class QunsCheck {
  [DllImport("shell32.dll")]
  public static extern int SHQueryUserNotificationState(out int pquns);
}
"@
$s = 0
[QunsCheck]::SHQueryUserNotificationState([ref]$s) | Out-Null
Write-Output $s
`;
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', ps],
      { timeout: 1800, windowsHide: true },
      (err, stdout) => {
        if (err) return resolve(false);
        const code = Number(String(stdout || '').trim());
        // 3 = QUNS_RUNNING_D3D_FULL_SCREEN, 4 = QUNS_PRESENTATION_MODE
        resolve(code === 3 || code === 4);
      }
    );
  });
}

// ==================== GPU & NETWORK TELEMETRY ====================
let cachedGpu = { ts: 0, data: null };
function getGpuMetrics() {
  return new Promise((resolve) => {
    if (Date.now() - cachedGpu.ts < 8000) return resolve(cachedGpu.data);
    execFile(
      'nvidia-smi',
      ['--query-gpu=name,memory.used,memory.total,temperature.gpu,utilization.gpu', '--format=csv,noheader,nounits'],
      { timeout: 2500, windowsHide: true },
      (err, stdout) => {
        if (err || !stdout) {
          cachedGpu = { ts: Date.now(), data: null };
          return resolve(null);
        }
        const parts = stdout.trim().split('\n')[0].split(',').map((s) => s.trim());
        if (parts.length < 5) return resolve(null);
        const data = {
          name: parts[0].replace(/^NVIDIA\s+/i, ''),
          memUsedMB: Number(parts[1]) || 0,
          memTotalMB: Number(parts[2]) || 0,
          tempC: Number(parts[3]) || 0,
          utilPct: Number(parts[4]) || 0
        };
        cachedGpu = { ts: Date.now(), data };
        resolve(data);
      }
    );
  });
}

let cachedNet = { ts: 0, data: null };
function probeNetworkHealth() {
  return new Promise((resolve) => {
    if (Date.now() - cachedNet.ts < 45000 && cachedNet.data) return resolve(cachedNet.data);
    const t0 = Date.now();
    const req = https.request('https://api.openai.com', { method: 'HEAD', timeout: 3500 }, (res) => {
      res.resume();
      const data = { ok: true, latencyMs: Date.now() - t0, label: '线路正常' };
      cachedNet = { ts: Date.now(), data };
      resolve(data);
    });
    req.on('error', () => {
      const data = { ok: false, latencyMs: null, label: '线路异常' };
      cachedNet = { ts: Date.now(), data };
      resolve(data);
    });
    req.on('timeout', () => {
      req.destroy();
      const data = { ok: false, latencyMs: null, label: '连接超时' };
      cachedNet = { ts: Date.now(), data };
      resolve(data);
    });
    req.end();
  });
}

function getAppResourceUsage(app) {
  try {
    const metrics = app.getAppMetrics();
    let totalKB = 0;
    let totalCpu = 0;
    for (const m of metrics) {
      if (m.memory && m.memory.workingSetSize) totalKB += m.memory.workingSetSize;
      if (m.cpu && typeof m.cpu.percentCPUUsage === 'number') totalCpu += m.cpu.percentCPUUsage;
    }
    return {
      memoryMB: Math.round(totalKB / 1024),
      cpuPercent: Number(totalCpu.toFixed(1))
    };
  } catch {
    return { memoryMB: 0, cpuPercent: 0 };
  }
}

function saveReportImage(dataUrl) {
  try {
    const base64 = String(dataUrl || '').replace(/^data:image\/png;base64,/, '');
    if (!base64) return null;
    const desktopDirs = ['D:\\Users\\Administrator\\Desktop', path.join(os.homedir(), 'Desktop')];
    const targetDir = desktopDirs.find((d) => fs.existsSync(d)) || os.homedir();
    const now = new Date();
    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
    const outPath = path.join(targetDir, `AgentIsland_战报_${stamp}.png`);
    fs.writeFileSync(outPath, Buffer.from(base64, 'base64'));
    return outPath;
  } catch {
    return null;
  }
}

module.exports = {
  focusAppWindow,
  getMediaState,
  controlMedia,
  checkFullscreenActive,
  getGpuMetrics,
  probeNetworkHealth,
  getAppResourceUsage,
  saveReportImage
};
