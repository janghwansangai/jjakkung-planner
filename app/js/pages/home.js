/* 홈 · 학생 명단 */
(function () {
  const { esc, icon } = U;

  /* ===================== 홈 ===================== */
  UI.register("home", {
    render() {
      const c = Store.cls, st = Store.activeStudents();
      const m = st.filter((s) => s.gender !== "F").length, f = st.length - m, lead = st.filter((s) => s.leader).length;
      const cap = SM.capacity(c.layout);
      const nowM = new Date().getMonth() + 1;
      const planM = c.plan && c.plan.items[nowM] ? nowM : null;
      const T = UI.teacherView;
      const steps = [
        ["students", "학생 명단 입력", T ? "이름·성별·리더 등록" : "이름·성별 등록", st.length > 0],
        ["room", "교실 설계", "분단·좌석·남녀 자리", !!c.layout.touched],
        ["room", "자리 배치", "조건에 맞춰 자동 배치", !!c.room.cur],
        ["plan", "연간 계획", "9개월 공평 배치", !!c.plan],
      ];
      const recent = c.room.history.slice(0, 4);
      return `
      <div class="hero">
        <h2>${esc(c.name)} 자리, 공평하고 빠르게 ✨</h2>
        <p>명단만 넣으면 남녀·${T ? "리더·" : ""}이전 짝까지 고려해 자리와 모둠, 1인 1역을 자동으로 짜 드려요.</p>
        <div class="actions">
          <button class="btn white" data-act="go" data-id="room">${icon("shuffle")}자리 배치하기</button>
          <button class="btn" data-act="go" data-id="plan">${icon("calendar")}연간 계획 만들기</button>
          <button class="btn" data-act="go" data-id="students">${icon("users")}학생 명단</button>
        </div>
        <div class="hero-deco">${"<i></i>".repeat(12)}</div>
      </div>
      <div class="grid-4" style="margin-top:18px">
        <div class="card stat"><div class="k">${icon("users")}학생</div><div class="v">${st.length}<small>명</small></div><div class="meter" style="margin-top:8px"><i style="width:${st.length ? (m / st.length) * 100 : 50}%;background:var(--boy)"></i><i style="flex:1;background:var(--girl)"></i></div><div class="tiny muted" style="margin-top:4px">남 ${m} · 여 ${f}</div></div>
        <div class="card stat"><div class="k">${icon("seat")}교실 좌석</div><div class="v">${cap.total}<small>석</small></div><div class="tiny muted" style="margin-top:12px">${cap.total >= st.length ? `여유 ${cap.total - st.length}석` : `<span style="color:var(--danger)">${st.length - cap.total}석 부족</span>`}</div></div>
        ${T ? `<div class="card stat"><div class="k">${icon("star")}리더</div><div class="v">${lead}<small>명</small></div><div class="tiny muted" style="margin-top:12px">모둠마다 고르게 배치</div></div>` : `<div class="card stat"><div class="k">${icon("roles")}학급 역할</div><div class="v">${c.roles.items.length}<small>개</small></div><div class="tiny muted" style="margin-top:12px">1인 1역 배정</div></div>`}
        <div class="card stat"><div class="k">${icon("history")}배치 기록</div><div class="v">${c.room.history.length}<small>회</small></div><div class="tiny muted" style="margin-top:12px">이전 짝·자리 피하기에 사용</div></div>
      </div>
      <div class="card" style="margin-top:18px">
        <div class="card-head"><h3>${icon("sparkles")}시작하기</h3><span class="sub">순서대로 진행하면 쉬워요</span></div>
        <div class="card-body"><div class="steps">
          ${steps.map(([go, t, d, done], i) => `<button class="step ${done ? "done" : ""}" data-act="go" data-id="${go}"><div class="n">${done ? icon("check") : i + 1}</div><b>${t}</b><small>${d}</small></button>`).join("")}
        </div></div>
      </div>
      <div class="grid-2" style="margin-top:16px">
        <div class="card">
          <div class="card-head"><h3>${icon("grid")}${planM ? `${nowM}월 계획 자리` : "현재 자리"}</h3><button class="btn btn-sm btn-ghost" data-act="go" data-id="${planM ? "plan" : "room"}">자세히</button></div>
          <div class="card-body">${(() => {
            const assign = planM ? c.plan.items[nowM].assign : c.room.cur && c.room.cur.assign;
            const layout = planM ? c.plan.layout : c.room.cur ? c.room.cur.layout || c.layout : null;
            if (!assign) return UI.empty("grid", "아직 배치가 없어요", "교실 자리에서 자동 배치를 시작해 보세요.");
            return SM.renderRoom(layout, { assign, byId: new Map(c.students.map((s) => [s.id, s])), size: "mini" });
          })()}</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>${icon("history")}최근 기록</h3><button class="btn btn-sm btn-ghost" data-act="go" data-id="data">전체 보기</button></div>
          <div class="card-body">${recent.length ? recent.map((h) => `<div class="list-item"><div class="ill" style="width:34px;height:34px;border-radius:10px;background:var(--primary-weak);color:var(--primary);display:grid;place-items:center">${icon("grid")}</div><div class="meta"><b>${esc(h.label)}</b><small>${U.fmtDate(h.at)}</small></div></div>`).join("")
            : UI.empty("archive", "기록이 없어요", "배치를 '기록으로 저장'하면 다음 배치 때 이전 짝·자리를 피합니다.")}</div>
        </div>
      </div>`;
    },
  });

  /* ===================== 학생 명단 ===================== */
  const picked = new Set(); // 선택 삭제용
  function removeStudents(ids) {
    const c = Store.cls, set = new Set(ids);
    c.students = c.students.filter((s) => !set.has(s.id));
    ["separate", "together"].forEach((k) => (c.rules[k] = c.rules[k].filter((r) => !set.has(r.a) && !set.has(r.b))));
    ["fixed", "zones"].forEach((k) => (c.rules[k] = c.rules[k].filter((r) => !set.has(r.sid))));
    c.buses.list.forEach((b) => (b.studentIds = b.studentIds.filter((id) => !set.has(id))));
    ids.forEach((id) => picked.delete(id));
    Room.fitIfAuto(c); Store.commit();
  }
  // 학생 명단 화면에서 엑셀 셀을 그대로 Ctrl+V → 붙여넣기 창(미리보기)으로
  document.addEventListener("paste", (e) => {
    if (UI.page !== "students" || document.querySelector(".modal")) return;
    const text = (e.clipboardData || window.clipboardData)?.getData("text/plain") || "";
    if (!text.trim()) return;
    const multi = /[\t\n]/.test(text.trim());
    if (e.target.closest && e.target.closest("input,textarea,select") && !multi) return; // 칸 하나에 글자 붙여넣기는 그대로
    e.preventDefault();
    UI.pages.students.actions.paste(text);
  });
  const FRONT = [["", "없음"], ["1", "앞 1줄"], ["2", "앞 2줄"], ["3", "앞 3줄"], ["1c", "앞 1줄·가운데"], ["2c", "앞 2줄·가운데"]];
  const frontVal = (s) => (s.front ? String(s.front) + (s.frontCenter ? "c" : "") : "");
  let filter = "";
  const S = {
    render() {
      const c = Store.cls;
      const list = Store.sortedStudents(c.students);
      const shown = filter ? list.filter((s) => s.name.includes(filter) || String(s.no).includes(filter)) : list;
      const act = c.students.filter((s) => s.active !== false);
      const m = act.filter((s) => s.gender !== "F").length;
      const fixedIds = new Set(c.rules.fixed.map((f) => f.sid)), T = UI.teacherView;
      return `
      <div class="page-head">
        <div><h1>학생 명단</h1><p>엑셀에서 <b>번호·이름·성별</b> 칸을 드래그해 복사(Ctrl+C)한 뒤, 이 화면에서 바로 <b>Ctrl+V</b>(맥은 ⌘+V)를 누르면 한꺼번에 들어가요.</p></div>
        <div class="actions">
          <button class="btn" data-act="sample">${icon("sparkles")}예시 명단</button>
          <button class="btn" data-act="import-csv">${icon("upload")}CSV 불러오기</button>
          <button class="btn" data-act="export-csv">${icon("download")}CSV 내보내기</button>
          <button class="btn btn-primary" data-act="paste">${icon("clipboard")}엑셀 붙여넣기</button>
          ${c.students.length ? `<button class="btn btn-ghost btn-danger" data-act="clear">${icon("trash")}명단 전체 삭제</button>` : ""}
        </div>
      </div>
      <div class="split">
        <div class="card">
          <div class="card-head">
            <h3>${icon("users")}${act.length}명 <span class="badge boy">남 ${m}</span><span class="badge girl">여 ${act.length - m}</span>${T ? `<span class="badge leader">${icon("star")}리더 ${act.filter((s) => s.leader).length}</span>` : ""}</h3>
            <div class="row">${picked.size ? `<button class="btn btn-sm btn-danger" data-act="del-picked">${icon("trash")}선택한 ${picked.size}명 삭제</button><button class="btn btn-sm btn-ghost" data-act="unpick">선택 해제</button>` : ""}<input class="input input-sm" style="width:160px" placeholder="이름 검색" value="${esc(filter)}" data-live="filter"></div>
          </div>
          <div class="card-body">
            ${c.students.length ? `<div class="table-wrap"><table class="table">
              <thead><tr><th class="c" style="width:40px"><input type="checkbox" data-on="pick-all" title="전체 선택" ${shown.length && shown.every((x) => picked.has(x.id)) ? "checked" : ""}></th><th class="c" style="width:70px">번호</th><th>이름</th><th class="c" style="width:120px">성별</th>${T ? `<th class="c" style="width:70px">리더</th><th class="c" style="width:130px">자리 배려</th><th>메모 (교사용)</th>` : ""}<th class="c" style="width:70px">참여</th><th style="width:44px"></th></tr></thead>
              <tbody>${shown.map((s) => `<tr data-id="${s.id}" style="${s.active === false ? "opacity:.45" : ""}${picked.has(s.id) ? ";background:var(--danger-bg)" : ""}">
                <td class="c"><input type="checkbox" data-on="pick" ${picked.has(s.id) ? "checked" : ""}></td>
                <td class="c"><input class="input num" value="${esc(s.no)}" data-on="no" inputmode="numeric"></td>
                <td><input class="input" value="${esc(s.name)}" data-on="name" style="font-weight:700"></td>
                <td class="c"><div class="seg"><button class="${s.gender !== "F" ? "on" : ""}" data-act="gender" data-g="M" style="${s.gender !== "F" ? "color:var(--boy)" : ""}">남</button><button class="${s.gender === "F" ? "on" : ""}" data-act="gender" data-g="F" style="${s.gender === "F" ? "color:var(--girl)" : ""}">여</button></div></td>
                ${T ? `<td class="c"><button class="btn btn-xs btn-icon ${s.leader ? "btn-soft" : "btn-ghost"}" data-act="leader" title="리더십 학생" style="${s.leader ? "color:var(--leader);background:var(--leader-bg)" : "color:var(--line-strong)"}">${icon("star", s.leader ? "fill" : "")}</button></td>
                <td class="c">${UI.teacherView ? (fixedIds.has(s.id) ? `<button class="btn btn-xs btn-soft" data-act="go" data-id="teacher" title="교사 설정에서 바꿀 수 있어요">${icon("pin")}자리 고정</button>` : `<select class="select input-sm" data-on="front" style="width:118px">${FRONT.map(([v, t]) => `<option value="${v}" ${frontVal(s) === v ? "selected" : ""}>${t}</option>`).join("")}</select>`) : `<span class="muted small">—</span>`}</td>
                <td><input class="input" value="${esc(s.note || "")}" data-on="note" placeholder="—"></td>` : ""}
                <td class="c"><label class="switch" style="justify-content:center;padding:0"><input type="checkbox" data-on="active" ${s.active !== false ? "checked" : ""}><span class="tg"></span></label></td>
                <td><button class="btn btn-xs btn-icon btn-ghost btn-danger" data-act="del" title="삭제">${icon("trash")}</button></td>
              </tr>`).join("")}</tbody></table></div>` : UI.empty("users", "학생을 추가해 주세요", "엑셀에서 명단 칸을 복사한 뒤 이 화면에서 Ctrl+V(⌘+V)를 누르거나, 오른쪽에서 한 명씩 추가하세요.", `<button class="btn btn-primary" data-act="paste">${icon("clipboard")}엑셀 붙여넣기</button> <button class="btn" data-act="sample">예시 명단으로 체험</button>`)}
          </div>
        </div>
        <div class="stack sticky">
          <div class="card"><div class="card-head"><h3>${icon("plus")}학생 추가</h3></div>
            <div class="card-body stack">
              <div class="row"><input class="input num" id="add-no" placeholder="번호" value="${(Math.max(0, ...c.students.map((s) => Number(s.no) || 0)) + 1)}"><input class="input grow" id="add-name" placeholder="이름 입력 후 Enter" data-live="add-enter"></div>
              <div class="seg block" id="add-g"><button class="on" data-act="add-g" data-g="M">남학생</button><button data-act="add-g" data-g="F">여학생</button></div>
              <button class="btn btn-primary btn-block" data-act="add">${icon("plus")}추가</button>
            </div>
          </div>
          ${T ? `<div class="card"><div class="card-head"><h3>${icon("info")}도움말</h3></div>
            <div class="card-body small muted stack" style="gap:6px">
              <div>• <b>리더(★)</b>: 모둠·팀 편성 시 리더가 한 모둠에 몰리지 않게 고르게 나눕니다.</div>
              <div>• <b>참여 끔</b>: 전학·장기결석 학생은 삭제 대신 끄면 이력이 보존됩니다.</div>
              <div>• <b>붙여넣기 형식</b>: <span class="kbd">번호</span> <span class="kbd">이름</span> <span class="kbd">성별</span> <span class="kbd">리더(O/X)</span> 순서. 열 순서가 달라도 자동 인식합니다.</div>
              <div>• <b>자리 배려</b>: 시력·키·청력 때문에 앞쪽이 필요한 학생은 ‘앞 1~3줄’을 고르세요. 자리 고정은 교사 설정에서 할 수 있어요.</div>
              <div>• 메모와 자리 배려는 교사 화면에서만 보입니다.</div>
            </div>
          </div>` : ""}
        </div>
      </div>`;
    },
    after(el) {
      const inp = el.querySelector("#add-name");
      if (inp) inp.onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing) S.actions.add(); };
    },
    live(el) {
      if (el.dataset.live === "filter") {
        filter = el.value.trim();
        const pos = el.selectionStart;
        UI.renderPage();
        const n = document.querySelector('[data-live="filter"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); }
      }
    },
    change(el) {
      if (el.dataset.on === "pick-all") { const ids = Store.sortedStudents(Store.cls.students).filter((x) => !filter || x.name.includes(filter) || String(x.no).includes(filter)).map((x) => x.id); ids.forEach((id) => (el.checked ? picked.add(id) : picked.delete(id))); UI.renderPage(); return; }
      if (el.dataset.on === "pick") { const id = el.closest("tr").dataset.id; el.checked ? picked.add(id) : picked.delete(id); UI.renderPage(); return; }
      const tr = el.closest("tr"); if (!tr) return;
      const st = Store.student(tr.dataset.id); if (!st) return;
      const k = el.dataset.on;
      if (k === "active") { st.active = el.checked; Room.fitIfAuto(Store.cls); Store.commit(); return; }
      if (k === "front") { const v = el.value; st.front = v ? Number(v[0]) : 0; st.frontCenter = v.endsWith("c"); if (!st.frontReason && v) st.frontReason = "시력"; Store.commit(); return; }
      st[k] = el.value.trim();
      Store.commit({ render: k === "no" });
    },
    actions: {
      gender(el) { const st = Store.student(el.closest("tr").dataset.id); st.gender = el.dataset.g; Store.commit(); },
      leader(el) { const st = Store.student(el.closest("tr").dataset.id); st.leader = !st.leader; Store.commit(); },
      async del(el) {
        const st = Store.student(el.closest("tr").dataset.id);
        if (!(await UI.confirm(`${st.name} 학생을 명단에서 삭제할까요?\n(이력 보존을 원하면 '참여'를 끄세요)`, { danger: true, ok: "삭제" }))) return;
        removeStudents([st.id]);
      },
      async "del-picked"() {
        const ids = Array.from(picked).filter((id) => Store.student(id)); if (!ids.length) return;
        const names = ids.slice(0, 6).map((id) => Store.student(id).name).join(", ") + (ids.length > 6 ? ` 외 ${ids.length - 6}명` : "");
        if (!(await UI.confirm(`선택한 ${ids.length}명을 명단에서 삭제할까요?\n${names}\n\n삭제 전 자동 백업이 만들어집니다.`, { danger: true, ok: `${ids.length}명 삭제` }))) return;
        await Store.snapshot("학생 삭제 전");
        removeStudents(ids); picked.clear(); UI.toast(`${ids.length}명을 삭제했어요`);
      },
      unpick() { picked.clear(); UI.renderPage(); },
      "add-g"(el) { document.querySelectorAll("#add-g button").forEach((b) => b.classList.toggle("on", b === el)); },
      add() {
        const name = document.getElementById("add-name").value.trim();
        if (!name) return document.getElementById("add-name").focus();
        const no = document.getElementById("add-no").value.trim();
        const g = document.querySelector("#add-g button.on").dataset.g;
        Store.cls.students.push({ id: U.uid("s"), no, name, gender: g, leader: false, note: "", active: true });
        Room.fitIfAuto(Store.cls); Store.commit();
        setTimeout(() => { const n = document.getElementById("add-name"); if (n) n.focus(); const b = document.querySelector(`#add-g [data-g="${g}"]`); if (b) S.actions["add-g"](b); }, 0);
      },
      async sample() {
        const c = Store.cls;
        if (c.students.length && !(await UI.confirm("현재 명단을 예시 명단(26명)으로 바꿀까요?", { ok: "바꾸기" }))) return;
        c.students = Store.SAMPLE.map(([name, g], i) => ({ id: U.uid("s"), no: String(i + 1), name, gender: g === "여" ? "F" : "M", leader: [0, 3, 6, 9, 13, 16, 21].includes(i), note: "", active: true }));
        c.rules = Object.assign(c.rules, { separate: [], together: [], fixed: [], zones: [] });
        c.room.cur = null; c.plan = null;
        Room.fitIfAuto(c); Store.commit(); UI.toast("예시 명단 26명을 불러왔습니다");
      },
      paste(prefill) {
        const m = UI.modal({
          title: "엑셀 · 한글 명단 붙여넣기", size: "mid",
          body: `<p class="muted small" style="margin-top:0">엑셀이나 한글 표에서 <b>번호 · 이름 · 성별 · 리더</b> 열을 복사해 붙여넣으세요. 이름만 있어도 됩니다.</p>
            <textarea class="input" rows="11" style="width:100%" placeholder="1&#9;김민준&#9;남&#9;O&#10;2&#9;이서연&#9;여&#10;3&#9;박도윤&#9;남"></textarea>
            <div class="row" style="margin-top:10px"><label class="row small"><input type="radio" name="pm" value="append" checked> 기존 명단에 추가</label><label class="row small"><input type="radio" name="pm" value="replace"> 기존 명단 바꾸기</label></div>
            <div class="small muted" id="paste-preview" style="margin-top:8px"></div>`,
          foot: `<button class="btn" data-close>취소</button><button class="btn btn-primary" data-ok>${icon("check")}가져오기</button>`,
        });
        const ta = m.el.querySelector("textarea"), pv = m.el.querySelector("#paste-preview");
        ta.oninput = () => {
          const r = parseRoster(ta.value);
          pv.innerHTML = r.length ? `인식된 학생 <b>${r.length}명</b> — 남 ${r.filter((s) => s.gender === "M").length}, 여 ${r.filter((s) => s.gender === "F").length}${UI.teacherView ? `, 리더 ${r.filter((s) => s.leader).length}` : ""}
            <div class="table-wrap" style="margin-top:8px;max-height:220px"><table class="table small"><thead><tr><th>번호</th><th>이름</th><th>성별</th>${UI.teacherView ? "<th>리더</th>" : ""}</tr></thead><tbody>${r.slice(0, 60).map((x) => `<tr><td>${esc(x.no)}</td><td class="bold">${esc(x.name)}</td><td><span class="badge ${x.gender === "F" ? "girl" : "boy"}">${x.gender === "F" ? "여" : "남"}</span></td>${UI.teacherView ? `<td>${x.leader ? "★" : ""}</td>` : ""}</tr>`).join("")}</tbody></table></div>` : "";
        };
        if (prefill) { ta.value = prefill; ta.oninput(); }
        m.el.querySelector("[data-ok]").onclick = () => {
          const r = parseRoster(ta.value); if (!r.length) return UI.toast("인식된 학생이 없습니다", "err");
          const c = Store.cls; const mode = m.el.querySelector('input[name="pm"]:checked').value;
          if (mode === "replace") { c.students = []; c.rules = Object.assign(c.rules, { separate: [], together: [], fixed: [], zones: [] }); c.room.cur = null; }
          c.students.push(...r); m.close(); Room.fitIfAuto(c); Store.commit(); UI.toast(`${r.length}명을 가져왔습니다 · 자리 ${SM.capacity(c.layout).total}석`);
        };
      },
      async "import-csv"() {
        const f = await U.readFile(".csv,.txt,.tsv"); if (!f) return;
        const r = parseRoster(f.text); if (!r.length) return UI.toast("인식된 학생이 없습니다", "err");
        Store.cls.students.push(...r); Room.fitIfAuto(Store.cls); Store.commit(); UI.toast(`${r.length}명을 가져왔습니다`);
      },
      "export-csv"() {
        const rows = [["번호", "이름", "성별", "리더", "참여", "메모"]].concat(Store.sortedStudents(Store.cls.students).map((s) => [s.no, s.name, s.gender === "F" ? "여" : "남", s.leader ? "O" : "", s.active !== false ? "O" : "X", s.note || ""]));
        U.download(U.fname(Store.cls.name, "명단") + ".csv", U.csv(rows), "text/csv;charset=utf-8");
      },
      async clear() {
        if (!(await UI.confirm("학생 명단을 모두 삭제할까요?\n삭제 전 자동 백업이 만들어집니다.", { danger: true, ok: "전체 삭제" }))) return;
        await Store.snapshot("명단 삭제 전");
        const c = Store.cls; c.students = []; c.rules = Object.assign(c.rules, { separate: [], together: [], fixed: [], zones: [] }); c.room.cur = null; c.plan = null; picked.clear(); Store.commit();
      },
    },
  };
  UI.register("students", S);

  /* 명단 파싱: 열 자동 인식 */
  function parseRoster(text) {
    const rows = U.parseTable(text || ""); if (!rows.length) return [];
    let start = 0;
    const head = rows[0].join(" ");
    let col = { no: -1, name: -1, g: -1, lead: -1 };
    if (/이름|성명|name/i.test(head)) {
      rows[0].forEach((h, i) => {
        if (/번호|no|번/i.test(h) && col.no < 0) col.no = i;
        else if (/이름|성명|name/i.test(h)) col.name = i;
        else if (/성별|gender|남녀/i.test(h)) col.g = i;
        else if (/리더|leader|임원/i.test(h)) col.lead = i;
      });
      start = 1;
    }
    const isG = (v) => /^(남|여|남자|여자|남학생|여학생|m|f|male|female|♂|♀)$/i.test(v);
    const isF = (v) => /^(여|여자|여학생|f|female|♀)$/i.test(v);
    const out = [];
    rows.slice(start).forEach((r, ri) => {
      let no = "", name = "", g = "M", lead = false;
      if (col.name >= 0) {
        no = col.no >= 0 ? r[col.no] : ""; name = r[col.name] || "";
        if (col.g >= 0) g = isF(r[col.g] || "") ? "F" : "M";
        if (col.lead >= 0) lead = /^(o|y|yes|1|리더|○|v|✓|★)$/i.test(r[col.lead] || "");
      } else {
        const rest = [];
        r.forEach((v) => {
          if (!no && /^\d{1,3}$/.test(v)) no = v;
          else if (isG(v)) g = isF(v) ? "F" : "M";
          else if (/^(o|리더|○|★|✓|v)$/i.test(v)) lead = true;
          else if (/^(x|-|✗)$/i.test(v)) { /* skip */ }
          else rest.push(v);
        });
        name = rest[0] || "";
        // "김민준 남" 처럼 한 칸에 성별이 붙은 경우
        const mm = name.match(/^(.+?)\s*[(\s]\s*(남|여)\s*\)?$/);
        if (mm) { name = mm[1]; g = mm[2] === "여" ? "F" : "M"; }
      }
      name = name.trim();
      if (!name) return;
      out.push({ id: U.uid("s"), no: no || String(ri + 1), name, gender: g, leader: lead, note: "", active: true });
    });
    return out;
  }
})();
