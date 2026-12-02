/* 앱 시작 */
(async function () {
  Store.load();
  await Store.loadDesktopFallback();
  if (Store.lockedEnv) await lockScreen();
  if (Store.state.settings.startStudent) Store.state.settings.studentView = true; // 열 때 학생 화면으로
  UI.applyTheme();
  UI.init();
  try { const p = sessionStorage.getItem("jj:page"); if (p && UI.pages[p]) UI.page = p; } catch (e) { /* ignore */ }
  UI.render();
  // 시작 시 백업 (마지막 백업 후 6시간 이상 지났으면)
  if (Date.now() - (Store.state.settings.lastSnapAt || 0) > 6 * 3600 * 1000 && Store.state.classes.some((c) => c.students.length)) Store.snapshot("시작 시 자동 백업");
  // 오류 신고 위젯: data-button="false"인데도 위젯 CSS(.fab{display:flex})가 hidden을 덮어써 떠 있는 버튼이 보이는 문제 보완
  const hideBugFab = () => {
    for (const el of document.body.children) {
      const fab = el.shadowRoot && el.shadowRoot.querySelector(".fab");
      if (fab && fab.hidden) { fab.style.display = "none"; return true; }
    }
    return false;
  };
  if (!hideBugFab()) { let n = 0; const t = setInterval(() => { if (hideBugFab() || ++n > 40) clearInterval(t); }, 250); }
  // 웹앱(PWA) 오프라인 지원
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol) && !Store.Platform.isDesktop) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  // 자동 잠금: 암호화 사용 중이고 설정한 시간 동안 조작이 없으면 잠금
  let last = Date.now();
  ["pointerdown", "keydown", "wheel", "touchstart"].forEach((ev) => document.addEventListener(ev, () => (last = Date.now()), { passive: true, capture: true }));
  setInterval(() => {
    const min = Number(Store.state && Store.state.settings.autoLockMin) || 0;
    if (Store.enc && min > 0 && Date.now() - last > min * 60000) UI.lockNow();
  }, 15000);
  // 데스크톱: 메뉴 명령 · 닫기 전 저장
  if (window.desktopAPI && window.desktopAPI.onMenu) {
    window.desktopAPI.onMenu(async (cmd) => {
      if (cmd === "flush-close") {
        try { await Store.saveNow(); await Store.Platform.flushLatest(); } finally { window.desktopAPI.closeNow(); }
      } else if (cmd === "export") UI.pages.data.actions["export-all"]();
      else if (cmd === "import") { UI.go("data"); UI.pages.data.actions.import(); }
      else if (cmd === "print") { const a = UI.pages[UI.page] && UI.pages[UI.page].actions; if (a && a.print) a.print(); else UI.toast("이 화면에는 인쇄할 내용이 없어요. 각 화면의 ‘인쇄’ 버튼을 이용해 주세요.", "info"); }
      else if (cmd === "backup") Store.snapshot("수동 백업").then(() => UI.toast("백업했어요"));
      else if (cmd === "lock") UI.lockNow();
      else if (cmd === "bug") UI.bugReport();
      else if (UI.pages[cmd]) UI.go(cmd);
    });
  }

  /* 잠금 화면: 비밀번호로 해독될 때까지 앱을 열지 않음 */
  function lockScreen() {
    if (window.desktopAPI && window.desktopAPI.onMenu) window.desktopAPI.onMenu((cmd) => { if (cmd === "flush-close" && !Store.state) window.desktopAPI.closeNow(); });
    document.documentElement.dataset.theme = Store.lockedEnv.theme === "dark" ? "dark" : "light";
    return new Promise((resolve) => {
      const el = document.createElement("div");
      el.className = "lockscreen";
      el.innerHTML = `<div class="lock-card">
        <div class="brand-logo">${U.logo()}</div>
        <h1>짝꿍 플래너</h1>
        <p>자료가 암호화되어 잠겨 있어요.<br>비밀번호를 입력하면 열립니다.</p>
        <input class="input" type="password" id="lk-pw" placeholder="비밀번호" autocomplete="current-password">
        <button class="btn btn-primary btn-lg btn-block" id="lk-go">${U.icon("unlock")}열기</button>
        <div class="lk-msg" id="lk-msg"></div>
        <button class="btn btn-ghost btn-sm" id="lk-forgot">비밀번호를 잊었어요</button>
      </div>`;
      document.body.appendChild(el);
      const pw = el.querySelector("#lk-pw"), go = el.querySelector("#lk-go"), msg = el.querySelector("#lk-msg");
      let fails = 0, waitUntil = 0;
      const tick = () => {
        const left = Math.ceil((waitUntil - Date.now()) / 1000);
        if (left > 0) { msg.textContent = `여러 번 틀려서 ${left}초 뒤에 다시 시도할 수 있어요`; go.disabled = true; setTimeout(tick, 500); }
        else { go.disabled = false; msg.textContent = ""; }
      };
      const attempt = async () => {
        if (go.disabled || !pw.value) return pw.focus();
        go.disabled = true; msg.className = "lk-msg info"; msg.textContent = "확인 중…";
        try {
          await Store.unlock(pw.value);
          el.remove(); resolve();
        } catch (e) {
          fails++; msg.className = "lk-msg"; pw.value = ""; pw.focus();
          if (fails % 5 === 0) { waitUntil = Date.now() + 30000; tick(); }
          else { msg.textContent = `비밀번호가 맞지 않아요 (${fails}회)`; go.disabled = false; }
        }
      };
      go.onclick = attempt;
      pw.onkeydown = (e) => { if (e.key === "Enter") attempt(); };
      el.querySelector("#lk-forgot").onclick = async () => {
        const ok = await UI.confirm("비밀번호 없이는 누구도 자료를 열 수 없어요.\n저장된 자료를 지우고 새로 시작할까요?\n\n(암호화된 자동 백업은 남겨 두므로, 나중에 비밀번호가 생각나면 ‘기록·백업’에서 복원할 수 있어요.)", { danger: true, ok: "지우고 새로 시작", title: "비밀번호를 잊었어요" });
        if (!ok) return;
        await Store.forgetAndReset();
        el.remove(); resolve();
      };
      setTimeout(() => pw.focus(), 50);
    });
  }
})();
