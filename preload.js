const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('agentIsland', {
  getSnapshot: () => ipcRenderer.invoke('get-snapshot'),
  refreshNow: () => ipcRenderer.invoke('refresh-now'),
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (patch) => ipcRenderer.invoke('save-settings', patch),
  getShortcutStatus: () => ipcRenderer.invoke('get-shortcut-status'),
  getDisplays: () => ipcRenderer.invoke('get-displays'),
  getApprovals: () => ipcRenderer.invoke('get-approvals'),
  decideApproval: (id, decision) => ipcRenderer.invoke('decide-approval', id, decision),
  triggerDemoApproval: (kind) => ipcRenderer.invoke('trigger-demo-approval', kind),
  testWebhook: (url) => ipcRenderer.invoke('test-webhook', url),
  getExternalTasks: () => ipcRenderer.invoke('get-external-tasks'),
  removeExternalTask: (id) => ipcRenderer.invoke('remove-external-task', id),
  focusWindow: (provider) => ipcRenderer.invoke('focus-window', provider),
  getSystemStatus: () => ipcRenderer.invoke('get-system-status'),
  controlMedia: (action) => ipcRenderer.invoke('control-media', action),
  getShelfItems: () => ipcRenderer.invoke('get-shelf-items'),
  addShelfPaths: (paths) => ipcRenderer.invoke('add-shelf-paths', paths),
  removeShelfItem: (id) => ipcRenderer.invoke('remove-shelf-item', id),
  clearShelf: () => ipcRenderer.invoke('clear-shelf'),
  startDragFile: (filePath) => ipcRenderer.send('start-drag-file', filePath),
  getPathForFile: (file) => {
    try {
      return webUtils.getPathForFile(file);
    } catch {
      return file && file.path ? file.path : '';
    }
  },
  saveReportPng: (dataUrl) => ipcRenderer.invoke('save-report-png', dataUrl),
  readCodexConfig: () => ipcRenderer.invoke('read-codex-config'),
  syncCodexConfig: (patch) => ipcRenderer.invoke('sync-codex-config', patch),
  openPath: (targetPath) => ipcRenderer.invoke('open-path', targetPath),
  setIgnoreMouse: (ignore) => ipcRenderer.send('set-ignore-mouse', ignore),
  showContextMenu: () => ipcRenderer.send('show-context-menu'),
  quitApp: () => ipcRenderer.send('quit-app'),
  hideToTray: () => ipcRenderer.send('hide-to-tray'),
  onSnapshot: (cb) => {
    const fn = (_e, data) => cb(data);
    ipcRenderer.on('snapshot-updated', fn);
    return () => ipcRenderer.removeListener('snapshot-updated', fn);
  },
  onApprovals: (cb) => {
    const fn = (_e, data) => cb(data);
    ipcRenderer.on('approvals-updated', fn);
    return () => ipcRenderer.removeListener('approvals-updated', fn);
  },
  onExternalTasks: (cb) => {
    const fn = (_e, data) => cb(data);
    ipcRenderer.on('external-tasks-updated', fn);
    return () => ipcRenderer.removeListener('external-tasks-updated', fn);
  },
  onCommand: (cb) => {
    const fn = (_e, cmd) => cb(cmd);
    ipcRenderer.on('island-command', fn);
    return () => ipcRenderer.removeListener('island-command', fn);
  },
  onSettingsChanged: (cb) => {
    const fn = (_e, s) => cb(s);
    ipcRenderer.on('settings-updated', fn);
    return () => ipcRenderer.removeListener('settings-updated', fn);
  },
  onWindowVisibility: (cb) => {
    const fn = (_e, payload) => cb(payload);
    ipcRenderer.on('window-visibility', fn);
    return () => ipcRenderer.removeListener('window-visibility', fn);
  }
});
