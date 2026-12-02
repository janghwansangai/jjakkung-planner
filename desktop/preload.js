/* 렌더러에 안전하게 노출하는 데스크톱 기능 */
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktopAPI", {
  backupSave: (o) => ipcRenderer.invoke("backup:save", o),
  backupList: () => ipcRenderer.invoke("backup:list"),
  backupRead: (id) => ipcRenderer.invoke("backup:read", id),
  backupDelete: (id) => ipcRenderer.invoke("backup:delete", id),
  backupWrite: (id, data) => ipcRenderer.invoke("backup:write", id, data),
  closeNow: () => ipcRenderer.send("app:close-now"),
  checkUpdate: () => ipcRenderer.send("update:check"),
  writeLatest: (json) => ipcRenderer.invoke("latest:write", json),
  readLatest: () => ipcRenderer.invoke("latest:read"),
  backupDir: () => ipcRenderer.sendSync("backup:dir"),
  openBackupFolder: () => ipcRenderer.send("backup:open"),
  onMenu: (fn) => ipcRenderer.on("menu", (_e, cmd) => fn(cmd)),
  platform: process.platform,
});
