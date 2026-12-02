/* UI 셸 — 라우팅 · 사이드바 · 모달 · 토스트 · 드래그앤드롭 · 인쇄 */
(function () {
  const { $, esc, icon } = U;
  const NAV = [
    ["시작", [["home", "홈", "home"], ["students", "학생 명단", "users"]]],
    ["자리 배치", [["room", "교실 자리", "grid"], ["plan", "연간 계획", "calendar"], ["bus", "버스 자리", "bus"]]],
    ["편성 · 역할", [["teams", "모둠 · 팀", "team"], ["roles", "역할 배정", "roles"]]],
    ["관리", [["teacher", "교사 설정", "shield"], ["data", "기록 · 백업", "archive"], ["help", "도움말", "info"]]],
  ];

  const TEACHER_ONLY = ["teacher", "data", "help"]; // 학생 화면에서는 메뉴·접근 모두 숨김
  const BUG_URL = "https://script.google.com/macros/s/AKfycbxsRD7vRlEP9oKlvlDDPww8cYaDadTTIp1KrqYWSVU5qE5_gUh3bNUskBhHDlXH6FskvA/exec";
  const screenName = (id) => { for (const [, items] of NAV) for (const [k, name] of items) if (k === id) return name; return id; };
  const UI = {
    page: "home",
    pages: {},
    unlocked: false,
    register(id, mod) { this.pages[id] = mod; },
    go(id) {
      if (!this.pages[id]) return;
      this.page = id;
      try { sessionStorage.setItem("jj:page", id); } catch (e) { /* ignore */ }
      window.scrollTo(0, 0);
      this.render();
    },
    get teacherView() { return !Store.state.settings.studentView; },
    render() { this.renderSidebar(); this.renderPage(); },
    renderPage() {
      if (!this.teacherView && TEACHER_ONLY.includes(this.page)) this.page = "home";
      const mod = this.pages[this.page];
      const el = $("#page");
      const y = window.scrollY;
      try { el.innerHTML = mod.render(); } catch (e) { console.error(e); el.innerHTML = `<div class="callout danger">${icon("alert")}<div>화면을 그리는 중 오류가 발생했습니다: ${esc(e.message)}</div></div>`; }
      if (mod.after) mod.after(el);
      window.scrollTo(0, y);
      try { if (window.BugReporter) window.BugReporter.setContext({ screen: screenName(this.page) }); } catch (e) { /* 무시 */ }
    },
    renderSidebar() {
      const s = Store.state, c = Store.cls;
      const count = (id) => {
        if (id === "students") return Store.activeStudents().length;
        if (id === "data") return c.room.history.length || "";
        return "";
      };
      $("#sidebar").innerHTML = `
        <div class="brand"><div class="brand-logo">${U.logo()}</div><div><b>짝꿍 플래너</b><small>자리 · 모둠 · 역할 배정</small></div></div>
        <div class="class-switch">
          <select data-on="class-switch" aria-label="학급 선택">
            ${s.classes.map((k) => `<option value="${k.id}" ${k.id === c.id ? "selected" : ""}>${esc(k.name)}</option>`).join("")}
            <option disabled>──────────</option>
            <option value="__new">＋ 새 학급 추가</option>
            <option value="__rename">✎ 학급 이름 바꾸기</option>
            <option value="__dup">⧉ 학급 복제</option>
            ${s.classes.length > 1 ? `<option value="__del">🗑 현재 학급 삭제</option>` : ""}
          </select>${icon("down")}
        </div>
        <nav class="nav">
          ${NAV.map(([label, items]) => [label, items.filter(([id]) => this.teacherView || !TEACHER_ONLY.includes(id))]).filter(([, items]) => items.length).map(([label, items]) => `<div class="nav-label">${label}</div>` + items.map(([id, name, ic]) =>
            `<button class="${this.page === id ? "on" : ""}" data-act="go" data-id="${id}">${icon(id === "teacher" && s.settings.pin && !this.unlocked ? "lock" : ic)}<span>${name}</span>${count(id) !== "" ? `<span class="tag">${count(id)}</span>` : ""}</button>`).join("")).join("")}
        </nav>
        <div class="side-foot">
          <div class="save-state ${Store.dirty ? "saving" : ""}" id="save-state"><span class="dot"></span><span>${Store.dirty ? "저장 중…" : "자동 저장됨 · " + U.ago(Store.savedAt)}</span></div>
          <div class="side-tools">
            ${this.teacherView ? `<button class="btn btn-sm btn-ghost" data-act="to-student" title="학생에게 보여 줄 화면으로 전환 (교사 기능을 모두 숨김)">${icon("eyeoff")}<span class="small">학생 화면</span></button>` : ""}
            ${this.teacherView ? `<button class="btn btn-sm btn-ghost btn-icon" data-act="bug-report" title="오류 신고 · 개선 요청">🐞</button>` : ""}
            <button class="btn btn-sm btn-ghost btn-icon" data-act="toggle-theme" title="다크 모드">${icon(s.settings.theme === "dark" ? "sun" : "moon")}</button>
            ${Store.enc ? `<button class="btn btn-sm btn-ghost btn-icon" data-act="lock-now" title="지금 잠그기 (자료 암호화 잠금)">${icon("lock")}</button>` : ""}
          </div>
        </div>`;
    },
    updateSaveState() {
      const el = $("#save-state"); if (!el) return;
      el.className = "save-state " + (Store.dirty ? "saving" : "");
      el.lastElementChild.textContent = Store.dirty ? "저장 중…" : "자동 저장됨 · " + U.ago(Store.savedAt);
    },
    applyTheme() { document.documentElement.dataset.theme = Store.state.settings.theme === "dark" ? "dark" : "light"; },

    /* ---------- 모달 ---------- */
    modal({ title, body, foot = "", size = "", onOpen, onClose, dismiss = true }) {
      const back = document.createElement("div");
      back.className = "modal-back";
      back.innerHTML = `<div class="modal ${size}" role="dialog" aria-modal="true">
        <div class="modal-head"><h3>${esc(title)}</h3><button class="btn btn-ghost btn-icon btn-sm" data-close>${icon("x")}</button></div>
        <div class="modal-body">${body}</div>${foot ? `<div class="modal-foot">${foot}</div>` : ""}</div>`;
      $("#modal-root").appendChild(back);
      const close = (v) => { back.remove(); document.removeEventListener("keydown", onKey); onClose && onClose(v); };
      const onKey = (e) => { if (e.key === "Escape") close(null); };
      document.addEventListener("keydown", onKey);
      back.addEventListener("click", (e) => {
        if (e.target.closest("[data-close]") || (dismiss && e.target === back)) close(null);
      });
      const m = { el: back.firstElementChild, close };
      onOpen && onOpen(m);
      const f = back.querySelector("input:not([type=hidden]),textarea"); if (f) setTimeout(() => f.focus(), 30);
      return m;
    },
    confirm(msg, { ok = "확인", danger = false, title = "확인" } = {}) {
      return new Promise((res) => {
        const m = this.modal({
          title, body: `<p style="margin:0;white-space:pre-line">${esc(msg)}</p>`,
          foot: `<button class="btn" data-close>취소</button><button class="btn ${danger ? "btn-danger" : "btn-primary"}" data-ok>${ok}</button>`,
          onClose: (v) => res(!!v),
        });
        m.el.querySelector("[data-ok]").onclick = () => m.close(true);
      });
    },
    prompt(title, value = "", { label = "", placeholder = "", ok = "확인", type = "text" } = {}) {
      return new Promise((res) => {
        const m = this.modal({
          title, body: `<div class="field">${label ? `<label>${esc(label)}</label>` : ""}<input class="input" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}" autocomplete="off"></div>`,
          foot: `<button class="btn" data-close>취소</button><button class="btn btn-primary" data-ok>${ok}</button>`,
          onClose: (v) => res(v == null ? null : v),
        });
        const inp = m.el.querySelector("input");
        const done = () => m.close(inp.value.trim());
        m.el.querySelector("[data-ok]").onclick = done;
        inp.onkeydown = (e) => { if (e.key === "Enter") done(); };
      });
    },
    toast(msg, type = "ok") {
      const t = document.createElement("div");
      t.className = "toast " + type;
      t.innerHTML = `${icon(type === "err" ? "alert" : type === "info" ? "info" : "check")}<span>${esc(msg)}</span>`;
      $("#toast-root").appendChild(t);
      setTimeout(() => { t.style.transition = "opacity .3s"; t.style.opacity = "0"; }, 2400);
      setTimeout(() => t.remove(), 2800);
    },

    /* ---------- 공통 조각 ---------- */
    chip(st, { drag = "", extra = "", cls = "" } = {}) {
      if (!st) return "";
      const star = st.leader && this.teacherView ? `<span class="star">${icon("star")}</span>` : "";
      return `<div class="chip ${st.gender === "F" ? "F" : "M"} ${cls}" ${drag ? `data-drag="${drag}"` : ""} data-sid="${st.id}"><span class="no">${esc(st.no || "·")}</span>${esc(st.name)}${star}${extra}</div>`;
    },
    seatMarks(rules) {
      const fixed = new Set(rules.fixed.map((f) => f.sid));
      const zone = new Set(rules.zones.map((f) => f.sid));
      return (st) => {
        if (!UI.teacherView) return "";
        let h = "";
        if (st.leader) h += icon("star", "star");
        if (fixed.has(st.id)) h += icon("pin", "pin");
        else if (zone.has(st.id)) h += icon("target", "pin");
        else if (st.front) h += icon("eye", "pin");
        return h;
      };
    },
    switchRow(key, on, title, desc = "", attr = "data-on") {
      return `<label class="switch"><span class="txt"><b>${title}</b>${desc ? `<small>${desc}</small>` : ""}</span><input type="checkbox" ${attr}="${key}" ${on ? "checked" : ""}><span class="tg"></span></label>`;
    },
    stepper(key, val, min, max) {
      return `<span class="stepper"><button data-act="step" data-key="${key}" data-d="-1" data-min="${min}" data-max="${max}">−</button><span>${val}</span><button data-act="step" data-key="${key}" data-d="1" data-min="${min}" data-max="${max}">+</button></span>`;
    },
    studentOptions(selected = "", list) {
      return Store.sortedStudents(list).map((s) => `<option value="${s.id}" ${s.id === selected ? "selected" : ""}>${esc((s.no ? s.no + ". " : "") + s.name)}</option>`).join("");
    },
    /* 지키지 못한 조건을 사람이 읽을 수 있게 */
    issueList(issues, layout) {
      if (!this.teacherView || !issues || !issues.length) return "";
      const nm = (id) => { const s = Store.student(id); return s ? esc(s.name) : "?"; };
      const where = (k) => (k && layout ? esc(Room.seatLabel(layout, k)) : "");
      const LV = { 1: "짝", 2: "모둠", 3: "근처" };
      const T = {
        fixed: (i) => [1, `<b>${nm(i.a)}</b> 고정 자리에 앉히지 못함`],
        front: (i) => [2, `<b>${nm(i.a)}</b> 앞자리 배려를 다 지키지 못함 (${where(i.key)})`],
        zone: (i) => [2, `<b>${nm(i.a)}</b> 지정 구역 밖 (${where(i.key)})`],
        sep: (i) => [3, `<b>${nm(i.a)}</b>·<b>${nm(i.b)}</b> 떨어뜨리기(${LV[i.level] || "짝"}) 못 지킴`],
        together: (i) => [4, `<b>${nm(i.a)}</b>·<b>${nm(i.b)}</b> 같은 짝으로 앉히지 못함`],
        gender: (i) => [5, `<b>${nm(i.a)}</b> 다른 성별 자리에 앉음`],
        rule: (i) => [5, `<b>${nm(i.a)}</b>·<b>${nm(i.b)}</b> 짝 성별 규칙과 다름`],
      };
      const rows = issues.map((i) => (T[i.type] ? T[i.type](i) : [9, i.type])).sort((a, b) => a[0] - b[0]);
      const shown = rows.slice(0, 8);
      return `<div class="issues"><div class="label" style="margin-bottom:4px">지키지 못한 조건 (우선순위가 높은 조건을 먼저 지켰어요)</div>${shown.map(([p, t]) => `<div class="issue"><span class="pr">${p}</span><span>${t}</span></div>`).join("")}${rows.length > shown.length ? `<div class="tiny muted">외 ${rows.length - shown.length}건</div>` : ""}</div>`;
    },
    precheckList(list) {
      if (!this.teacherView || !list || !list.length) return "";
      return `<div class="stack" style="gap:6px">${list.map((p) => `<div class="callout ${p.level === "error" ? "danger" : p.level === "warn" ? "warn" : ""}" style="padding:8px 12px">${icon(p.level === "info" ? "info" : "alert")}<div class="small">${esc(p.msg)}</div></div>`).join("")}</div>`;
    },
    empty(ic, title, desc, btn = "") {
      return `<div class="empty"><div class="ill">${icon(ic)}</div><h3>${title}</h3><p>${desc}</p>${btn}</div>`;
    },

    /* ---------- 인쇄 ---------- */
    print(html, name) {
      const root = $("#print-root");
      const prevTheme = document.documentElement.dataset.theme;
      document.documentElement.dataset.theme = "light";
      setTimeout(() => {
        root.innerHTML = html;
        document.title = name || "짝꿍 플래너"; // 'PDF로 저장' 시 기본 파일명이 됨
        window.print();
        setTimeout(() => { root.innerHTML = ""; document.documentElement.dataset.theme = prevTheme; document.title = "짝꿍 플래너"; }, 400);
      }, 80);
    },
    printPage(title, meta, body, cls = "") {
      return `<section class="print-page ${cls}"><h1>${esc(title)}</h1><div class="pmeta">${esc(meta)}</div>${body}</section>`;
    },

    /* ---------- 발표(크게 보기) 모드 ---------- */
    present(on) {
      document.body.classList.toggle("present", on);
      if (on && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
      if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    },
  };

  /* ---------- 드래그 앤 드롭 (포인터 기반: 마우스·터치 공통) ---------- */
  const DnD = {
    st: null, justDropped: 0,
    init() {
      document.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        const src = e.target.closest("[data-drag]");
        if (!src || e.target.closest("input,select,textarea,[data-nodrag]")) return;
        this.st = { x: e.clientX, y: e.clientY, src, payload: src.dataset.drag, active: false, target: null };
        window.addEventListener("pointermove", this.move);
        window.addEventListener("pointerup", this.up);
        window.addEventListener("pointercancel", this.cancel);
      });
      document.addEventListener("click", (e) => {
        if (Date.now() - this.justDropped < 250) { e.stopPropagation(); e.preventDefault(); }
      }, true);
    },
    move: (e) => {
      const st = DnD.st; if (!st) return;
      if (!st.active) {
        if (Math.hypot(e.clientX - st.x, e.clientY - st.y) < 6) return;
        st.active = true;
        const r = st.src.getBoundingClientRect();
        st.dx = st.x - r.left; st.dy = st.y - r.top;
        const g = st.src.cloneNode(true);
        g.classList.add("dnd-ghost"); g.classList.remove("sel");
        g.style.width = r.width + "px"; g.style.height = r.height + "px";
        document.body.appendChild(g); st.ghost = g;
        st.src.classList.add("dnd-src"); document.body.classList.add("dragging");
      }
      e.preventDefault();
      st.ghost.style.left = e.clientX - st.dx + "px"; st.ghost.style.top = e.clientY - st.dy + "px";
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const t = el && el.closest("[data-drop]");
      if (t !== st.target) { if (st.target) st.target.classList.remove("drop-on"); if (t && t !== st.src) t.classList.add("drop-on"); st.target = t; }
      if (e.clientY < 60) window.scrollBy(0, -14); else if (e.clientY > window.innerHeight - 60) window.scrollBy(0, 14);
    },
    up: (e) => {
      const st = DnD.st; DnD.cleanup();
      if (!st || !st.active) return;
      DnD.justDropped = Date.now();
      if (st.target && st.target !== st.src) {
        const modal = st.target.closest(".modal");
        const mod = UI.pages[UI.page];
        if (modal && modal.__drop) modal.__drop(st.payload, st.target.dataset.drop, e);
        else if (mod && mod.drop) mod.drop(st.payload, st.target.dataset.drop, e);
      }
    },
    cancel: () => DnD.cleanup(),
    cleanup() {
      const st = this.st; this.st = null;
      window.removeEventListener("pointermove", this.move);
      window.removeEventListener("pointerup", this.up);
      window.removeEventListener("pointercancel", this.cancel);
      if (!st) return;
      if (st.ghost) st.ghost.remove();
      if (st.target) st.target.classList.remove("drop-on");
      st.src.classList.remove("dnd-src"); document.body.classList.remove("dragging");
    },
  };

  /* ---------- 전역 이벤트 위임 ---------- */
  const globalActs = {
    go: (el) => UI.go(el.dataset.id),
    "toggle-theme": () => { const s = Store.state.settings; s.theme = s.theme === "dark" ? "light" : "dark"; UI.applyTheme(); Store.commit(); },
    "to-student": () => UI.toStudent(),
    "toggle-view": () => UI.toStudent(),
    "lock-now": () => UI.lockNow(),
    "bug-report": () => UI.bugReport(),
    "present-on": () => UI.present(true),
    "present-off": () => UI.present(false),
    step: (el) => {
      const mod = UI.pages[UI.page];
      if (mod && mod.step) mod.step(el.dataset.key, Number(el.dataset.d), Number(el.dataset.min), Number(el.dataset.max));
    },
  };
  async function classSwitch(el) {
    const v = el.value, s = Store.state, c = Store.cls;
    if (v === "__new") {
      const name = await UI.prompt("새 학급", "", { label: "학급 이름", placeholder: "예) 6학년 2반, 과학 동아리" });
      if (name) { const k = Store.newClass(name); s.classes.push(k); s.currentClassId = k.id; Store.commit(); UI.toast("새 학급을 만들었습니다"); }
      else UI.renderSidebar();
    } else if (v === "__rename") {
      const name = await UI.prompt("학급 이름 바꾸기", c.name, { label: "학급 이름" });
      if (name) { c.name = name; Store.commit(); } else UI.renderSidebar();
    } else if (v === "__dup") {
      const k = U.clone(c); k.id = U.uid("c"); k.name = c.name + " (복사본)"; s.classes.push(k); s.currentClassId = k.id; Store.commit(); UI.toast("학급을 복제했습니다");
    } else if (v === "__del") {
      if (await UI.confirm(`'${c.name}' 학급의 모든 자료를 삭제할까요?\n삭제 전 자동 백업이 만들어집니다.`, { danger: true, ok: "삭제" })) {
        await Store.snapshot(`'${c.name}' 삭제 전`);
        s.classes = s.classes.filter((k) => k.id !== c.id); s.currentClassId = s.classes[0].id; Store.commit();
      } else UI.renderSidebar();
    } else { s.currentClassId = v; UI.unlocked = false; Store.commit(); }
  }

  /* 자료 잠금: 저장을 마친 뒤 메모리를 비우고 잠금 화면으로 */
  /* 학생 화면 ↔ 교사 화면
     학생 화면에서는 교사 기능이 있다는 흔적(메뉴·버튼·문구)을 모두 숨기고,
     교사 화면으로 돌아오는 방법은 '페이지 제목을 빠르게 세 번 누르기' 또는 Alt+Shift+T (PIN이 있으면 PIN 확인) */
  UI.toStudent = async () => {
    const ok = await UI.confirm("학생 화면으로 바꿀까요?\n\n교사 설정·기록 메뉴와 리더·고정·배려 표시, 조건 점검 문구가 모두 사라져 학생에게 보여 줘도 안전해요.\n\n교사 화면으로 돌아오려면 화면 위쪽 큰 제목(홈에서는 보라색 배너 제목)을 빠르게 세 번 누르세요.\n(키보드: Alt + Shift + T" + (Store.state.settings.pin ? ", PIN 필요)" : ")"), { ok: "학생 화면으로", title: "학생 화면" });
    if (!ok) return;
    Store.state.settings.studentView = true; UI.unlocked = false;
    if (TEACHER_ONLY.includes(UI.page)) UI.page = "home";
    Store.commit();
  };
  UI.toTeacher = async () => {
    const s = Store.state.settings;
    if (s.pin) {
      const v = await UI.prompt("확인", "", { label: "PIN", type: "password", ok: "확인" });
      if (v == null) return;
      if (U.hash(v) !== s.pin) return UI.toast("맞지 않아요", "err");
      UI.unlocked = true;
    }
    s.studentView = false; Store.commit();
  };

  /* 오류 신고: 위젯이 있으면 앱 안에서, 없으면(오프라인 등) 기본 브라우저로 신고 페이지 열기 */
  // 보안: 외부 위젯(오류 취합 센터)은 앱 시작 때가 아니라 '오류 신고'를 누를 때만 불러옴
  let bugLoad = null;
  const hideBugFab = () => { for (const el of document.body.children) { const fab = el.shadowRoot && el.shadowRoot.querySelector(".fab"); if (fab) { fab.style.display = "none"; return true; } } return false; };
  const loadBugWidget = () => bugLoad || (bugLoad = new Promise((res, rej) => {
    if (window.BugReporter) return res();
    const s = document.createElement("script");
    s.src = BUG_URL + "?asset=widget.js";
    s.dataset.app = "seat-select"; s.dataset.version = window.APP_VERSION || "1.0.0"; s.dataset.button = "false";
    s.onload = () => (window.BugReporter ? res() : rej());
    s.onerror = () => { bugLoad = null; rej(); };
    setTimeout(() => { if (!window.BugReporter) { bugLoad = null; rej(); } }, 8000);
    document.head.appendChild(s);
  }));
  UI.bugReport = async () => {
    try {
      await loadBugWidget(); hideBugFab();
      window.BugReporter.setContext({ screen: screenName(UI.page) });
      return window.BugReporter.open();
    } catch (e) { /* 위젯을 못 불러오면 브라우저로 */ }
    const url = `${BUG_URL}?app=seat-select&v=${encodeURIComponent(window.APP_VERSION || "1.0.0")}&where=${encodeURIComponent(screenName(UI.page))}`;
    window.open(url, "_blank", "noopener");
  };

  UI.lockNow = async () => {
    if (!Store.enc) return;
    await Store.saveNow();
    await Store.Platform.flushLatest();
    location.reload();
  };
  UI.askPassword = (label = "이 자료를 암호화할 때 쓴 비밀번호") => UI.prompt("암호화된 자료", "", { label, type: "password", ok: "열기" });

  UI.init = () => {
    DnD.init();
    document.addEventListener("click", (e) => {
      const el = e.target.closest("[data-act]");
      if (!el) return;
      const act = el.dataset.act;
      const mod = UI.pages[UI.page];
      if (mod && mod.actions && mod.actions[act]) { e.preventDefault(); mod.actions[act](el, e); }
      else if (globalActs[act]) { e.preventDefault(); globalActs[act](el, e); }
    });
    const onChange = (e) => {
      const el = e.target.closest("[data-on]");
      if (!el) return;
      if (el.dataset.on === "class-switch") { if (e.type === "change") classSwitch(el); return; }
      const mod = UI.pages[UI.page];
      if (mod && mod.change) mod.change(el, e);
    };
    document.addEventListener("change", onChange);
    document.addEventListener("input", (e) => { const el = e.target.closest("[data-live]"); if (el) { const mod = UI.pages[UI.page]; if (mod && mod.live) mod.live(el, e); } });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && document.body.classList.contains("present")) UI.present(false);
      if (e.altKey && e.shiftKey && e.code === "KeyT" && !UI.teacherView) { e.preventDefault(); UI.toTeacher(); }
    });
    // 숨은 복귀: 페이지 제목(또는 로고)을 빠르게 세 번
    let taps = [];
    document.addEventListener("click", (e) => {
      if (UI.teacherView || !e.target.closest(".page-head h1, .hero h2, .brand-logo, .present-title")) return;
      const now = Date.now(); taps = taps.filter((t) => now - t < 900); taps.push(now);
      if (taps.length >= 3) { taps = []; UI.toTeacher(); }
    });
    document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) document.body.classList.remove("present"); });
    Store.on((ev) => {
      if (ev === "render") UI.render();
      else UI.updateSaveState();
    });
    setInterval(() => UI.updateSaveState(), 20000);
  };

  window.UI = UI;
  window.DnD = DnD;
})();
