/* 자동 업데이트
   - 윈도우 설치형: electron-updater 로 GitHub 릴리스에서 내려받아 다시 시작하면 설치
   - 맥(코드 서명 없음)·윈도우 포터블: 최신 버전을 확인해 내려받기 페이지를 열어 줌
   확인에는 GitHub의 공개 릴리스 정보만 쓰며, 학생 자료는 보내지 않습니다. */
const { app, dialog, shell, net } = require("electron");
const pkg = require("../package.json");
const PUB = ((pkg.build && pkg.build.publish) || [])[0] || {};
const isPortable = !!process.env.PORTABLE_EXECUTABLE_DIR;
let autoUpdater = null;
try { autoUpdater = require("electron-updater").autoUpdater; } catch (e) { autoUpdater = null; }

const cmp = (a, b) => {
  const pa = String(a).replace(/^v/, "").split(".").map((x) => parseInt(x, 10) || 0), pb = String(b).replace(/^v/, "").split(".").map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  return 0;
};
let busy = false, wired = false;

function info(win, message, detail = "") { return dialog.showMessageBox(win, { type: "info", title: "업데이트", message, detail, buttons: ["확인"] }); }

async function viaGitHub(win, manual) {
  const res = await net.fetch(`https://api.github.com/repos/${PUB.owner}/${PUB.repo}/releases/latest`, { headers: { Accept: "application/vnd.github+json", "User-Agent": "JjakkungPlanner-Updater" } });
  if (res.status === 404) { if (manual) await info(win, "아직 공개된 새 버전이 없어요."); return; }
  if (!res.ok) throw new Error("HTTP " + res.status);
  const j = await res.json(), latest = j.tag_name || j.name || "";
  if (cmp(latest, app.getVersion()) <= 0) { if (manual) await info(win, `최신 버전이에요 (${app.getVersion()})`); return; }
  const want = process.platform === "darwin" ? (process.arch === "arm64" ? /mac-arm64\.dmg$/ : /mac-x64\.dmg$/) : /Portable.*\.exe$/;
  const asset = (j.assets || []).find((a) => want.test(a.name));
  const r = await dialog.showMessageBox(win, {
    type: "info", title: "새 버전", buttons: ["내려받기", "나중에"], defaultId: 0, cancelId: 1,
    message: `짝꿍 플래너 새 버전 ${latest.replace(/^v/, "")}이(가) 나왔어요`,
    detail: `지금 버전: ${app.getVersion()}\n\n${String(j.body || "").slice(0, 500)}\n\n내려받은 뒤 새 버전으로 바꿔 설치하세요. 자료는 그대로 남아 있어요.`,
  });
  if (r.response === 0) shell.openExternal(asset ? asset.browser_download_url : j.html_url);
}

function wireNsis(win) {
  if (wired) return; wired = true;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on("update-downloaded", async (i) => {
    const r = await dialog.showMessageBox(win, {
      type: "info", title: "업데이트 준비 완료", buttons: ["지금 다시 시작", "나중에 (끌 때 설치)"], defaultId: 0, cancelId: 1,
      message: `새 버전 ${i.version}을(를) 설치할 준비가 됐어요`, detail: "다시 시작하면 새 버전으로 바뀌어요. 자료는 그대로 남아 있어요.",
    });
    if (r.response === 0) setImmediate(() => autoUpdater.quitAndInstall());
  });
  autoUpdater.on("error", () => { /* 조용히 무시 (수동 확인 때만 안내) */ });
}

async function checkUpdates(win, manual = false) {
  if (!app.isPackaged) { if (manual) await info(win, "개발 모드에서는 업데이트를 확인하지 않아요."); return; }
  if (!PUB.owner || !PUB.repo || busy) return;
  busy = true;
  try {
    if (process.platform === "win32" && !isPortable && autoUpdater) {
      wireNsis(win);
      const r = await autoUpdater.checkForUpdates();
      const v = r && r.updateInfo && r.updateInfo.version;
      if (manual) await info(win, v && cmp(v, app.getVersion()) > 0 ? `새 버전 ${v}을(를) 내려받고 있어요. 끝나면 알려 드릴게요.` : `최신 버전이에요 (${app.getVersion()})`);
    } else await viaGitHub(win, manual);
  } catch (e) {
    if (manual) await dialog.showMessageBox(win, { type: "warning", title: "업데이트", message: "업데이트를 확인하지 못했어요.", detail: "인터넷 연결을 확인한 뒤 다시 시도해 주세요." });
  } finally { busy = false; }
}

module.exports = { checkUpdates };
