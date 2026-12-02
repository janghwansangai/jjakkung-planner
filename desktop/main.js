/* 짝꿍 플래너 — 데스크톱(맥·윈도우) 셸
   웹앱(app/)을 그대로 띄우고, 파일 백업 · 메뉴 · 인쇄를 제공합니다. */
const { app, BrowserWindow, ipcMain, Menu, shell, dialog } = require("electron");
const path = require("path");
const fs = require("fs");

const APP_NAME = "짝꿍 플래너";
const { checkUpdates } = require("./updater");
const TOOLS_URL = "https://hwansang.kr/tools";
const BUG_URL = "https://script.google.com/macros/s/AKfycbxsRD7vRlEP9oKlvlDDPww8cYaDadTTIp1KrqYWSVU5qE5_gUh3bNUskBhHDlXH6FskvA/exec";
app.setName(APP_NAME);

const dataDir = () => path.join(app.getPath("documents"), "짝꿍플래너");
const backupDir = () => path.join(dataDir(), "백업");
const latestFile = () => path.join(dataDir(), "자동저장.json");
const oldLatestFile = () => path.join(dataDir(), "data-latest.json");
const KEEP = 60;

function ensureDirs() { fs.mkdirSync(backupDir(), { recursive: true }); }
const pad = (n) => String(n).padStart(2, "0");
// 백업 파일명: 백업_261202-143005_자동백업.json (26년 12월 2일 14:30:05)
function stamp(t) { const d = new Date(t); return `${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`; }
const safe = (s) => String(s || "").replace(/[\\/:*?"<>|]/g, "").slice(0, 30);

let win = null, quitting = false;
app.on("before-quit", () => { quitting = true; });
// 렌더러가 저장을 마쳤다고 알리면 창을 닫음
ipcMain.on("app:close-now", () => { if (win && !win.isDestroyed()) { win.__canClose = true; win.close(); if (quitting) app.quit(); } });

/* ---------- 백업 IPC ---------- */
ipcMain.handle("backup:save", (_e, { reason, json, time }) => {
  ensureDirs();
  const file = path.join(backupDir(), `백업_${stamp(time)}_${safe(reason).replace(/\s+/g, "")}.json`);
  fs.writeFileSync(file, json, "utf-8");
  const files = listFiles();
  files.slice(KEEP).forEach((f) => { try { fs.unlinkSync(path.join(backupDir(), f.id)); } catch (e) { /* ignore */ } });
  return true;
});
function listFiles() {
  ensureDirs();
  return fs.readdirSync(backupDir()).filter((f) => f.endsWith(".json")).map((f) => {
    const st = fs.statSync(path.join(backupDir(), f));
    const m = f.match(/^백업_\d{6}-\d{6}_(.*)\.json$/) || f.match(/^짝꿍플래너_백업_[\d-]+_\d+시\d+분\d+초_(.*)\.json$/) || f.match(/^백업_\d{8}_\d{6}_(.*)\.json$/);
    return { id: f, time: st.mtimeMs, reason: m ? m[1] : f, size: st.size };
  }).sort((a, b) => b.time - a.time);
}
ipcMain.handle("backup:list", () => listFiles());
ipcMain.handle("backup:read", (_e, id) => {
  const p = path.join(backupDir(), path.basename(id));
  return fs.existsSync(p) ? fs.readFileSync(p, "utf-8") : null;
});
ipcMain.handle("backup:write", (_e, id, data) => { const p = path.join(backupDir(), path.basename(id)); if (fs.existsSync(p)) fs.writeFileSync(p, data, "utf-8"); return true; });
ipcMain.handle("backup:delete", (_e, id) => { const p = path.join(backupDir(), path.basename(id)); if (fs.existsSync(p)) fs.unlinkSync(p); return true; });
ipcMain.handle("latest:write", (_e, json) => {
  ensureDirs();
  const tmp = latestFile() + ".tmp";
  fs.writeFileSync(tmp, json, "utf-8");
  fs.renameSync(tmp, latestFile());
  return true;
});
ipcMain.handle("latest:read", () => { for (const f of [latestFile(), oldLatestFile()]) if (fs.existsSync(f)) return fs.readFileSync(f, "utf-8"); return null; });
ipcMain.on("backup:dir", (e) => { e.returnValue = backupDir(); });
ipcMain.on("update:check", () => checkUpdates(win, true));
ipcMain.on("backup:open", () => { ensureDirs(); shell.openPath(backupDir()); });

/* ---------- 창 ---------- */
function createWindow() {
  win = new BrowserWindow({
    width: 1400, height: 900, minWidth: 980, minHeight: 640,
    title: APP_NAME, backgroundColor: "#f5f6fb", show: false,
    icon: path.join(__dirname, "build", "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  // 보안: 카메라·마이크·위치 등 권한은 모두 거부 (전체 화면·클립보드 쓰기만 허용)
  win.webContents.session.setPermissionRequestHandler((_wc, perm, cb) => cb(["fullscreen", "clipboard-sanitized-write"].includes(perm)));
  win.loadFile(path.join(__dirname, "..", "app", "index.html"));
  if (process.env.JJ_SELFTEST) { // 빌드 점검용: 창을 띄우지 않고 핵심 기능만 확인 후 종료
    win.webContents.once("did-finish-load", async () => {
      const r = await win.webContents.executeJavaScript(`(async () => { await new Promise(r => setTimeout(r, 600)); await Store.snapshot("selftest"); const l = await Store.Platform.listSnapshots(); return JSON.stringify({ desktop: Store.Platform.isDesktop, classes: Store.state.classes.length, snaps: l.length, font: document.fonts.check("16px 'Pretendard Variable'"), page: UI.page }); })()`);
      console.log("SELFTEST", r); app.quit();
    });
    return;
  }
  win.once("ready-to-show", () => win.show());
  // 닫기 전에 렌더러에게 마지막 저장(암호화 포함)을 맡기고, 끝나면 닫음 (응답이 없으면 3초 뒤 강제 종료)
  const w = win;
  w.on("close", (e) => {
    if (w.__canClose) return;
    e.preventDefault();
    w.webContents.send("menu", "flush-close");
    setTimeout(() => { if (!w.isDestroyed()) { w.__canClose = true; w.close(); if (quitting) app.quit(); } }, 3000);
  });
  // 외부 링크는 기본 브라우저로
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (!url.startsWith("file://")) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  // 내보내기 파일은 저장 위치를 물어봄
  win.webContents.session.on("will-download", (_e, item) => {
    item.setSaveDialogOptions({ title: "파일 저장", defaultPath: path.join(app.getPath("documents"), item.getFilename()) });
  });
}

function send(cmd) { if (win) win.webContents.send("menu", cmd); }
function buildMenu() {
  const isMac = process.platform === "darwin";
  const go = (label, id, accel) => ({ label, accelerator: accel, click: () => send(id) });
  const template = [
    ...(isMac ? [{ label: APP_NAME, submenu: [{ role: "about", label: `${APP_NAME} 정보` }, { type: "separator" }, { role: "hide", label: "가리기" }, { role: "hideOthers", label: "기타 가리기" }, { type: "separator" }, { role: "quit", label: "종료" }] }] : []),
    {
      label: "파일", submenu: [
        { label: "전체 백업 내보내기…", accelerator: "CmdOrCtrl+S", click: () => send("export") },
        { label: "백업 파일 불러오기…", accelerator: "CmdOrCtrl+O", click: () => send("import") },
        { label: "지금 백업", accelerator: "CmdOrCtrl+B", click: () => send("backup") },
        { label: "백업 폴더 열기", click: () => { ensureDirs(); shell.openPath(backupDir()); } },
        { label: "지금 잠그기 (자료 잠금 사용 시)", accelerator: "CmdOrCtrl+L", click: () => send("lock") },
        { type: "separator" },
        { label: "인쇄…", accelerator: "CmdOrCtrl+P", click: () => send("print") },
        ...(isMac ? [] : [{ type: "separator" }, { role: "quit", label: "종료" }]),
      ],
    },
    { label: "편집", submenu: [{ role: "undo", label: "실행 취소" }, { role: "redo", label: "다시 실행" }, { type: "separator" }, { role: "cut", label: "잘라내기" }, { role: "copy", label: "복사" }, { role: "paste", label: "붙여넣기" }, { role: "selectAll", label: "모두 선택" }] },
    {
      label: "이동", submenu: [
        go("홈", "home", "CmdOrCtrl+1"), go("학생 명단", "students", "CmdOrCtrl+2"), go("교실 자리", "room", "CmdOrCtrl+3"), go("연간 계획", "plan", "CmdOrCtrl+4"),
        go("버스 자리", "bus", "CmdOrCtrl+5"), go("모둠 · 팀", "teams", "CmdOrCtrl+6"), go("역할 배정", "roles", "CmdOrCtrl+7"),
      ],
    },
    { label: "보기", submenu: [{ role: "reload", label: "새로 고침" }, { type: "separator" }, { role: "resetZoom", label: "실제 크기" }, { role: "zoomIn", label: "확대" }, { role: "zoomOut", label: "축소" }, { type: "separator" }, { role: "togglefullscreen", label: "전체 화면" }, { role: "toggleDevTools", label: "개발자 도구" }] },
    {
      label: "도움말", submenu: [
        { label: "사용 방법", accelerator: "F1", click: () => send("help") },
        { label: "오류 신고 · 개선 요청…", click: () => send("bug") },
        { label: "업데이트 확인…", click: () => checkUpdates(win, true) },
        { type: "separator" },
        { label: "유틸리티 다운로드 (hwansang.kr/tools)", click: () => shell.openExternal(TOOLS_URL) },
        { label: "데이터 폴더 열기", click: () => { ensureDirs(); shell.openPath(dataDir()); } },
        { label: "버전 정보", click: () => dialog.showMessageBox(win, { type: "info", title: APP_NAME, message: `${APP_NAME} ${app.getVersion()}`, detail: `만든 사람: 다있쌤 로디\n유틸리티 다운로드: hwansang.kr/tools\n\n자리 배치 · 연간 공평 계획 · 짝 순환 · 버스 좌석 · 모둠 편성 · 역할 배정\n\n학생 자료는 이 컴퓨터에만 저장되며, 문서 폴더의 '짝꿍플래너' 폴더에 자동 백업됩니다.` }) },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    ensureDirs(); buildMenu(); createWindow();
    if (!process.env.JJ_SELFTEST) setTimeout(() => checkUpdates(win, false), 8000); // 켤 때 한 번 새 버전 확인
    app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
}
