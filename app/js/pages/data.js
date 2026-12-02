/* 기록 · 백업 — 배치 이력, 짝 이력, 자동 백업, 내보내기/가져오기 */
(function () {
  const { esc, icon } = U;
  let snaps = null, open = null;

  async function loadSnaps() { snaps = await Store.Platform.listSnapshots(); if (UI.page === "data") UI.renderPage(); }

  function pairHistory(c) {
    const cnt = new Map();
    c.room.history.forEach((h) => {
      const map = SM.roomMap(h.layout);
      map.pairs.forEach((p) => { for (let a = 0; a < p.length; a++) for (let b = a + 1; b < p.length; b++) {
        const x = h.assign[map.seats[p[a]].key], y = h.assign[map.seats[p[b]].key];
        if (x && y) { const k = U.pairKey(x, y); cnt.set(k, (cnt.get(k) || 0) + 1); }
      } });
    });
    return cnt;
  }

  const P = {
    render() {
      const c = Store.cls; const byId = new Map(c.students.map((s) => [s.id, s]));
      if (snaps === null) { snaps = []; loadSnaps(); }
      const desk = Store.Platform.isDesktop;
      const hist = c.room.history;
      const ph = pairHistory(c);
      const list = Store.sortedStudents();
      return `
      <div class="page-head">
        <div><h1>기록 · 백업</h1><p>배치 기록은 ‘이전 짝·같은 자리 피하기’에 쓰여요. 모든 변경은 자동 저장되고, 10분마다 자동 백업됩니다.</p></div>
        <div class="actions">
          <button class="btn" data-act="import">${icon("upload")}백업 파일 불러오기</button>
          <button class="btn btn-primary" data-act="export-all">${icon("download")}전체 백업 내보내기</button>
        </div>
      </div>
      ${encCard()}
      <div class="grid-2">
        <div class="card"><div class="card-head"><h3>${icon("history")}배치 기록</h3><span class="sub">${hist.length}회 · ${esc(c.name)}</span></div>
          <div class="card-body">
            ${hist.length ? `<div class="scroll-y">${hist.map((h) => `<div class="list-item" style="flex-wrap:wrap">
              <div class="meta"><b>${esc(h.label)}</b><small>${U.fmtDate(h.at)} · ${Object.keys(h.assign).length}명</small></div>
              <button class="btn btn-xs btn-ghost" data-act="toggle" data-id="${h.id}">${open === h.id ? "접기" : "보기"}</button>
              <button class="btn btn-xs btn-ghost" data-act="load" data-id="${h.id}" title="현재 자리로 불러오기">불러오기</button>
              <button class="btn btn-xs btn-ghost" data-act="rename" data-id="${h.id}" title="이름 바꾸기">${icon("edit")}</button>
              <button class="btn btn-xs btn-icon btn-ghost btn-danger" data-act="del-h" data-id="${h.id}">${icon("trash")}</button>
              ${open === h.id ? `<div style="flex-basis:100%">${SM.renderRoom(h.layout, { assign: h.assign, byId, size: "mini" })}</div>` : ""}
            </div>`).join("")}</div>` : UI.empty("history", "저장된 기록이 없어요", "교실 자리에서 ‘기록으로 저장’을 누르거나, 연간 계획을 ‘모두 기록에 저장’하세요.")}
            <hr class="divider">
            <div class="row"><button class="btn btn-sm" data-act="import-prev">${icon("upload")}작년·이전 자리 CSV로 기록 추가</button></div>
            <p class="help">CSV 형식: <span class="kbd">이름</span>,<span class="kbd">짝 이름</span> — 이전 짝 정보만으로도 ‘이전 짝 피하기’에 반영됩니다.</p>
          </div></div>
        <div class="card"><div class="card-head"><h3>${icon("archive")}자동 백업</h3><span class="sub">${desk ? "문서 폴더에 파일로 저장" : "이 브라우저에 최근 40개 보관"}</span></div>
          <div class="card-body">
            <div class="row" style="margin-bottom:12px"><button class="btn btn-sm btn-soft" data-act="snap">${icon("save")}지금 백업</button>${desk ? `<button class="btn btn-sm" data-act="folder">${icon("folder")}백업 폴더 열기</button>` : ""}</div>
            ${snaps.length ? `<div class="scroll-y">${snaps.map((s) => `<div class="list-item"><div class="meta"><b>${U.fmtDate(s.time)}</b><small>${esc(s.reason || "")} · ${Math.max(1, Math.round((s.size || 0) / 1024))}KB</small></div>
              <button class="btn btn-xs" data-act="restore" data-id="${esc(s.id)}">${icon("refresh")}복원</button>
              <button class="btn btn-xs btn-icon btn-ghost btn-danger" data-act="del-snap" data-id="${esc(s.id)}">${icon("trash")}</button></div>`).join("")}</div>`
              : `<p class="small muted">아직 백업이 없어요. 변경 후 10분마다 자동으로 만들어집니다.</p>`}
            ${desk ? `<p class="help">백업 위치: ${esc(Store.Platform.backupDir() || "")}</p>` : `<p class="help">웹 버전은 브라우저 저장소를 사용합니다. 브라우저 기록 삭제 시 사라질 수 있으니 가끔 <b>전체 백업 내보내기</b>로 파일을 보관하세요.</p>`}
          </div></div>
        <div class="card"><div class="card-head"><h3>${icon("file")}내보내기</h3></div>
          <div class="card-body stack">
            <button class="btn" data-act="export-class">${icon("download")}현재 학급만 내보내기 (.json)</button>
            <button class="btn" data-act="export-all">${icon("download")}모든 학급 전체 백업 (.json)</button>
            <button class="btn" data-act="export-hist">${icon("download")}배치 기록 CSV</button>
            <p class="help">학급 파일은 다른 컴퓨터의 짝꿍 플래너(맥·윈도우·웹)에서 그대로 불러올 수 있어요.</p>
          </div></div>
        <div class="card"><div class="card-head"><h3>${icon("users")}짝 이력</h3><span class="sub">저장된 기록 기준</span></div>
          <div class="card-body">${hist.length && list.length ? `<div style="overflow:auto"><div class="heat" style="grid-template-columns:70px repeat(${list.length}, 15px)">
            <div></div>${list.map((s) => `<div class="hl top">${esc(s.name)}</div>`).join("")}
            ${list.map((a) => `<div class="hl">${esc(a.name)}</div>${list.map((b) => { if (a.id === b.id) return '<div class="hc" style="background:var(--line)"></div>'; const v = ph.get(U.pairKey(a.id, b.id)) || 0; return `<div class="hc" title="${esc(a.name)}·${esc(b.name)} ${v}회" style="background:${v === 0 ? "var(--surface-3)" : v === 1 ? "#7b7bff" : "#e5484d"}"></div>`; }).join("")}`).join("")}
          </div></div>` : `<p class="small muted">기록이 쌓이면 누가 누구와 짝이었는지 한눈에 보여요.</p>`}</div></div>
      </div>
      <div class="card" style="margin-top:16px"><div class="card-body row between">
        <div><b>데이터 초기화</b><div class="small muted">모든 학급과 기록을 지웁니다. 지우기 전 자동 백업이 만들어집니다.</div></div>
        <button class="btn btn-danger" data-act="reset">${icon("trash")}모두 초기화</button>
      </div></div>`;
    },
    change(el) { if (el.dataset.on === "autoLock") { Store.state.settings.autoLockMin = Number(el.value); Store.commit(); } },
    actions: {
      toggle(el) { open = open === el.dataset.id ? null : el.dataset.id; UI.renderPage(); },
      load(el) {
        const c = Store.cls, h = c.room.history.find((x) => x.id === el.dataset.id);
        c.room.cur = { assign: U.clone(h.assign), layout: U.clone(h.layout), at: Date.now(), label: h.label };
        Store.commit(); UI.go("room"); UI.toast("기록을 현재 자리로 불러왔어요");
      },
      async rename(el) {
        const h = Store.cls.room.history.find((x) => x.id === el.dataset.id);
        const v = await UI.prompt("기록 이름", h.label); if (v) { h.label = v; Store.commit(); }
      },
      async "del-h"(el) {
        if (!(await UI.confirm("이 기록을 삭제할까요?\n삭제하면 ‘이전 짝 피하기’에서 빠집니다.", { danger: true, ok: "삭제" }))) return;
        const c = Store.cls; c.room.history = c.room.history.filter((x) => x.id !== el.dataset.id); Store.commit();
      },
      async snap() { await Store.snapshot("수동 백업"); UI.toast("백업했어요"); loadSnaps(); },
      folder() { Store.Platform.openFolder(); },
      async restore(el) {
        if (!(await UI.confirm("이 시점으로 되돌릴까요?\n현재 상태는 복원 전에 따로 백업됩니다.", { ok: "복원" }))) return;
        const raw = await Store.Platform.readSnapshot(el.dataset.id);
        if (!raw) return UI.toast("백업을 읽을 수 없어요", "err");
        let json;
        try { json = await Store.openText(raw, () => UI.askPassword("이 백업을 만들 때 쓴 비밀번호")); } catch (e) { return UI.toast(e.message, "err"); }
        if (json == null) return;
        await Store.snapshot("복원 전 상태");
        try { Store.replace(JSON.parse(json)); UI.applyTheme(); UI.toast("복원했어요"); loadSnaps(); } catch (e) { UI.toast("백업 파일이 손상되었어요", "err"); }
      },
      async "del-snap"(el) { await Store.Platform.deleteSnapshot(el.dataset.id); loadSnaps(); },
      "export-all"() { exportJSON(["짝꿍", "전체백업"], JSON.stringify(Store.state, null, 1)); },
      "export-class"() {
        const c = Store.cls;
        exportJSON([c.name, "백업"], JSON.stringify({ type: "jjakkung-class", version: 1, class: c }, null, 1));
      },
      "enc-on"() { encDialog("on"); },
      "enc-change"() { encDialog("change"); },
      "enc-off"() { encDialog("off"); },
      "export-hist"() {
        const c = Store.cls; const byId = new Map(c.students.map((s) => [s.id, s]));
        const rows = [["기록", "날짜", "분단", "줄", "번호", "이름", "짝"]];
        c.room.history.forEach((h) => {
          const partners = Room.partnersOf(h.layout, h.assign);
          SM.roomMap(h.layout).seats.forEach((s) => { const st = byId.get(h.assign[s.key]); if (st) rows.push([h.label, U.fmtDate(h.at, false), s.seg + 1, s.r + 1, st.no, st.name, (partners[st.id] || []).map((id) => byId.get(id)?.name).join(" ")]); });
        });
        U.download(U.fname(c.name, "배치기록") + ".csv", U.csv(rows), "text/csv;charset=utf-8");
      },
      async import() {
        const f = await U.readFile(".json"); if (!f) return;
        try {
          const text = await Store.openText(f.text, () => UI.askPassword("이 백업 파일을 만들 때 쓴 비밀번호"));
          if (text == null) return;
          const preview = JSON.parse(text);
          const isClass = preview && preview.type === "jjakkung-class";
          if (!(await UI.confirm(isClass ? `'${preview.class.name}' 학급을 새 학급으로 추가할까요?` : "백업 파일로 모든 자료를 바꿀까요?\n현재 상태는 먼저 자동 백업됩니다.", { ok: "불러오기" }))) return;
          await Store.snapshot("불러오기 전 상태");
          Store.importJSON(text); UI.applyTheme(); UI.toast("불러왔어요");
        } catch (e) { UI.toast(e.message || "파일을 읽을 수 없어요", "err"); }
      },
      async "import-prev"() {
        const f = await U.readFile(".csv,.txt,.tsv"); if (!f) return;
        const c = Store.cls; const byName = new Map(c.students.map((s) => [s.name, s.id]));
        const rows = U.parseTable(f.text);
        const assign = {}; const layout = { rows: Math.max(1, rows.length), segs: 1, per: 2, groupRows: 0, cells: {} };
        let r = 0, n = 0; const used = new Set();
        rows.forEach((row) => {
          const a = byName.get(row[0]), b = byName.get(row[1]);
          if (!a || used.has(a)) return;
          assign[r + "-0"] = a; used.add(a); n++;
          if (b && !used.has(b)) { assign[r + "-1"] = b; used.add(b); n++; }
          r++;
        });
        layout.rows = Math.max(1, r);
        if (!n) return UI.toast("명단과 일치하는 이름이 없어요", "err");
        const label = (await UI.prompt("기록 이름", "이전 짝 (가져옴)")) || "이전 짝 (가져옴)";
        c.room.history.push({ id: U.uid("h"), kind: "room", label, at: Date.now(), layout, assign });
        Store.commit(); UI.toast(`${n}명의 이전 짝 정보를 기록에 추가했어요`);
      },
      async reset() {
        if (!(await UI.confirm("정말 모든 학급과 기록을 지울까요?\n지우기 전 자동 백업이 만들어집니다.", { danger: true, ok: "모두 초기화" }))) return;
        await Store.snapshot("초기화 전 상태");
        const s = Store.newClass("우리 반");
        Store.replace({ version: 1, currentClassId: s.id, classes: [s], settings: Object.assign({}, Store.state.settings, { pin: "" }) });
        UI.unlocked = false; UI.go("home"); UI.toast("초기화했어요");
      },
    },
  };
  /* ---------- 자료 잠금(암호화) ---------- */
  function encCard() {
    const on = !!Store.enc, st = Store.state.settings;
    if (!Store.Crypt.ok) return `<div class="callout warn" style="margin-bottom:16px">${icon("alert")}<div>지금 접속한 주소(https가 아닌 주소)에서는 브라우저가 암호화 기능을 막아 <b>자료 잠금</b>을 쓸 수 없어요. https 주소나 데스크톱 앱을 이용해 주세요.</div></div>`;
    return `<div class="card" style="margin-bottom:16px"><div class="card-head"><h3>${icon("lock")}자료 잠금 (암호화)</h3><span class="badge ${on ? "ok" : "warn"}">${on ? "켜짐" : "꺼짐"}</span></div>
      <div class="card-body stack">
        <div class="enc-state"><div class="ico ${on ? "on" : "off"}">${icon(on ? "lock" : "unlock")}</div><div class="grow small">${on
          ? "학생 명단·배치 기록·자동 백업이 <b>AES-256 방식으로 암호화</b>되어 저장됩니다. 프로그램을 열 때마다 비밀번호가 필요하고, 비밀번호 없이는 저장된 파일을 열어 봐도 알아볼 수 없어요."
          : "지금은 자료가 이 컴퓨터에 <b>암호화 없이</b> 저장돼요. 여러 사람이 같은 컴퓨터·브라우저를 쓴다면 꼭 켜 두세요."}</div></div>
        ${on ? `<div class="row between"><span class="label">자동 잠금</span><select class="select input-sm" data-on="autoLock" style="width:190px">${[[0, "사용 안 함"], [5, "5분 동안 사용 없으면"], [10, "10분 동안 사용 없으면"], [30, "30분 동안 사용 없으면"], [60, "1시간 동안 사용 없으면"]].map(([v, t]) => `<option value="${v}" ${Number(st.autoLockMin) === v ? "selected" : ""}>${t}</option>`).join("")}</select></div>
          <div class="row"><button class="btn btn-primary" data-act="lock-now">${icon("lock")}지금 잠그기</button><button class="btn" data-act="enc-change">${icon("edit")}비밀번호 바꾸기</button><button class="btn btn-ghost btn-danger" data-act="enc-off">암호화 끄기</button></div>`
          : `<div class="row"><button class="btn btn-primary" data-act="enc-on">${icon("lock")}자료 잠금 켜기</button></div>`}
        <p class="help">비밀번호는 어디에도 저장되지 않아요. <b>잊으면 누구도(개발자도) 자료를 복구할 수 없으니</b> 꼭 기억하거나 안전한 곳에 적어 두세요.</p>
      </div></div>`;
  }
  function strength(v) {
    if (!v) return null;
    const digitsOnly = /^\d+$/.test(v);
    let sc = 0; if (v.length >= 6) sc++; if (v.length >= 10) sc++; if (/[a-zA-Z가-힣]/.test(v) && /\d/.test(v)) sc++; if (/[^a-zA-Z0-9가-힣]/.test(v)) sc++;
    if (v.length < 4) return ["danger", "너무 짧아요 (4자 이상)"];
    if (digitsOnly && v.length <= 6) return ["warn", "약함 — 숫자 4~6자리는 컴퓨터로 금방 풀릴 수 있어요. 엿보기를 막는 정도예요."];
    return sc >= 3 ? ["ok", "강함"] : sc >= 2 ? ["ok", "보통 — 쓸 만해요"] : ["warn", "약함 — 6자 이상, 영문과 숫자를 섞어 주세요"];
  }
  function encDialog(mode) {
    const title = { on: "자료 잠금 켜기", change: "비밀번호 바꾸기", off: "암호화 끄기" }[mode];
    const body = `
      ${mode !== "on" ? `<div class="field"><label>현재 비밀번호</label><input class="input" type="password" id="ed-cur" autocomplete="current-password"></div>` : `<p class="small muted" style="margin-top:0">켜면 저장된 자료와 기존 자동 백업까지 모두 암호화돼요. 다음에 프로그램을 열 때부터 비밀번호를 입력해야 합니다.</p>`}
      ${mode !== "off" ? `<div class="field" style="margin-top:10px"><label>${mode === "change" ? "새 비밀번호" : "비밀번호"}</label><input class="input" type="password" id="ed-new" autocomplete="new-password" placeholder="6자 이상, 영문+숫자 권장"></div>
        <div class="small" id="ed-hint" style="margin-top:6px;min-height:18px"></div>
        <div class="field" style="margin-top:6px"><label>비밀번호 확인</label><input class="input" type="password" id="ed-new2" autocomplete="new-password"></div>
        <label class="row small" style="margin-top:12px;align-items:flex-start;flex-wrap:nowrap;cursor:pointer"><input type="checkbox" id="ed-ok" style="margin-top:3px"><span>비밀번호를 잊으면 누구도 자료를 복구할 수 없다는 것을 이해했어요.</span></label>`
        : `<p class="small muted" style="margin:12px 0 0">암호화를 끄면 자료와 자동 백업이 다시 암호화 없이 저장돼요.</p>`}
      <div class="lk-msg" id="ed-msg" style="margin-top:8px"></div>`;
    const m = UI.modal({ title, body, foot: `<button class="btn" data-close>취소</button><button class="btn btn-primary" data-ok>${mode === "off" ? "암호화 끄기" : "저장"}</button>` });
    const q = (sel) => m.el.querySelector(sel), msg = q("#ed-msg");
    const colors = { ok: "var(--ok)", warn: "var(--warn)", danger: "var(--danger)" };
    if (q("#ed-new")) q("#ed-new").oninput = () => { const r = strength(q("#ed-new").value); q("#ed-hint").innerHTML = r ? `<span style="color:${colors[r[0]]};font-weight:700">● ${r[1]}</span>` : ""; };
    const fail = (t) => { msg.className = "lk-msg"; msg.textContent = t; };
    q("[data-ok]").onclick = async () => {
      const btn = q("[data-ok]");
      if (mode !== "on") { btn.disabled = true; msg.className = "lk-msg info"; msg.textContent = "확인 중…"; const ok = await Store.verifyPassword(q("#ed-cur").value); btn.disabled = false; if (!ok) return fail("현재 비밀번호가 맞지 않아요"); }
      if (mode !== "off") {
        const a = q("#ed-new").value, b = q("#ed-new2").value;
        if (a.length < 4) return fail("비밀번호는 4자 이상이어야 해요");
        if (a !== b) return fail("비밀번호 확인이 일치하지 않아요");
        if (!q("#ed-ok").checked) return fail("복구할 수 없다는 안내에 동의해 주세요");
        btn.disabled = true; msg.className = "lk-msg info"; msg.textContent = "암호화하는 중…";
        await Store.enableEncryption(a);
      } else { btn.disabled = true; msg.className = "lk-msg info"; msg.textContent = "해제하는 중…"; await Store.disableEncryption(); }
      m.close(); snaps = null; UI.render();
      UI.toast(mode === "off" ? "암호화를 껐어요" : mode === "on" ? "자료 잠금을 켰어요. 다음에 열 때부터 비밀번호가 필요해요" : "비밀번호를 바꿨어요");
    };
  }
  function exportJSON(parts, json) {
    const [who, what] = parts;
    if (!Store.enc) return U.download(U.fname(who, what) + ".json", json, "application/json");
    const m = UI.modal({ title: "백업 파일 내보내기", body: `<p class="small muted" style="margin-top:0">자료 잠금이 켜져 있어요. 백업 파일에도 학생 명단이 들어 있으니 암호화해서 저장하는 것을 권장해요. (불러올 때 같은 비밀번호가 필요해요)</p>
      <div class="stack"><button class="btn btn-lg btn-primary" data-v="enc">${icon("lock")}암호화해서 저장 (권장)</button><button class="btn btn-lg" data-v="plain">암호화 없이 저장</button></div>` });
    m.el.querySelectorAll("[data-v]").forEach((b) => (b.onclick = async () => {
      m.close();
      if (b.dataset.v === "enc") U.download(U.fname(who, what + "(암호)") + ".json", await Store.Crypt.seal(Store.enc, json), "application/json");
      else U.download(U.fname(who, what) + ".json", json, "application/json");
    }));
  }

  UI.register("data", P);
})();
