/* 교사 전용 설정 — 떨어뜨리기 · 함께 앉히기 · 자리 고정 · 구역 지정 · 리더 · 잠금 */
(function () {
  const { esc, icon } = U;
  const LV = { 1: ["짝 금지", "옆자리(짝)만 피함"], 2: ["모둠 금지", "짝·같은 모둠 모두 피함"], 3: ["근처 금지", "짝·모둠·앞뒤 자리까지 피함"] };
  let sepLevel = 2;
  const name = (id) => { const s = Store.student(id); return s ? `${s.no ? s.no + ". " : ""}${s.name}` : "(삭제된 학생)"; };

  function lockView() {
    return `<div class="lock-screen card"><div class="card-body" style="padding:34px 28px">
      <div class="ill">${icon("lock")}</div>
      <h2 style="margin:0 0 6px">교사 전용 설정</h2>
      <p class="muted" style="margin:0 0 18px">학생들이 볼 수 없도록 잠겨 있어요. 비밀번호(PIN)를 입력하세요.</p>
      <input class="input pin-input" type="password" inputmode="numeric" maxlength="8" id="pin" autocomplete="off">
      <div style="margin-top:14px"><button class="btn btn-primary" data-act="unlock">${icon("unlock")}잠금 해제</button></div>
    </div></div>`;
  }

  function pickRoom(title, { multi, initial = [], presets = false }) {
    return new Promise((resolve) => {
      const c = Store.cls; const picked = new Set(initial);
      const byId = new Map(c.students.map((s) => [s.id, s]));
      const draw = () => SM.renderRoom(c.layout, { assign: c.room.cur && SM.sig(c.room.cur.layout) === SM.sig(c.layout) ? c.room.cur.assign : {}, byId, picked, size: "compact", flip: c.layout.view === "teacher", vacantText: "선택" }).replace('class="room', 'class="room pick');
      const m = UI.modal({
        title, size: "wide",
        body: `${presets ? `<div class="row" style="margin-bottom:10px"><span class="label">빠른 선택</span>${[1, 2, 3].map((n) => `<button class="btn btn-xs" data-front="${n}">앞 ${n}줄</button>`).join("")}<button class="btn btn-xs" data-mid>가운데 분단</button><button class="btn btn-xs" data-near>교탁 가까이</button><button class="btn btn-xs btn-ghost" data-clear>선택 지우기</button></div>` : ""}
          <p class="small muted" style="margin:0 0 6px">${multi ? "학생이 앉을 수 있는 자리를 모두 클릭하세요. 이 안에서 무작위로 배정됩니다." : "고정할 자리를 하나 클릭하세요."}</p>
          <div id="pick-room">${draw()}</div>`,
        foot: `<span class="grow small muted" id="pick-count"></span><button class="btn" data-close>취소</button><button class="btn btn-primary" data-ok>${icon("check")}선택 완료</button>`,
        onClose: (v) => resolve(v || null),
      });
      const box = m.el.querySelector("#pick-room"); const cnt = m.el.querySelector("#pick-count");
      const redraw = () => { box.innerHTML = draw(); cnt.textContent = picked.size ? `${picked.size}개 자리 선택됨` : ""; };
      redraw();
      box.addEventListener("click", (e) => {
        const s = e.target.closest("[data-seat]"); if (!s) return;
        const k = s.dataset.seat;
        if (multi) { picked.has(k) ? picked.delete(k) : picked.add(k); } else { picked.clear(); picked.add(k); }
        redraw();
      });
      const map = SM.roomMap(c.layout);
      const setTo = (fn) => { picked.clear(); map.seats.filter(fn).forEach((s) => picked.add(s.key)); redraw(); };
      m.el.querySelectorAll("[data-front]").forEach((b) => (b.onclick = () => setTo((s) => s.r < Number(b.dataset.front))));
      const mid = m.el.querySelector("[data-mid]"); if (mid) mid.onclick = () => setTo((s) => s.side === 1);
      const near = m.el.querySelector("[data-near]"); if (near) near.onclick = () => setTo((s) => s.r < 2 && s.side === 1);
      const clr = m.el.querySelector("[data-clear]"); if (clr) clr.onclick = () => { picked.clear(); redraw(); };
      m.el.querySelector("[data-ok]").onclick = () => m.close(Array.from(picked));
    });
  }

  const P = {
    render() {
      const s = Store.state.settings, c = Store.cls, r = c.rules;
      if (s.pin && !UI.unlocked) return `<div class="page-head"><div><h1>교사 설정</h1></div></div>${lockView()}`;
      if (s.studentView) return `<div class="page-head"><div><h1>교사 설정</h1></div></div><div class="card">${UI.empty("eyeoff", "학생 화면 모드입니다", "교사 설정은 교사 화면에서만 볼 수 있어요.", `<button class="btn btn-primary" data-act="toggle-view">${icon("eye")}교사 화면으로 전환</button>`)}</div>`;
      const opts = UI.studentOptions("", Store.activeStudents());
      const leaders = Store.sortedStudents().filter((x) => x.leader);
      return `
      <div class="page-head">
        <div><h1>교사 설정</h1><p>학생에게 보이지 않는 배치 규칙입니다. 교실·연간 계획·버스·팀 편성에 함께 적용돼요.</p></div>
        ${s.pin ? `<div class="actions"><button class="btn" data-act="lock">${icon("lock")}지금 잠그기</button></div>` : ""}
      </div>
      ${!s.pin ? `<div class="callout" style="margin-bottom:16px">${icon("info")}<div>수업 중 화면을 띄울 때는 사이드바의 <b>학생 화면</b>으로 바꾸면 교사 기능이 모두 숨겨져요. 이 화면 자체를 잠그고 싶으면 아래 <b>잠금 · 학생 화면</b>에서 <b>PIN 잠금</b>을 켜세요(기본은 꺼짐).</div></div>` : ""}
      ${!Store.enc ? `<div class="callout warn" style="margin-bottom:16px">${icon("lock")}<div class="grow">PIN 잠금은 이 화면만 가립니다. 학생 명단 등 <b>저장된 자료 전체를 보호</b>하려면 <b>자료 잠금(암호화)</b>을 켜세요.</div><button class="btn btn-sm" data-act="go" data-id="data">설정하기</button></div>` : ""}
      ${priorityCard(c)}
      <div class="grid-2" style="margin-top:16px">
        ${screenCard()}
        ${frontCard(c, opts)}
        <div class="card"><div class="card-head"><h3>${icon("unlink")}떨어뜨리기</h3><span class="sub">함께 앉으면 안 되는 학생</span></div>
          <div class="card-body stack">
            <div class="row"><select class="select grow" id="sep-a"><option value="">학생 A</option>${opts}</select><select class="select grow" id="sep-b"><option value="">학생 B</option>${opts}</select></div>
            <div class="seg block">${[1, 2, 3].map((l) => `<button class="${sepLevel === l ? "on" : ""}" data-act="sep-level" data-l="${l}" title="${LV[l][1]}">${LV[l][0]}</button>`).join("")}</div>
            <p class="help" style="margin:0">${LV[sepLevel][1]} · 팀·버스 편성에서는 같은 팀/짝이 되지 않습니다.</p>
            <button class="btn btn-soft" data-act="add-sep">${icon("plus")}규칙 추가</button>
            <div class="rule-list">${r.separate.map((x) => `<div class="rule"><span class="ico sep">${icon("unlink")}</span><div class="txt"><b>${esc(name(x.a))}</b> ↔ <b>${esc(name(x.b))}</b> <span class="badge danger">${LV[x.level || 1][0]}</span></div><button class="btn btn-xs btn-icon btn-ghost" data-act="del" data-k="separate" data-id="${x.id}">${icon("x")}</button></div>`).join("") || '<p class="small muted" style="margin:0">아직 규칙이 없어요.</p>'}</div>
          </div></div>
        <div class="card"><div class="card-head"><h3>${icon("link")}함께 앉히기</h3><span class="sub">도움이 필요한 학생 · 도우미 짝</span></div>
          <div class="card-body stack">
            <div class="row"><select class="select grow" id="tog-a"><option value="">학생 A</option>${opts}</select><select class="select grow" id="tog-b"><option value="">학생 B</option>${opts}</select></div>
            <p class="help" style="margin:0">교실·버스에서는 짝으로, 팀 편성에서는 같은 팀으로 배치합니다. (이전 짝 피하기보다 우선)</p>
            <button class="btn btn-soft" data-act="add-tog">${icon("plus")}규칙 추가</button>
            <div class="rule-list">${r.together.map((x) => `<div class="rule"><span class="ico tog">${icon("link")}</span><div class="txt"><b>${esc(name(x.a))}</b> + <b>${esc(name(x.b))}</b></div><button class="btn btn-xs btn-icon btn-ghost" data-act="del" data-k="together" data-id="${x.id}">${icon("x")}</button></div>`).join("") || '<p class="small muted" style="margin:0">아직 규칙이 없어요.</p>'}</div>
          </div></div>
        <div class="card"><div class="card-head"><h3>${icon("pin")}특정 자리 고정</h3><span class="sub">항상 같은 자리</span></div>
          <div class="card-body stack">
            <div class="row"><select class="select grow" id="fix-s"><option value="">학생 선택</option>${opts}</select><button class="btn btn-soft" data-act="add-fix">${icon("seat")}자리 고르기</button></div>
            <p class="help" style="margin:0">시력·청력·건강 문제 등으로 자리가 정해져야 하는 학생. 교실 배치와 연간 계획에 적용됩니다.</p>
            <div class="rule-list">${r.fixed.map((x) => `<div class="rule"><span class="ico fix">${icon("pin")}</span><div class="txt"><b>${esc(name(x.sid))}</b> → ${esc(Room.seatLabel(c.layout, x.key))}${SM.roomMap(c.layout).at[x.key] == null ? ' <span class="badge danger">자리 없음</span>' : ""}</div><button class="btn btn-xs btn-icon btn-ghost" data-act="del" data-k="fixed" data-id="${x.id}">${icon("x")}</button></div>`).join("") || '<p class="small muted" style="margin:0">고정된 학생이 없어요.</p>'}</div>
          </div></div>
        <div class="card"><div class="card-head"><h3>${icon("target")}구역 안에서 임의 배정</h3><span class="sub">예: 앞 2줄 중 아무 자리</span></div>
          <div class="card-body stack">
            <div class="row"><select class="select grow" id="zone-s"><option value="">학생 선택</option>${opts}</select><button class="btn btn-soft" data-act="add-zone">${icon("target")}구역 고르기</button></div>
            <p class="help" style="margin:0">정해진 구역 안에서만 무작위로 자리가 바뀝니다. 매달 같은 자리에 고정되지 않아 자연스러워요.</p>
            <div class="rule-list">${r.zones.map((x) => `<div class="rule"><span class="ico zone">${icon("target")}</span><div class="txt"><b>${esc(name(x.sid))}</b> → ${x.keys.length}개 자리 중 무작위</div><button class="btn btn-xs btn-ghost" data-act="edit-zone" data-id="${x.id}">수정</button><button class="btn btn-xs btn-icon btn-ghost" data-act="del" data-k="zones" data-id="${x.id}">${icon("x")}</button></div>`).join("") || '<p class="small muted" style="margin:0">지정된 구역이 없어요.</p>'}</div>
          </div></div>
        <div class="card"><div class="card-head"><h3>${icon("star")}리더 배치</h3><span class="sub">리더십 학생 ${leaders.length}명</span></div>
          <div class="card-body stack">
            ${UI.switchRow("leaderSpread", c.room.opts.leaderSpread, "교실: 모둠(분단)마다 리더 고르게", "4인 모둠이면 모둠당 리더 1명이 되도록")}
            ${UI.switchRow("teamLeader", c.teams.opts.leaderSpread, "팀 편성: 팀마다 리더 고르게")}
            <div class="chips">${leaders.map((x) => UI.chip(x)).join("") || '<span class="small muted">학생 명단에서 ★를 눌러 리더를 지정하세요.</span>'}</div>
            ${c.layout.groupRows ? (() => { const g = SM.roomMap(c.layout).groups.length; return `<div class="callout ${leaders.length >= g ? "ok" : "warn"}">${icon(leaders.length >= g ? "check" : "alert")}<div>모둠 ${g}개 · 리더 ${leaders.length}명 ${leaders.length >= g ? "— 모든 모둠에 리더를 둘 수 있어요." : `— 리더가 ${g - leaders.length}명 부족해요.`}</div></div>`; })() : ""}
            <button class="btn btn-sm btn-ghost" data-act="go" data-id="students">${icon("users")}리더 지정하러 가기</button>
          </div></div>
        <div class="card"><div class="card-head"><h3>${icon("info")}메모 · 참고</h3></div>
          <div class="card-body stack small">
            ${Store.sortedStudents().filter((x) => x.note).map((x) => `<div class="rule"><div class="txt"><b>${esc(x.name)}</b> <span class="muted">${esc(x.note)}</span></div></div>`).join("") || '<p class="muted" style="margin:0">학생 명단의 ‘메모’ 칸에 적은 내용이 여기에 모여 보여요.</p>'}
          </div></div>
      </div>`;
    },
    after(el) { const p = el.querySelector("#pin"); if (p) { p.focus(); p.onkeydown = (e) => { if (e.key === "Enter") P.actions.unlock(); }; } },
    change(el) {
      if (el.dataset.on === "startStudent") { Store.state.settings.startStudent = el.checked; Store.commit(); return; }
      if (el.dataset.on === "pinOn") { togglePin(el.checked); return; }
      if (el.dataset.on === "fr-reason") { const st = Store.student(el.closest("[data-sid]").dataset.sid); st.frontReason = el.value; Store.commit({ render: false }); return; }
      const c = Store.cls, k = el.dataset.on;
      if (k === "leaderSpread") c.room.opts.leaderSpread = el.checked;
      if (k === "teamLeader") c.teams.opts.leaderSpread = el.checked;
      Store.commit();
    },
    actions: {
      unlock() {
        const v = document.getElementById("pin").value;
        if (U.hash(v) === Store.state.settings.pin) { UI.unlocked = true; UI.render(); }
        else { UI.toast("PIN이 맞지 않아요", "err"); document.getElementById("pin").value = ""; }
      },
      lock() { UI.unlocked = false; UI.render(); },
      async "pin-change"() { if (await setPin("새 PIN")) UI.toast("PIN을 바꿨어요"); },
      "hprio-up"(el) { moveHard(Number(el.dataset.i), -1); },
      "hprio-down"(el) { moveHard(Number(el.dataset.i), 1); },
      "sep-level"(el) { sepLevel = Number(el.dataset.l); UI.renderPage(); },
      "add-sep"() {
        const a = document.getElementById("sep-a").value, b = document.getElementById("sep-b").value;
        if (!a || !b || a === b) return UI.toast("서로 다른 두 학생을 골라 주세요", "err");
        const r = Store.cls.rules; r.separate = r.separate.filter((x) => U.pairKey(x.a, x.b) !== U.pairKey(a, b));
        r.together = r.together.filter((x) => U.pairKey(x.a, x.b) !== U.pairKey(a, b));
        r.separate.push({ id: U.uid("rs"), a, b, level: sepLevel }); Store.commit();
      },
      "add-tog"() {
        const a = document.getElementById("tog-a").value, b = document.getElementById("tog-b").value;
        if (!a || !b || a === b) return UI.toast("서로 다른 두 학생을 골라 주세요", "err");
        const r = Store.cls.rules;
        if (r.together.some((x) => x.a === a || x.b === a || x.a === b || x.b === b)) UI.toast("한 학생이 여러 ‘함께 앉히기’에 있으면 모두 지키기 어려울 수 있어요", "info");
        r.separate = r.separate.filter((x) => U.pairKey(x.a, x.b) !== U.pairKey(a, b));
        r.together.push({ id: U.uid("rt"), a, b }); Store.commit();
      },
      async "add-fix"() {
        const sid = document.getElementById("fix-s").value; if (!sid) return UI.toast("학생을 먼저 골라 주세요", "err");
        const keys = await pickRoom(`${Store.student(sid).name} — 고정할 자리`, { multi: false });
        if (!keys || !keys.length) return;
        const r = Store.cls.rules;
        if (r.fixed.some((x) => x.key === keys[0] && x.sid !== sid)) return UI.toast("이미 다른 학생이 고정된 자리예요", "err");
        r.fixed = r.fixed.filter((x) => x.sid !== sid); r.zones = r.zones.filter((x) => x.sid !== sid);
        r.fixed.push({ id: U.uid("rf"), sid, key: keys[0] }); Store.commit();
      },
      async "add-zone"() {
        const sid = document.getElementById("zone-s").value; if (!sid) return UI.toast("학생을 먼저 골라 주세요", "err");
        const keys = await pickRoom(`${Store.student(sid).name} — 앉을 수 있는 구역`, { multi: true, presets: true });
        if (!keys || !keys.length) return;
        const r = Store.cls.rules; r.zones = r.zones.filter((x) => x.sid !== sid); r.fixed = r.fixed.filter((x) => x.sid !== sid);
        r.zones.push({ id: U.uid("rz"), sid, keys }); Store.commit();
      },
      async "edit-zone"(el) {
        const z = Store.cls.rules.zones.find((x) => x.id === el.dataset.id);
        const keys = await pickRoom(`${Store.student(z.sid)?.name || ""} — 구역 수정`, { multi: true, presets: true, initial: z.keys });
        if (keys && keys.length) { z.keys = keys; Store.commit(); }
      },
      del(el) { const r = Store.cls.rules, k = el.dataset.k; r[k] = r[k].filter((x) => x.id !== el.dataset.id); Store.commit(); },
      "fr-rows"(el) { frRows = Number(el.dataset.v); UI.renderPage(); },
      "add-front"() {
        const sid = document.getElementById("fr-s").value; if (!sid) return UI.toast("학생을 먼저 골라 주세요", "err");
        const st = Store.student(sid); st.front = frRows; st.frontCenter = document.getElementById("fr-center").checked; st.frontReason = document.getElementById("fr-reason").value;
        Store.commit(); UI.toast(`${st.name}: 앞 ${frRows}줄 안에 앉도록 했어요`);
      },
      "del-front"(el) { const st = Store.student(el.closest("[data-sid]").dataset.sid); st.front = 0; st.frontCenter = false; Store.commit(); },
      "prio-up"(el) { movePrio(Number(el.dataset.i), -1); },
      "prio-down"(el) { movePrio(Number(el.dataset.i), 1); },
      "prio-reset"() { Store.cls.rules.priority = Engine.DEFAULT_PRIORITY.slice(); Store.cls.rules.hardPriority = Engine.HARD_DEFAULT.slice(); Store.commit(); UI.toast("기본 우선순위로 되돌렸어요"); },
    },
  };
  /* ---------- 학생 화면 (교사 기능 숨기기) ---------- */
  function screenCard() {
    const st = Store.state.settings;
    return `<div class="card"><div class="card-head"><h3>${icon("shield")}잠금 · 학생 화면</h3><span class="sub">교사 기능 보호</span></div>
      <div class="card-body stack">
        ${UI.switchRow("pinOn", !!st.pin, "PIN 잠금", st.pin ? "켜짐 · 교사 설정을 열 때, 학생 화면에서 돌아올 때 PIN을 물어요" : "꺼짐 · 켜면 교사 설정을 열 때 PIN(숫자 4~8자리)을 물어요")}
        ${st.pin ? `<div class="row"><button class="btn btn-sm" data-act="pin-change">${icon("edit")}PIN 바꾸기</button><button class="btn btn-sm" data-act="lock">${icon("lock")}지금 잠그기</button></div>` : ""}
        <hr class="divider" style="margin:4px 0">
        <p class="small" style="margin:0;color:var(--text-2)">학생 화면에서는 <b>교사 설정·기록 메뉴, 리더·고정·배려 표시, 메모, 조건 점검 문구</b>가 모두 사라져 이런 기능이 있는지도 알 수 없어요. 학생용 출력물에도 나오지 않아요.</p>
        ${UI.switchRow("startStudent", st.startStudent, "프로그램을 열 때 학생 화면으로 시작", "교실 TV·전자칠판에 연결된 컴퓨터라면 켜 두세요")}
        <div class="callout">${icon("info")}<div class="small"><b>교사 화면으로 돌아오는 방법</b> (학생에게는 보이지 않아요)<br>· 화면 위쪽 큰 제목을 빠르게 <b>세 번</b> 누르기<br>· 키보드 <span class="kbd">Alt</span>+<span class="kbd">Shift</span>+<span class="kbd">T</span><br>${st.pin ? "· PIN을 입력해야 돌아올 수 있어요" : "· PIN 잠금을 켜면 돌아올 때 PIN을 물어봐요"}</div></div>
        <button class="btn btn-soft" data-act="to-student">${icon("eyeoff")}지금 학생 화면으로</button>
      </div></div>`;
  }

  /* ---------- 앞자리 배려 (시력·키·청력) ---------- */
  let frRows = 2;
  const REASONS = ["시력", "키", "청력", "집중", "건강", "기타"];
  function frontCard(c, opts) {
    const list = Store.sortedStudents().filter((x) => x.front);
    const fixed = new Set(c.rules.fixed.map((f) => f.sid));
    const cap = (n) => SM.roomMap(c.layout).seats.filter((x) => x.r < n).length;
    return `<div class="card"><div class="card-head"><h3>${icon("eye")}앞자리 배려</h3><span class="sub">시력 · 키 · 청력</span></div>
      <div class="card-body stack">
        <div class="row"><select class="select grow" id="fr-s"><option value="">학생 선택</option>${opts}</select>
          <select class="select" id="fr-reason" style="width:86px">${REASONS.map((r) => `<option>${r}</option>`).join("")}</select></div>
        <div class="row"><div class="seg">${[1, 2, 3].map((n) => `<button class="${frRows === n ? "on" : ""}" data-act="fr-rows" data-v="${n}">앞 ${n}줄 (${cap(n)}석)</button>`).join("")}</div>
          <label class="row small" style="cursor:pointer"><input type="checkbox" id="fr-center"> 가운데 분단만</label></div>
        <button class="btn btn-soft" data-act="add-front">${icon("plus")}배려 추가</button>
        <p class="help" style="margin:0">정한 줄 안에서 매번 자리가 바뀌어요. 자리가 모자라면 가능한 한 앞쪽에 앉혀요. 학생 명단의 ‘자리 배려’ 칸에서도 고를 수 있어요.</p>
        <div class="rule-list">${list.map((x) => `<div class="rule" data-sid="${x.id}"><span class="ico zone">${icon("eye")}</span><div class="txt"><b>${esc(name(x.id))}</b> 앞 ${x.front}줄${x.frontCenter ? " · 가운데" : ""}${fixed.has(x.id) ? ' <span class="badge">고정이 우선</span>' : ""}</div>
          <select class="select input-sm" data-on="fr-reason" style="width:80px">${REASONS.map((r) => `<option ${x.frontReason === r ? "selected" : ""}>${r}</option>`).join("")}</select>
          <button class="btn btn-xs btn-icon btn-ghost" data-act="del-front">${icon("x")}</button></div>`).join("") || '<p class="small muted" style="margin:0">아직 배려 학생이 없어요.</p>'}</div>
      </div></div>`;
  }

  /* ---------- 조건 우선순위 ---------- */
  /* PIN 잠금 켜기·끄기 (기본 꺼짐) */
  async function setPin(title) {
    const a = await UI.prompt(title, "", { label: "숫자 4~8자리", placeholder: "예) 1234", type: "password", ok: "다음" });
    if (a == null) return false;
    if (!/^\d{4,8}$/.test(a)) { UI.toast("숫자 4~8자리로 입력해 주세요", "err"); return false; }
    const b = await UI.prompt("PIN 확인", "", { label: "한 번 더 입력", type: "password", ok: "저장" });
    if (b == null) return false;
    if (a !== b) { UI.toast("두 PIN이 달라요. 다시 해 주세요.", "err"); return false; }
    Store.state.settings.pin = U.hash(a); UI.unlocked = true; Store.commit();
    return true;
  }
  async function togglePin(on) {
    const s = Store.state.settings;
    if (on) { if (await setPin("PIN 잠금 켜기")) UI.toast("PIN 잠금을 켰어요. 잊지 않도록 주의하세요."); else UI.renderPage(); return; }
    const v = await UI.prompt("PIN 잠금 끄기", "", { label: "지금 PIN", type: "password", ok: "끄기" });
    if (v == null) return UI.renderPage();
    if (U.hash(v) !== s.pin) { UI.toast("PIN이 맞지 않아요", "err"); return UI.renderPage(); }
    s.pin = ""; Store.commit(); UI.toast("PIN 잠금을 껐어요");
  }
  function moveHard(i, d) {
    const p = Store.cls.rules.hardPriority; const j = i + d; if (j < 0 || j >= p.length) return;
    [p[i], p[j]] = [p[j], p[i]]; Store.commit();
  }
  function movePrio(i, d) {
    const p = Store.cls.rules.priority; const j = i + d; if (j < 0 || j >= p.length) return;
    [p[i], p[j]] = [p[j], p[i]]; Store.commit();
  }
  function priorityCard(c) {
    const HT = { front: ["앞자리 배려 · 지정 구역", "시력·키 등으로 정한 줄·구역 안에"], sep: ["떨어뜨리기", "짝·모둠·근처 금지"], together: ["함께 앉히기", "도우미 짝, 짝 순환에서 정해진 짝"] };
    const hard = c.rules.hardPriority && c.rules.hardPriority.length === 3 ? c.rules.hardPriority : (c.rules.hardPriority = Engine.HARD_DEFAULT.slice());
    const arrows = (act, i, n) => `<button class="btn btn-xs btn-icon btn-ghost" data-act="${act}-up" data-i="${i}" ${i === 0 ? "disabled" : ""} title="위로">▲</button><button class="btn btn-xs btn-icon btn-ghost" data-act="${act}-down" data-i="${i}" ${i === n - 1 ? "disabled" : ""} title="아래로">▼</button>`;
    const soft = (c.rules.priority && c.rules.priority.length === 5) ? c.rules.priority : (c.rules.priority = Engine.DEFAULT_PRIORITY.slice()), S = Engine.SOFT;
    const desc = { gender: "남학생·여학생 자리, 남녀 짝 규칙", prevPair: "이전 기록과 같은 짝·모둠 피하기", sameSeat: "앉았던 자리 다시 피하기", leader: "모둠·분단마다 리더 고르게", balance: "앞·뒤·창가·복도 골고루" };
    return `<div class="card"><div class="card-head"><h3>${icon("chart")}조건 우선순위</h3><button class="btn btn-xs btn-ghost" data-act="prio-reset">기본값</button></div>
      <div class="card-body">
        <p class="help" style="margin:0 0 10px">조건끼리 부딪히면 <b>위에 있는 조건을 먼저 지키고</b> 아래 조건을 양보해요. ▲▼로 순서를 바꿀 수 있어요. 2~4번(꼭 지킬 조건)은 5~9번(가능하면 지킬 조건)보다 항상 먼저예요. 오류로 멈추지 않고 가장 덜 어긴 배치를 만든 뒤, 지키지 못한 조건을 알려 드려요.</p>
        <div class="grid-2" style="gap:10px">
          <div class="prio"><div class="label">꼭 지킬 조건</div>
            <div class="prio-item lock"><span class="n">1</span><div class="t">자리 고정<small>정해 둔 자리는 어떤 경우에도 그대로</small></div><span class="badge">항상 1번</span></div>
            ${hard.map((k, i) => `<div class="prio-item lock"><span class="n">${i + 2}</span><div class="t">${HT[k][0]}<small>${HT[k][1]}</small></div>${arrows("hprio", i, hard.length)}</div>`).join("")}</div>
          <div class="prio"><div class="label">가능하면 지킬 조건</div>${soft.map((k, i) => `<div class="prio-item"><span class="n">${i + 5}</span><div class="t">${S[k].label}<small>${desc[k]}</small></div>${arrows("prio", i, soft.length)}</div>`).join("")}</div>
        </div>
      </div></div>`;
  }

  UI.register("teacher", P);
})();
