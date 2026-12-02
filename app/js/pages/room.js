/* 교실 자리 — 배치 · 교실 설계 */
(function () {
  const { esc, icon } = U;
  let tab = "arrange", sel = null, brush = "M", revealNext = false, painting = null;
  const undo = []; // 교실 자리 맞바꾸기 되돌리기

  /* 공용: 배치 옵션 · 이력 */
  const Room = {
    records(c, depth) {
      const h = depth ? c.room.history.slice(0, depth) : c.room.history;
      return h.filter((r) => r.kind !== "bus").map((r, k) => ({ map: SM.roomMap(r.layout), assign: r.assign, w: Math.max(0.5, 1.5 - 0.1 * k) }));
    },
    opts(c) {
      const o = c.room.opts;
      return {
        followSeatGender: o.followSeatGender, pairRule: o.pairRule, leaderSpread: o.leaderSpread,
        avoidPrevPair: o.avoidPrevPair, avoidSameSeat: o.avoidSameSeat, rotateZones: o.rotateZones, emptyBack: o.emptyBack,
        separate: c.rules.separate, together: c.rules.together,
        fixed: Object.fromEntries(c.rules.fixed.map((f) => [f.sid, f.key])),
        zones: Object.fromEntries(c.rules.zones.map((z) => [z.sid, z.keys])),
        records: Room.records(c, o.historyDepth),
        front: Object.fromEntries(c.students.filter((s) => s.front).map((s) => [s.id, { rows: Number(s.front), center: !!s.frontCenter }])),
        priority: c.rules.priority, hardPriority: c.rules.hardPriority,
      };
    },
    byId(c) { return new Map(c.students.map((s) => [s.id, s])); },
    stuList(c) { return c.students.filter((s) => s.active !== false); },
    rulesCount(c) { const r = c.rules; return r.separate.length + r.together.length + r.fixed.length + r.zones.length; },
    seatLabel(layout, key) {
      const [r, col] = key.split("-").map(Number);
      return `${Math.floor(col / layout.per) + 1}분단 ${r + 1}줄${layout.per > 1 ? ` ${(col % layout.per) + 1}번` : ""}`;
    },
    partnersOf(layout, assign) {
      const map = SM.roomMap(layout); const out = {};
      map.pairs.forEach((p) => p.forEach((i) => {
        const a = assign[map.seats[i].key]; if (!a) return;
        out[a] = p.filter((j) => j !== i).map((j) => assign[map.seats[j].key]).filter(Boolean);
      }));
      return out;
    },
    statsBadges(st) {
      if (!st) return "";
      const b = (n, label, bad = "danger") => `<span class="badge ${n ? bad : "ok"}">${n ? icon("alert") : icon("check")}${label} ${n}</span>`;
      const T = UI.teacherView;
      return `<div class="result-summary">${b(st.repeatPair, "이전 짝 중복", "warn")}${b(st.sameSeat, "같은 자리", "warn")}${T ? b(st.hard, "규칙 위반") : ""}${st.genderMiss ? b(st.genderMiss, "남녀 자리 불일치", "warn") : ""}${st.ruleMiss ? b(st.ruleMiss, "짝 성별 규칙", "warn") : ""}${T && st.togetherMiss ? b(st.togetherMiss, "함께 앉히기 미충족", "warn") : ""}</div>`;
    },
    printRoom(c, layout, assign, title, meta) {
      const byId = Room.byId(c);
      return (view) => UI.printPage(title + (view === "teacher" ? " (교사용 · 교탁에서 본 모습)" : ""), meta, SM.renderRoom(layout, { assign, byId, flip: view === "teacher" }), "print-fit");
    },
    askPrint(c, layout, assign, title, meta, label = "") {
      const fn = Room.printRoom(c, layout, assign, title, meta);
      const m = UI.modal({
        title: "인쇄", body: `<p class="muted" style="margin-top:0">어떤 시점으로 인쇄할까요?</p><div class="stack">
          <button class="btn btn-lg" data-v="student">${icon("users")}학생 시점 (칠판이 위쪽)</button>
          <button class="btn btn-lg" data-v="teacher">${icon("flip")}교사 시점 (교탁에서 본 모습)</button>
          <button class="btn btn-lg btn-primary" data-v="both">${icon("printer")}두 가지 모두</button></div>`,
      });
      m.el.querySelectorAll("[data-v]").forEach((b) => (b.onclick = () => {
        const v = b.dataset.v; m.close();
        UI.print(v === "both" ? fn("student") + fn("teacher") : fn(v), U.fname(c.name, "자리표", U.monthOf(label)));
      }));
    },
  };
  /* 학생 수에 맞춰 자리 자동 설정: 줄 수 = 인원 ÷ 한 줄 좌석, 맨 뒷줄 남는 자리는 끄기(가운데 분단부터 채움) */
  Room.fitToStudents = (c) => {
    const L = c.layout, n = Room.stuList(c).length; if (!n) return false;
    const cols = L.segs * L.per;
    let rows = Math.max(1, Math.ceil(n / cols));
    L.rows = Math.min(12, rows);
    Object.keys(L.cells || {}).forEach((k) => { const cell = L.cells[k]; delete cell.off; if (!cell.g) delete L.cells[k]; });
    let extra = L.rows * cols - n;
    if (extra > 0) {
      const mid = (L.segs - 1) / 2;
      const segOrder = U.range(L.segs).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b);
      const keepN = cols - extra; const keep = new Set(); let need = keepN;
      for (const sg of segOrder) for (let p = 0; p < L.per && need > 0; p++) { keep.add(sg * L.per + p); need--; }
      const r = L.rows - 1;
      for (let col = 0; col < cols; col++) if (!keep.has(col)) { const k = r + "-" + col; (L.cells[k] = L.cells[k] || {}).off = true; }
    }
    L.fitN = n;
    return true;
  };
  Room.fitIfAuto = (c) => { if (c.layout.autoFit !== false && Room.stuList(c).length) Room.fitToStudents(c); };

  /* 완성된 자리 편집기: 자리 두 곳 클릭 · 끌어 놓기 · 학생 이름으로 1:1 교체 · 되돌리기 · 실시간 조건 점검 */
  Room.openEditor = ({ title, layout, assign, onSave, extraOpt }) => {
    const c = Store.cls, byId = Room.byId(c), map = SM.roomMap(layout);
    let as = U.clone(assign); const hist = []; let pick = null;
    const opts = () => Object.assign(Room.opts(c), extraOpt || {});
    const seated = () => Store.sortedStudents(Room.stuList(c).filter((s) => Object.values(as).includes(s.id)));
    const m = UI.modal({
      title, size: "wide",
      body: `<div class="ed-bar"><span class="label">학생으로 바꾸기</span><select class="select input-sm" id="ed-a"></select><span>↔</span><select class="select input-sm" id="ed-b"></select><button class="btn btn-sm btn-primary" id="ed-swap">${icon("refresh")}교체</button><span class="grow"></span><button class="btn btn-sm" id="ed-undo">${icon("history")}되돌리기</button><button class="btn btn-sm btn-ghost" id="ed-reset">원래대로</button></div>
        <p class="help" style="margin:8px 0 0">자리 두 곳을 차례로 누르거나, 끌어서 놓으면 두 학생이 맞바뀌어요. 빈자리로도 옮길 수 있어요.</p>
        <div id="ed-room"></div><div id="ed-check"></div>`,
      foot: `<span class="grow small muted" id="ed-count"></span><button class="btn" data-close>취소</button><button class="btn btn-primary" data-ok>${icon("check")}저장</button>`,
    });
    const $ = (q) => m.el.querySelector(q);
    const doSwap = (a, b) => { if (a === b) return; hist.push(U.clone(as)); const x = as[a], y = as[b]; if (y) as[a] = y; else delete as[a]; if (x) as[b] = x; else delete as[b]; pick = null; draw(); };
    const draw = () => {
      let st = null; try { st = Engine.evaluateAssign(map, Room.stuList(c), as, opts()); } catch (e) { st = null; }
      $("#ed-room").innerHTML = SM.renderRoom(layout, { assign: as, byId, size: "compact", sel: pick, dnd: "ed", marks: UI.seatMarks(c.rules), warn: new Set(st && UI.teacherView ? st.warnSeats : []), flip: c.layout.view === "teacher" });
      $("#ed-check").innerHTML = st ? `<div class="stack" style="gap:8px;margin-top:6px">${Room.statsBadges(st)}${UI.issueList(st.issues, layout)}</div>` : "";
      const opt = seated().map((s) => `<option value="${s.id}">${U.esc((s.no ? s.no + ". " : "") + s.name)}</option>`).join("");
      const va = $("#ed-a").value, vb = $("#ed-b").value;
      $("#ed-a").innerHTML = `<option value="">학생 A</option>${opt}`; $("#ed-b").innerHTML = `<option value="">학생 B</option>${opt}`;
      $("#ed-a").value = va; $("#ed-b").value = vb;
      $("#ed-undo").disabled = !hist.length;
      $("#ed-count").textContent = hist.length ? `${hist.length}번 바꿈` : "";
    };
    $("#ed-room").addEventListener("click", (e) => {
      const s = e.target.closest("[data-seat]"); if (!s) return;
      const k = s.dataset.seat;
      if (!pick) { pick = k; draw(); } else if (pick === k) { pick = null; draw(); } else doSwap(pick, k);
    });
    m.el.__drop = (drag, drop) => { const [dt, a] = drag.split(":"), [pt, b] = drop.split(":"); if (dt === "ed" && pt === "ed") doSwap(a, b); };
    $("#ed-swap").onclick = () => {
      const a = $("#ed-a").value, b = $("#ed-b").value;
      if (!a || !b || a === b) return UI.toast("서로 다른 두 학생을 골라 주세요", "err");
      const ka = Object.keys(as).find((k) => as[k] === a), kb = Object.keys(as).find((k) => as[k] === b);
      doSwap(ka, kb); $("#ed-a").value = ""; $("#ed-b").value = "";
    };
    $("#ed-undo").onclick = () => { if (hist.length) { as = hist.pop(); pick = null; draw(); } };
    $("#ed-reset").onclick = () => { if (hist.length) { hist.push(U.clone(as)); as = U.clone(assign); pick = null; draw(); } };
    m.el.querySelector("[data-ok]").onclick = () => { m.close(); onSave(as); };
    draw();
  };
  window.Room = Room;

  function curStats(c) {
    const cur = c.room.cur; if (!cur) return null;
    try { return Engine.evaluateAssign(SM.roomMap(cur.layout), Room.stuList(c), cur.assign, Room.opts(c)); } catch (e) { return null; }
  }

  /* ---------- 배치 탭 ---------- */
  function arrangeView(c) {
    const o = c.room.opts, cur = c.room.cur, st = Room.stuList(c);
    const cap = SM.capacity(c.layout);
    const byId = Room.byId(c);
    const flip = c.layout.view === "teacher";
    const changed = cur && SM.sig(cur.layout) !== SM.sig(c.layout);
    const stats = curStats(c);
    const seated = new Set(cur ? Object.values(cur.assign) : []);
    const unseated = cur ? st.filter((s) => !seated.has(s.id)) : [];
    const nowM = new Date().getMonth() + 1;
    const planHint = c.plan && c.plan.items[nowM] && (!cur || cur.src !== "plan-" + nowM);
    const reveal = revealNext; revealNext = false;
    const roomHTML = cur ? SM.renderRoom(cur.layout, {
      assign: cur.assign, byId, flip, sel, dnd: "seat", reveal,
      marks: UI.seatMarks(c.rules), warn: new Set(stats && UI.teacherView ? stats.warnSeats : []),
    }) : "";
    return `
    <div class="split">
      <div class="stack">
        ${changed ? `<div class="callout warn no-present">${icon("alert")}<div>교실 설계가 바뀌었어요. 아래는 이전 설계 기준 배치입니다. <b>자리 배치하기</b>를 다시 눌러 주세요.</div></div>` : ""}
        ${planHint ? `<div class="callout no-present">${icon("calendar")}<div class="grow">연간 계획에 <b>${nowM}월 자리</b>가 있어요.</div><button class="btn btn-sm btn-soft" data-act="load-plan" data-m="${nowM}">불러오기</button></div>` : ""}
        <div class="card">
          <div class="card-head">
            <h3>${icon("grid")}${cur ? esc(cur.label || "현재 배치") : "자리 배치"}</h3>
            <div class="row no-present">
              <div class="seg"><button class="${!flip ? "on" : ""}" data-act="view" data-v="student">학생 시점</button><button class="${flip ? "on" : ""}" data-act="view" data-v="teacher">교사 시점</button></div>
            </div>
          </div>
          <div class="card-body">
            ${cur ? roomHTML + `<div class="room-legend"><span><i class="legend-sw M"></i>남학생</span><span><i class="legend-sw F"></i>여학생</span>${UI.teacherView ? `<span>${icon("star")}리더</span><span>${icon("pin")}고정·구역</span>` : ""}<span class="muted">자리를 클릭하거나 끌어서 두 학생을 맞바꿀 수 있어요</span></div>
              <div class="room-actions">
                <button class="btn btn-primary btn-lg" data-act="generate" ${st.length && !(st.length > cap.total) ? "" : "disabled"}>${icon("shuffle")}다시 배치하기</button>
                <button class="btn btn-game btn-lg" data-act="game" ${st.length && !(st.length > cap.total) ? "" : "disabled"}>🎯 자리 뽑기 게임</button>
                <button class="btn btn-lg no-present" data-act="edit">${icon("edit")}편집 · 1:1 교체</button>
              </div>`
              : st.length ? UI.empty("shuffle", "자리 배치를 시작해 볼까요?", `학생 ${st.length}명 · 좌석 ${cap.total}석. 오른쪽에서 조건을 고르고 '자리 배치하기'를 누르세요.`, `<button class="btn btn-primary btn-lg" data-act="generate">${icon("shuffle")}자리 배치하기</button> <button class="btn btn-game btn-lg" data-act="game">🎯 자리 뽑기 게임</button>`)
              : UI.empty("users", "먼저 학생 명단을 입력해 주세요", "학생 명단에서 이름과 성별을 입력하면 바로 배치할 수 있어요.", `<button class="btn btn-primary" data-act="go" data-id="students">학생 명단으로</button>`)}
            ${unseated.length ? `<hr class="divider"><div class="label" style="margin-bottom:8px">자리 없는 학생 (끌어서 빈자리에 놓으세요)</div><div class="pool chips" data-drop="pool">${unseated.map((s) => UI.chip(s, { drag: "stu:" + s.id })).join("")}</div>` : ""}
          </div>
        </div>
      </div>
      <div class="stack sticky no-present">
        <div class="card">
          <div class="card-head"><h3>${icon("wand")}배치 조건</h3><span class="sub">학생 ${st.length} · 좌석 ${cap.total}</span></div>
          <div class="card-body" style="padding-top:8px">
            ${UI.switchRow("followSeatGender", o.followSeatGender, "남녀 자리 지정 따르기", `교실 설계의 남(${cap.M})·여(${cap.F}) 자리`)}
            <div class="field" style="padding:6px 0 8px"><span class="label">짝 성별</span>
              <div class="seg block"><button class="${o.pairRule === "any" ? "on" : ""}" data-act="pair-rule" data-v="any">상관없음</button><button class="${o.pairRule === "mixed" ? "on" : ""}" data-act="pair-rule" data-v="mixed">남녀 짝</button><button class="${o.pairRule === "same" ? "on" : ""}" data-act="pair-rule" data-v="same">같은 성별</button></div></div>
            ${UI.teacherView ? UI.switchRow("leaderSpread", o.leaderSpread, "리더 고르게 배치", c.layout.groupRows ? "모둠마다 리더가 고르게" : "분단마다 고르게, 리더끼리 짝 피하기") : ""}
            ${UI.switchRow("avoidPrevPair", o.avoidPrevPair, "이전 짝 피하기", "저장된 기록의 짝·모둠·앞뒤 이웃")}
            ${UI.switchRow("avoidSameSeat", o.avoidSameSeat, "같은 자리 피하기", "이전에 앉았던 자리 제외")}
            ${UI.switchRow("rotateZones", o.rotateZones, "앞·뒤, 좌·우 골고루", "늘 뒷자리·창가에만 앉지 않게")}
            ${UI.switchRow("emptyBack", o.emptyBack, "빈자리는 뒤쪽으로")}
            <div class="row between" style="padding:8px 0 4px"><span class="label">참고할 기록</span>
              <select class="select input-sm" data-on="historyDepth" style="width:150px">
                ${[[0, `전체 (${c.room.history.length}회)`], [1, "최근 1회"], [2, "최근 2회"], [3, "최근 3회"], [6, "최근 6회"]].map(([v, t]) => `<option value="${v}" ${Number(o.historyDepth) === v ? "selected" : ""}>${t}</option>`).join("")}
              </select></div>
            ${UI.teacherView ? `<div class="row between small" style="padding:6px 0 2px"><span class="muted">${icon("shield")} 교사 설정 규칙 <b>${Room.rulesCount(c)}개</b> 적용</span><button class="btn btn-xs btn-ghost" data-act="go" data-id="teacher">설정</button></div>` : ""}
            <hr class="divider">
            ${UI.switchRow("reveal", o.reveal, "발표 효과", "섞이는 애니메이션 후 공개")}
            ${(() => { const pc = st.length && UI.teacherView ? Engine.precheck(SM.roomMap(c.layout), st, Room.opts(c)) : []; return pc.length ? `<div style="margin-top:10px"><div class="label" style="margin-bottom:6px">조건 점검 (배치 전 확인)</div>${UI.precheckList(pc)}</div>` : ""; })()}
            ${!cur ? `<button class="btn btn-primary btn-lg btn-block" data-act="generate" ${st.length && !(st.length > cap.total) ? "" : "disabled"} style="margin-top:8px">${icon("shuffle")}자리 배치하기</button>` : `<p class="help" style="margin:8px 0 0">조건을 바꾼 뒤 자리표 아래 <b>다시 배치하기</b>를 누르세요.</p>`}
          </div>
        </div>
        ${cur ? `<div class="card"><div class="card-head"><h3>${icon("chart")}배치 점검</h3></div>
          <div class="card-body stack">${Room.statsBadges(stats)}
            ${stats ? UI.issueList(stats.issues, cur.layout) : ""}
            <div class="row" style="gap:8px"><button class="btn btn-soft grow" data-act="edit">${icon("edit")}편집 · 1:1 자리 교체</button>${undo.length ? `<button class="btn" data-act="undo" title="방금 바꾼 자리 되돌리기">${icon("history")}되돌리기</button>` : ""}</div>
            <div class="grid-2" style="gap:8px">
              <button class="btn" data-act="save-history">${icon("save")}기록으로 저장</button>
              <button class="btn" data-act="print">${icon("printer")}인쇄</button>
              <button class="btn" data-act="present-on">${icon("max")}크게 보기</button>
              <button class="btn" data-act="csv">${icon("download")}CSV</button>
            </div>
            <button class="btn btn-ghost btn-danger btn-sm" data-act="clear-cur">${icon("trash")}현재 배치 비우기</button>
            <p class="help">‘기록으로 저장’한 배치는 다음 배치 때 <b>이전 짝·같은 자리 피하기</b>에 쓰입니다.</p>
          </div></div>` : ""}
      </div>
    </div>
    <div class="present-only present-bar"><button class="btn btn-game" data-act="game">🎯 자리 뽑기</button><button class="btn" data-act="flip-present">${icon("flip")}시점 전환</button><button class="btn" data-act="present-off">${icon("x")}닫기</button></div>`;
  }

  /* ---------- 설계 탭 ---------- */
  function designView(c) {
    const L = c.layout, cap = SM.capacity(L), st = Room.stuList(c);
    const m = st.filter((s) => s.gender !== "F").length, f = st.length - m;
    const gsize = L.groupRows ? L.groupRows * L.per : 0;
    const warn = [];
    if (cap.total < st.length) warn.push(`좌석이 ${st.length - cap.total}석 부족해요`);
    if (cap.M + cap.A < m) warn.push(`남학생(${m}명)이 앉을 남학생·자유석이 부족해요`);
    if (cap.F + cap.A < f) warn.push(`여학생(${f}명)이 앉을 여학생·자유석이 부족해요`);
    if (UI.teacherView && c.rules.fixed.some((x) => SM.roomMap(L).at[x.key] == null)) warn.push("고정 자리 중 사라진 좌석이 있어요 (교사 설정 확인)");
    const fit = L.autoFit !== false;
    const xs = (act, v, t, attr = "data-p") => `<button class="btn btn-xs" data-act="${act}" ${attr}="${v}">${t}</button>`;
    return `
    <div class="card design">
      <div class="design-bar">
        <div class="ds-row">
          <span class="ds-label">${icon("grid")}배열</span>
          <span class="ds-item">줄${UI.stepper("rows", L.rows, 1, 12)}</span>
          <span class="ds-item">분단${UI.stepper("segs", L.segs, 1, 8)}</span>
          <span class="ds-item">짝 크기${UI.stepper("per", L.per, 1, 4)}</span>
          <span class="ds-item">모둠<span class="seg">${[[0, "없음"], [2, "2줄씩"], [3, "3줄씩"]].map(([v, t]) => `<button class="${L.groupRows === v ? "on" : ""}" data-act="group-rows" data-v="${v}">${t}</button>`).join("")}</span>${gsize ? `<span class="badge primary">${gsize}인 모둠</span>` : ""}</span>
          <span class="ds-sep"></span>
          <span class="ds-item">빠른 설정 ${xs("preset", "pair", "2인 짝")}${xs("preset", "g4", "4인 모둠")}${xs("preset", "g6", "6인 모둠")}${xs("preset", "solo", "1인 시험 대형")}</span>
        </div>
        <div class="ds-row">
          <span class="ds-label">${icon("edit")}칠하기</span>
          <div class="brush compact">${[["M", "남학생", "var(--boy)"], ["F", "여학생", "var(--girl)"], ["A", "자유석", "var(--line-strong)"], ["X", "자리 없음", "var(--muted)"]].map(([k, t, col]) => `<button class="${brush === k ? "on" : ""}" data-act="brush" data-b="${k}"><span class="color-dot" style="background:${col}"></span>${t}</button>`).join("")}</div>
          <span class="ds-sep"></span>
          <span class="ds-item">한 번에 ${xs("pattern", "auto", `${icon("wand")}인원 맞춤`)}${xs("pattern", "pair", "짝끼리 남녀")}${xs("pattern", "check", "체크무늬")}${xs("pattern", "seg", "분단별 남녀")}${xs("pattern", "none", "모두 자유석")}${xs("pattern", "on", "모든 자리 켜기")}</span>
        </div>
        <div class="ds-row ds-status">
          <label class="mini-switch" title="학생을 추가·삭제하면 켜진 자리 수를 인원수에 맞춰요. 직접 고치면 꺼져요."><input type="checkbox" data-on="autoFit" ${fit ? "checked" : ""}><span class="tg"></span>학생 수에 맞춰 자동</label>
          ${!fit && st.length && cap.total !== st.length ? `<button class="btn btn-xs btn-soft" data-act="fit-now">${icon("wand")}지금 ${st.length}명에 맞추기</button>` : ""}
          <span class="grow"></span>
          <span class="ds-chip ${cap.total < st.length ? "bad" : ""}">자리 <b>${cap.total}</b> / 학생 ${st.length}명</span>
          <span class="ds-chip M">남 자리 <b>${cap.M}</b> · 남 ${m}</span>
          <span class="ds-chip F">여 자리 <b>${cap.F}</b> · 여 ${f}</span>
          <span class="ds-chip">자유석 <b>${cap.A}</b></span>
          <span class="ds-chip ${warn.length ? "bad" : "good"}">${icon(warn.length ? "alert" : "check")}${warn.length ? U.esc(warn[0]) : "학생 수와 잘 맞아요"}</span>
        </div>
      </div>
      <div class="card-body" style="padding-top:8px">
        ${warn.length > 1 ? `<div class="callout warn" style="margin-bottom:8px">${icon("alert")}<div>${warn.map(U.esc).join("<br>")}</div></div>` : ""}
        ${SM.renderRoom(L, { mode: "edit", flip: L.view === "teacher" })}
        <div class="room-legend"><span><i class="legend-sw M"></i>남학생 자리</span><span><i class="legend-sw F"></i>여학생 자리</span><span><i class="legend-sw A"></i>자유석</span><span><i class="legend-sw X"></i>자리 없음</span><span class="muted">위에서 칠할 색을 고른 뒤 좌석을 클릭하거나 끌어서 칠하세요</span></div>
      </div>
    </div>`;
  }

  /* ---------- 디자인 패턴 ---------- */
  function applyPattern(c, p) {
    const L = c.layout; L.cells = L.cells || {};
    const keys = [];
    for (let r = 0; r < L.rows; r++) for (let col = 0; col < L.segs * L.per; col++) keys.push([r, col, r + "-" + col]);
    const setG = (key, g) => { const cell = L.cells[key] || (L.cells[key] = {}); if (g) cell.g = g; else delete cell.g; if (!cell.off && !cell.g) delete L.cells[key]; };
    if (p === "on") { keys.forEach(([, , k]) => { if (L.cells[k]) delete L.cells[k].off; if (L.cells[k] && !L.cells[k].g) delete L.cells[k]; }); return; }
    if (p === "none") { keys.forEach(([, , k]) => setG(k, "")); return; }
    if (p === "pair") { keys.forEach(([r, col, k]) => setG(k, ((col % L.per) + r) % 2 === 0 ? "M" : "F")); return; }
    if (p === "check") { keys.forEach(([r, col, k]) => setG(k, (r + col) % 2 === 0 ? "M" : "F")); return; }
    if (p === "seg") { keys.forEach(([r, col, k]) => setG(k, Math.floor(col / L.per) % 2 === 0 ? "M" : "F")); return; }
    if (p === "auto") {
      // 짝끼리 남녀 패턴을 기본으로, 남녀 인원 차이만큼 자유석으로 바꿈
      const st = Room.stuList(c); const m = st.filter((s) => s.gender !== "F").length, f = st.length - m;
      applyPattern(c, L.per >= 2 ? "pair" : "check");
      const map = SM.roomMap(L);
      let needM = m, needF = f;
      const seats = map.seats.slice().sort((a, b) => a.r - b.r || a.c - b.c);
      const mSeats = seats.filter((s) => s.g === "M"), fSeats = seats.filter((s) => s.g === "F");
      // 남는 성별 자리를 뒤에서부터 자유석으로 전환, 부족한 쪽을 채우기 위해
      const extraM = needM - mSeats.length, extraF = needF - fSeats.length;
      if (extraM > 0) fSeats.slice(-Math.min(extraM, Math.max(0, fSeats.length - needF))).forEach((s) => setG(s.key, ""));
      if (extraF > 0) mSeats.slice(-Math.min(extraF, Math.max(0, mSeats.length - needM))).forEach((s) => setG(s.key, ""));
      // 그래도 부족하면 전부 자유석
      const cap = SM.capacity(L);
      if (cap.M + cap.A < needM || cap.F + cap.A < needF) applyPattern(c, "none");
    }
  }

  /* ---------- 배치 실행 ---------- */
  async function generate(c) {
    const st = Room.stuList(c);
    if (!st.length) return UI.toast("학생 명단이 비어 있습니다", "err");
    let res;
    try { res = Engine.solve(SM.roomMap(c.layout), st, Room.opts(c)); }
    catch (e) { return UI.toast(e.message, "err"); }
    const label = `${new Date().getMonth() + 1}월 자리`;
    const apply = () => {
      c.room.cur = { assign: res.assign, layout: SM.snapshot(c.layout), at: Date.now(), label };
      sel = null; revealNext = true;
      Store.commit();
      if (res.stats.hard && UI.teacherView) UI.toast("일부 교사 설정 규칙을 지킬 수 없었어요. 빨간 테두리를 확인하세요.", "err");
    };
    if (c.room.opts.reveal && document.querySelector(".room .seat[data-seat]")) {
      const seats = U.$$(".room .seat[data-seat]");
      const names = st.map((s) => [s.name, s.gender]);
      const t0 = Date.now();
      await new Promise((done) => {
        const iv = setInterval(() => {
          seats.forEach((el) => {
            const [nm, g] = U.pick(names);
            el.classList.remove("M", "F", "vacant"); el.classList.add(g === "F" ? "F" : "M", "shuffling");
            const n = el.querySelector(".nm"); if (n) n.textContent = nm;
          });
          if (Date.now() - t0 > 1100) { clearInterval(iv); done(); }
        }, 75);
      });
    }
    apply();
  }

  function swap(c, a, b) {
    undo.push(U.clone(c.room.cur.assign)); if (undo.length > 30) undo.shift();
    const as = c.room.cur.assign; const x = as[a], y = as[b];
    if (y) as[a] = y; else delete as[a];
    if (x) as[b] = x; else delete as[b];
  }

  const P = {
    render() {
      const c = Store.cls;
      return `
      <div class="page-head no-present">
        <div><h1>교실 자리</h1><p>조건을 정하고 버튼 한 번으로 자리를 배치하세요. 결과는 끌어서 바꿀 수 있어요.</p></div>
      </div>
      <div class="tabs no-present">
        <button class="${tab === "arrange" ? "on" : ""}" data-act="tab" data-t="arrange">${icon("shuffle")}자리 배치</button>
        <button class="${tab === "design" ? "on" : ""}" data-act="tab" data-t="design">${icon("edit")}교실 설계</button>
      </div>
      <h2 class="present-title present-only" style="justify-content:center">${esc(c.name)} 자리 배치</h2>
      ${tab === "arrange" ? arrangeView(c) : designView(c)}`;
    },
    after(el) {
      if (tab !== "design") return;
      const room = el.querySelector(".room.edit"); if (!room) return;
      const paint = (cellEl) => {
        const key = cellEl.dataset.cell; const L = Store.cls.layout; const cells = L.cells;
        const cell = cells[key] || {};
        if (painting.mode === "X") { if (painting.off) cell.off = true; else delete cell.off; }
        else { delete cell.off; if (painting.mode === "A") delete cell.g; else cell.g = painting.mode; }
        if (!cell.off && !cell.g) delete cells[key]; else cells[key] = cell;
        L.touched = true; L.autoFit = false;
        // 즉시 시각 반영
        cellEl.className = "seat " + (cell.off ? "off" : cell.g === "M" ? "need-M" : cell.g === "F" ? "need-F" : "vacant");
        cellEl.innerHTML = cell.off ? `<span class="nm">없음</span>` : cell.g === "M" ? `<span class="req M">♂</span><span class="nm">남학생</span>` : cell.g === "F" ? `<span class="req F">♀</span><span class="nm">여학생</span>` : `<span class="nm">자유석</span>`;
      };
      room.addEventListener("pointerdown", (e) => {
        const cellEl = e.target.closest("[data-cell]"); if (!cellEl) return;
        e.preventDefault();
        const cur = Store.cls.layout.cells[cellEl.dataset.cell] || {};
        painting = { mode: brush, off: brush === "X" ? !cur.off : false };
        paint(cellEl);
        const move = (ev) => { const t = document.elementFromPoint(ev.clientX, ev.clientY); const ce = t && t.closest("[data-cell]"); if (ce && ce !== painting.last) { painting.last = ce; paint(ce); } };
        const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); painting = null; Store.commit(); };
        painting.last = cellEl;
        window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
      });
    },
    change(el) {
      const c = Store.cls, k = el.dataset.on;
      if (k === "autoFit") { c.layout.autoFit = el.checked; if (el.checked) Room.fitToStudents(c); Store.commit(); return; }
      if (k === "historyDepth") c.room.opts.historyDepth = Number(el.value);
      else c.room.opts[k] = el.checked;
      Store.commit();
    },
    step(key, d, min, max) {
      const L = Store.cls.layout; L[key] = U.clamp(L[key] + d, min, max); L.touched = true;
      if (key === "rows") L.autoFit = false; else Room.fitIfAuto(Store.cls);
      Store.commit();
    },
    drop(drag, drop) {
      const c = Store.cls; if (!c.room.cur) return;
      const [dt, dv] = drag.split(":"), [pt, pv] = drop.split(":");
      if (dt === "seat" && pt === "seat") { swap(c, dv, pv); sel = null; Store.commit(); }
      else if (dt === "stu" && pt === "seat") { c.room.cur.assign[pv] = dv; Store.commit(); }
      else if (dt === "seat" && pt === "pool") { delete c.room.cur.assign[dv]; Store.commit(); }
    },
    actions: {
      tab(el) { tab = el.dataset.t; sel = null; UI.renderPage(); },
      generate() { undo.length = 0; generate(Store.cls); },
      game() { undo.length = 0; Game.open(Store.cls); },
      undo() { const c = Store.cls; if (!undo.length || !c.room.cur) return; c.room.cur.assign = undo.pop(); Store.commit(); },
      edit() {
        const c = Store.cls, cur = c.room.cur;
        Room.openEditor({ title: "자리 편집 · 1:1 교체", layout: cur.layout, assign: cur.assign, onSave: (as) => { undo.push(U.clone(cur.assign)); cur.assign = as; Store.commit(); UI.toast("편집한 자리를 저장했어요"); } });
      },
      view(el) { Store.cls.layout.view = el.dataset.v; Store.commit(); },
      "flip-present"() { const L = Store.cls.layout; L.view = L.view === "teacher" ? "student" : "teacher"; Store.commit(); },
      "pair-rule"(el) { Store.cls.room.opts.pairRule = el.dataset.v; Store.commit(); },
      "group-rows"(el) { const L = Store.cls.layout; L.groupRows = Number(el.dataset.v); if (L.groupRows && L.per < 2) L.per = 2; L.touched = true; Room.fitIfAuto(Store.cls); Store.commit(); },
      "fit-now"() { const c = Store.cls; c.layout.autoFit = true; Room.fitToStudents(c); c.layout.touched = true; Store.commit(); UI.toast(`${Room.stuList(c).length}자리로 맞췄어요`); },
      preset(el) {
        const L = Store.cls.layout; const n = Room.stuList(Store.cls).length || 26;
        const p = el.dataset.p;
        if (p === "pair") Object.assign(L, { per: 2, groupRows: 0, segs: 3, rows: Math.max(3, Math.ceil(n / 6)) });
        if (p === "g4") Object.assign(L, { per: 2, groupRows: 2, segs: 3, rows: Math.max(4, Math.ceil(n / 12) * 2) });
        if (p === "g6") Object.assign(L, { per: 3, groupRows: 2, segs: 2, rows: Math.max(4, Math.ceil(n / 12) * 2) });
        if (p === "solo") Object.assign(L, { per: 1, groupRows: 0, segs: 6, rows: Math.max(3, Math.ceil(n / 6)) });
        L.cells = {}; L.touched = true; L.autoFit = true; Room.fitToStudents(Store.cls);
        Store.commit(); UI.toast("배열을 바꾸고 학생 수에 맞췄어요. 남녀 자리를 다시 정해 주세요.", "info");
      },
      brush(el) { brush = el.dataset.b; UI.renderPage(); },
      pattern(el) { const c = Store.cls, p = el.dataset.p; if (p === "on") c.layout.autoFit = false; else Room.fitIfAuto(c); applyPattern(c, p); c.layout.touched = true; Store.commit(); },
      "load-plan"(el) {
        const c = Store.cls, m = Number(el.dataset.m); const it = c.plan.items[m];
        c.room.cur = { assign: U.clone(it.assign), layout: U.clone(c.plan.layout), at: Date.now(), label: `${m}월 자리 (연간 계획)`, src: "plan-" + m };
        Store.commit(); UI.toast(`${m}월 계획 자리를 불러왔어요`);
      },
      async "save-history"() {
        const c = Store.cls; const cur = c.room.cur;
        const label = await UI.prompt("기록으로 저장", cur.label || `${new Date().getMonth() + 1}월 자리`, { label: "기록 이름", ok: "저장" });
        if (!label) return;
        c.room.history.unshift({ id: U.uid("h"), kind: "room", label, at: Date.now(), layout: U.clone(cur.layout), assign: U.clone(cur.assign) });
        cur.label = label;
        Store.commit(); Store.snapshot("배치 기록 저장"); UI.toast("기록으로 저장했어요. 다음 배치 때 이전 짝을 피합니다.");
      },
      print() {
        const c = Store.cls, cur = c.room.cur;
        Room.askPrint(c, cur.layout, cur.assign, `${c.name} 자리 배치표`, `${cur.label || ""} · ${U.fmtDate(Date.now(), false)}`, cur.label || "");
      },
      csv() {
        const c = Store.cls, cur = c.room.cur, byId = Room.byId(c);
        const partners = Room.partnersOf(cur.layout, cur.assign);
        const rows = [["분단", "줄", "자리", "번호", "이름", "성별", "짝"]];
        SM.roomMap(cur.layout).seats.forEach((s) => {
          const st = byId.get(cur.assign[s.key]); if (!st) return;
          rows.push([s.seg + 1, s.r + 1, (s.c % cur.layout.per) + 1, st.no, st.name, st.gender === "F" ? "여" : "남", (partners[st.id] || []).map((id) => byId.get(id)?.name).join(" ")]);
        });
        U.download(U.fname(c.name, "자리", U.monthOf(cur.label)) + ".csv", U.csv(rows), "text/csv;charset=utf-8");
      },
      async "clear-cur"() { if (await UI.confirm("현재 배치를 비울까요? (기록은 유지됩니다)", { ok: "비우기" })) { Store.cls.room.cur = null; Store.commit(); } },
    },
  };
  // 클릭으로 자리 맞바꾸기
  document.addEventListener("click", (e) => {
    if (UI.page !== "room" || tab !== "arrange" || e.target.closest(".modal")) return;
    const s = e.target.closest(".room .seat[data-seat]"); if (!s) return;
    const key = s.dataset.seat, c = Store.cls;
    if (!c.room.cur) return;
    if (!sel) { sel = key; UI.renderPage(); }
    else if (sel === key) { sel = null; UI.renderPage(); }
    else { swap(c, sel, key); sel = null; Store.commit(); }
  });
  UI.register("room", P);
})();
