/* 버스 자리 — 버스별 설정 · 인원 분배 · 좌석 배치 */
(function () {
  const { esc, icon } = U;
  let tab = "alloc", sel = null;
  const LAYOUTS = [["2+2", 2, 2], ["2+1", 2, 1], ["1+2", 1, 2], ["1+1", 1, 1], ["3+2", 3, 2]];

  const byId = () => new Map(Store.cls.students.map((s) => [s.id, s]));
  const active = () => Store.activeStudents();
  function busOf(c, sid) { return c.buses.list.find((b) => b.studentIds.includes(sid)); }
  function cleanup(c) {
    const ok = new Set(active().map((s) => s.id));
    c.buses.list.forEach((b) => {
      b.studentIds = b.studentIds.filter((id) => ok.has(id));
      Object.keys(b.assign).forEach((k) => { if (!ok.has(b.assign[k]) || !b.studentIds.includes(b.assign[k])) delete b.assign[k]; });
    });
  }

  function allocView(c) {
    const bmap = byId();
    const pool = Store.sortedStudents(active().filter((s) => !busOf(c, s.id)));
    return `
    <div class="split left">
      <div class="stack sticky">
        <div class="card"><div class="card-head"><h3>${icon("bus")}버스 설정</h3><button class="btn btn-sm btn-soft" data-act="add-bus">${icon("plus")}버스 추가</button></div>
          <div class="card-body stack">
            ${c.buses.list.map((b, i) => {
              const cap = SM.busCapacity(b);
              const lay = LAYOUTS.find(([, l, r]) => l === b.left && r === b.right) || LAYOUTS[0];
              return `<div class="list-item" style="flex-direction:column;align-items:stretch;gap:10px" data-bus="${b.id}">
                <div class="row"><input class="input input-sm grow bold" value="${esc(b.name)}" data-on="bus-name"><span class="badge primary">${cap}석</span>${c.buses.list.length > 1 ? `<button class="btn btn-xs btn-icon btn-ghost btn-danger" data-act="del-bus">${icon("trash")}</button>` : ""}</div>
                <div class="row between"><span class="small muted">좌석 줄 수</span>${UI.stepper("rows|" + b.id, b.rows, 3, 16)}</div>
                <div class="row between"><span class="small muted">좌석 배열</span><select class="select input-sm" data-on="bus-layout" style="width:110px">${LAYOUTS.map(([t]) => `<option ${t === lay[0] ? "selected" : ""}>${t}</option>`).join("")}</select></div>
                <div class="row between"><span class="small muted">인솔 교사석 (앞쪽)</span>${UI.stepper("reserved|" + b.id, b.reserved, 0, 6)}</div>
                <label class="row between small" style="cursor:pointer"><span class="muted">맨 뒷줄 통좌석</span><label class="switch" style="padding:0"><input type="checkbox" data-on="bus-back" ${b.back ? "checked" : ""}><span class="tg"></span></label></label>
              </div>`;
            }).join("")}
          </div></div>
      </div>
      <div class="stack">
        <div class="card"><div class="card-head"><h3>${icon("users")}인원 분배</h3>
          <div class="row"><span class="small muted">전체 다시 나누기</span><button class="btn btn-sm" data-act="auto" data-m="balanced">${icon("shuffle")}랜덤 (남녀 균형)</button><button class="btn btn-sm" data-act="auto" data-m="number">번호순</button><button class="btn btn-sm btn-ghost" data-act="reset-alloc">비우기</button></div></div>
          <div class="card-body stack">
            <div class="small muted">학생을 끌어서 다른 버스로 옮길 수 있어요. 버스 정원은 좌석 수(인솔석 제외)입니다.</div>
            <div class="board-cols">
              ${c.buses.list.map((b, i) => {
                const cap = SM.busCapacity(b), ids = b.studentIds; const m = ids.filter((id) => bmap.get(id)?.gender !== "F").length;
                return `<div class="team" data-drop="bus:${b.id}">
                  <div class="team-head"><span class="dot" style="background:${["#5b5bf0", "#ec4d8b", "#16a34a", "#f59f0b", "#0ea5e9", "#a855f7"][i % 6]}"></span><b class="grow">${esc(b.name)}</b><span class="badge ${ids.length > cap ? "danger" : ""}">${ids.length}/${cap}</span>${pool.length && ids.length < cap ? `<button class="btn btn-xs btn-soft" data-act="fill-bus" data-bus="${b.id}" title="아직 배정되지 않은 학생을 이 버스에 모두 넣기">${icon("plus")}남은 학생 모두</button>` : ""}</div>
                  <div class="team-body">${Store.sortedStudents(ids.map((id) => bmap.get(id)).filter(Boolean)).map((s) => UI.chip(s, { drag: "stu:" + s.id })).join("") || `<div class="slot-empty muted small" style="text-align:center;padding:14px">여기로 끌어 놓기</div>`}</div>
                  <div class="team-foot small muted">남 ${m} · 여 ${ids.length - m}</div>
                </div>`;
              }).join("")}
            </div>
            <div><div class="row between" style="margin-bottom:6px"><span class="label">아직 배정되지 않은 학생 (${pool.length})</span>${pool.length ? `<div class="row"><span class="small muted">남은 학생만</span><button class="btn btn-xs" data-act="fill-rest" data-m="balanced">${icon("shuffle")}버스별로 나눠 넣기</button><button class="btn btn-xs" data-act="fill-rest" data-m="number">번호순으로 채우기</button>${c.buses.list.length === 1 ? "" : ""}</div>` : ""}</div>
              <div class="pool chips" data-drop="pool">${pool.map((s) => UI.chip(s, { drag: "stu:" + s.id })).join("") || '<span class="small muted">모든 학생이 배정되었어요 👍</span>'}</div></div>
            <button class="btn btn-primary btn-lg" data-act="tab" data-t="seats" style="align-self:flex-end">다음: 좌석 배치 →</button>
          </div></div>
      </div>
    </div>`;
  }

  function seatsView(c) {
    const bmap = byId(); const o = c.buses;
    const any = c.buses.list.some((b) => Object.keys(b.assign).length);
    return `
    <div class="card"><div class="card-body row between">
      <div class="row">
        <span class="label">짝 성별</span>
        <div class="seg">${[["same", "같은 성별"], ["mixed", "남녀 짝"], ["any", "상관없음"]].map(([v, t]) => `<button class="${o.pairRule === v ? "on" : ""}" data-act="pair-rule" data-v="${v}">${t}</button>`).join("")}</div>
        ${UI.teacherView ? `<label class="switch" style="padding:0 0 0 12px;gap:8px"><span class="txt"><b class="small">교사 설정 적용</b></span><input type="checkbox" data-on="useRules" ${o.useRules ? "checked" : ""}><span class="tg"></span></label>` : ""}
      </div>
      <div class="row">
        ${any ? `<button class="btn" data-act="print">${icon("printer")}인쇄</button><button class="btn" data-act="csv">${icon("download")}CSV</button>` : ""}
        <button class="btn btn-primary" data-act="seat-all">${icon("shuffle")}${any ? "다시 배치" : "좌석 배치하기"}</button>
      </div>
    </div></div>
    <div class="bus-list" style="margin-top:16px">
      ${c.buses.list.map((b) => SM.renderBus(b, {
        assign: b.assign, byId: bmap, dnd: "bs-" + b.id, sel: sel && sel.bus === b.id ? sel.key : null, marks: UI.seatMarks(c.rules),
        title: `<div class="bus-title"><b>${esc(b.name)}</b><span class="row"><span class="badge">${b.studentIds.length}명</span><button class="btn btn-xs btn-ghost" data-act="seat-one" data-bus="${b.id}">${icon("refresh")}</button></span></div>`,
      })).join("")}
    </div>
    <p class="help" style="margin-top:12px">좌석을 클릭하거나 끌어서 같은 버스 안에서 자리를 맞바꿀 수 있어요.</p>`;
  }

  function seatBus(c, b) {
    const bmap = byId();
    const sts = b.studentIds.map((id) => bmap.get(id)).filter(Boolean);
    const useR = c.buses.useRules;
    const res = Engine.solve(SM.busMap(b), sts, {
      followSeatGender: false, pairRule: c.buses.pairRule, leaderSpread: false, avoidPrevPair: false, avoidSameSeat: false, rotateZones: false, emptyBack: true,
      separate: useR ? c.rules.separate : [], together: useR ? c.rules.together : [], restarts: 2,
    });
    b.assign = res.assign;
    return res.stats;
  }

  const P = {
    render() {
      const c = Store.cls; cleanup(c);
      const total = U.sum(c.buses.list.map(SM.busCapacity));
      return `
      <div class="page-head">
        <div><h1>버스 자리</h1><p>체험학습 버스별로 좌석 배열을 정하고, 학생을 나눈 뒤 짝을 배치합니다.</p></div>
        <div class="actions"><span class="badge primary">버스 ${c.buses.list.length}대 · 총 ${total}석 · 학생 ${active().length}명</span></div>
      </div>
      <div class="tabs">
        <button class="${tab === "alloc" ? "on" : ""}" data-act="tab" data-t="alloc">${icon("bus")}1. 버스 · 인원 분배</button>
        <button class="${tab === "seats" ? "on" : ""}" data-act="tab" data-t="seats">${icon("seat")}2. 좌석 배치</button>
      </div>
      ${tab === "alloc" ? allocView(c) : seatsView(c)}`;
    },
    change(el) {
      const c = Store.cls, k = el.dataset.on;
      const b = c.buses.list.find((x) => x.id === el.closest("[data-bus]")?.dataset.bus);
      if (k === "bus-name") { b.name = el.value.trim() || b.name; Store.commit(); }
      else if (k === "bus-layout") { const l = LAYOUTS.find(([t]) => t === el.value); b.left = l[1]; b.right = l[2]; b.assign = {}; Store.commit(); }
      else if (k === "bus-back") { b.back = el.checked; b.assign = {}; Store.commit(); }
      else if (k === "useRules") { c.buses.useRules = el.checked; Store.commit(); }
    },
    step(key, d, min, max) {
      const [k, id] = key.split("|"); const b = Store.cls.buses.list.find((x) => x.id === id);
      b[k] = U.clamp(b[k] + d, min, max); b.assign = {}; Store.commit();
    },
    drop(drag, drop) {
      const c = Store.cls;
      const [dt, dv] = drag.split(":"); const [pt, pv] = drop.split(":");
      if (dt === "stu") {
        const from = busOf(c, dv);
        if (pt === "bus") {
          const to = c.buses.list.find((b) => b.id === pv); if (!to || to === from) return;
          if (to.studentIds.length >= SM.busCapacity(to)) UI.toast(`${to.name} 정원을 넘었어요`, "err");
          if (from) { from.studentIds = from.studentIds.filter((x) => x !== dv); from.assign = {}; }
          to.studentIds.push(dv); to.assign = {}; Store.commit();
        } else if (pt === "pool" && from) { from.studentIds = from.studentIds.filter((x) => x !== dv); from.assign = {}; Store.commit(); }
      } else if (dt.startsWith("bs-") && pt.startsWith("bs-") && dt === pt) {
        const b = c.buses.list.find((x) => x.id === dt.slice(3));
        const x = b.assign[dv], y = b.assign[pv];
        if (y) b.assign[dv] = y; else delete b.assign[dv];
        if (x) b.assign[pv] = x; else delete b.assign[pv];
        sel = null; Store.commit();
      }
    },
    actions: {
      tab(el) { tab = el.dataset.t; sel = null; UI.renderPage(); },
      "add-bus"() { const c = Store.cls; c.buses.list.push(Store.newBus(`${c.buses.list.length + 1}호차`)); Store.commit(); },
      async "del-bus"(el) {
        const c = Store.cls, id = el.closest("[data-bus]").dataset.bus;
        if (!(await UI.confirm("이 버스를 삭제할까요? 배정된 학생은 미배정으로 돌아갑니다.", { danger: true, ok: "삭제" }))) return;
        c.buses.list = c.buses.list.filter((b) => b.id !== id); Store.commit();
      },
      auto(el) {
        const c = Store.cls, list = c.buses.list, sts = active();
        const caps = list.map(SM.busCapacity);
        if (U.sum(caps) < sts.length) UI.toast(`좌석이 ${sts.length - U.sum(caps)}석 부족해요. 버스를 추가하거나 줄을 늘려 주세요.`, "err");
        const sizes = Engine.splitByCapacity(sts.length, caps);
        let groups;
        if (el.dataset.m === "number") {
          const sorted = Store.sortedStudents(sts); let p = 0;
          groups = sizes.map((n) => sorted.slice(p, (p += n)).map((s) => s.id));
        } else {
          groups = Engine.makeTeams(sts, sizes.filter((x) => x > 0), { genderBalance: true, leaderSpread: true, together: c.buses.useRules ? c.rules.together : [], useRules: true });
          let gi = 0; groups = sizes.map((n) => (n > 0 ? groups[gi++] : []));
        }
        list.forEach((b, i) => { b.studentIds = groups[i] || []; b.assign = {}; });
        Store.commit(); UI.toast("학생을 버스별로 나눴어요");
      },
      /* 남은(미배정) 학생을 한 버스에 모두 넣기 */
      "fill-bus"(el) {
        const c = Store.cls, b = c.buses.list.find((x) => x.id === el.dataset.bus);
        const pool = Store.sortedStudents(active().filter((s) => !busOf(c, s.id)));
        const room = Math.max(0, SM.busCapacity(b) - b.studentIds.length), add = pool.slice(0, room);
        b.studentIds.push(...add.map((s) => s.id)); b.assign = {};
        Store.commit();
        UI.toast(pool.length > room ? `${b.name} 정원이 ${room}석 남아 ${add.length}명만 넣었어요` : `${add.length}명을 ${b.name}에 넣었어요`, pool.length > room ? "info" : "ok");
      },
      /* 남은 학생만 버스별 남은 자리에 맞춰 나눠 넣기 (이미 넣은 학생은 그대로) */
      "fill-rest"(el) {
        const c = Store.cls, list = c.buses.list;
        const pool = Store.sortedStudents(active().filter((s) => !busOf(c, s.id)));
        const caps = list.map((b) => Math.max(0, SM.busCapacity(b) - b.studentIds.length));
        if (U.sum(caps) < pool.length) UI.toast(`남은 자리가 ${pool.length - U.sum(caps)}석 부족해요. 버스를 추가하거나 줄을 늘려 주세요.`, "err");
        const sizes = Engine.splitByCapacity(Math.min(pool.length, U.sum(caps)), caps);
        let groups;
        if (el.dataset.m === "number") { let p = 0; groups = sizes.map((n) => pool.slice(p, (p += n)).map((s) => s.id)); }
        else { const g = Engine.makeTeams(pool.slice(0, U.sum(sizes)), sizes.filter((x) => x > 0), { genderBalance: true, leaderSpread: true, useRules: false }); let gi = 0; groups = sizes.map((n) => (n > 0 ? g[gi++] : [])); }
        list.forEach((b, i) => { if (groups[i] && groups[i].length) { b.studentIds.push(...groups[i]); b.assign = {}; } });
        Store.commit(); UI.toast(`남은 학생 ${U.sum(sizes)}명을 버스에 나눠 넣었어요`);
      },
      "reset-alloc"() { Store.cls.buses.list.forEach((b) => { b.studentIds = []; b.assign = {}; }); Store.commit(); },
      "pair-rule"(el) { Store.cls.buses.pairRule = el.dataset.v; Store.commit(); },
      "seat-all"() {
        const c = Store.cls;
        if (!c.buses.list.some((b) => b.studentIds.length)) { tab = "alloc"; UI.renderPage(); return UI.toast("먼저 학생을 버스에 나눠 주세요", "err"); }
        let hard = 0;
        try { c.buses.list.forEach((b) => { if (b.studentIds.length) hard += seatBus(c, b).hard; }); }
        catch (e) { return UI.toast(e.message, "err"); }
        Store.commit(); UI.toast(hard ? "일부 규칙을 지키지 못했어요" : "버스 좌석을 배치했어요", hard ? "err" : "ok");
      },
      "seat-one"(el) {
        const c = Store.cls; const b = c.buses.list.find((x) => x.id === el.dataset.bus);
        try { seatBus(c, b); Store.commit(); } catch (e) { UI.toast(e.message, "err"); }
      },
      print() {
        const c = Store.cls, bmap = byId();
        const buses = c.buses.list.map((b) => SM.renderBus(b, { assign: b.assign, byId: bmap, title: `<div class="bus-title"><b>${esc(b.name)}</b><span>${b.studentIds.length}명</span></div>` })).join("");
        const lists = `<div class="board-cols">${c.buses.list.map((b) => `<div class="team"><div class="team-head"><b>${esc(b.name)}</b></div><div class="team-body">${Store.sortedStudents(b.studentIds.map((id) => bmap.get(id)).filter(Boolean)).map((s) => UI.chip(s)).join("")}</div></div>`).join("")}</div>`;
        UI.print(UI.printPage(`${c.name} 버스 좌석 배치`, U.fmtDate(Date.now(), false), `<div class="bus-list">${buses}</div>`) + UI.printPage(`${c.name} 버스별 명단`, "", lists), U.fname(c.name, "버스자리"));
      },
      csv() {
        const c = Store.cls, bmap = byId(); const rows = [["버스", "줄", "좌석", "번호", "이름", "성별", "짝"]];
        c.buses.list.forEach((b) => {
          const map = SM.busMap(b);
          const partner = {};
          map.pairs.forEach((p) => p.forEach((i) => { const a = b.assign[map.seats[i].key]; if (a) partner[a] = p.filter((j) => j !== i).map((j) => bmap.get(b.assign[map.seats[j].key])?.name).filter(Boolean).join(" "); }));
          map.seats.forEach((s) => { const st = bmap.get(b.assign[s.key]); if (st) rows.push([b.name, s.r + 1, s.c < b.left ? "왼쪽" : s.c > b.left ? "오른쪽" : "가운데", st.no, st.name, st.gender === "F" ? "여" : "남", partner[st.id] || ""]); });
        });
        U.download(U.fname(c.name, "버스자리") + ".csv", U.csv(rows), "text/csv;charset=utf-8");
      },
    },
  };
  // 클릭으로 좌석 맞바꾸기
  document.addEventListener("click", (e) => {
    if (UI.page !== "bus" || tab !== "seats") return;
    const s = e.target.closest(".bus .seat[data-seat]"); if (!s) return;
    const bus = s.closest("[data-bus]").dataset.bus, key = s.dataset.seat;
    if (!sel || sel.bus !== bus) { sel = { bus, key }; UI.renderPage(); return; }
    if (sel.key === key) { sel = null; UI.renderPage(); return; }
    P.drop(`bs-${bus}:${sel.key}`, `bs-${bus}:${key}`);
  });
  UI.register("bus", P);
})();
