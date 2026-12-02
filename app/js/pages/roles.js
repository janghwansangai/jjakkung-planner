/* 역할 배정 — 역할 편집 · 랜덤/월별 순환 · 드래그 조정 */
(function () {
  const { esc, icon } = U;
  let tab = "edit";
  const byId = () => new Map(Store.cls.students.map((s) => [s.id, s]));
  const R = () => Store.cls.roles;
  const curKey = () => (R().mode === "once" ? "once" : R().view);
  function curAssign(create) {
    const r = R();
    if (r.mode === "once") return r.once;
    if (!r.plan[r.view] && create) r.plan[r.view] = {};
    return r.plan[r.view] || {};
  }
  const order = (ms) => ms.slice().sort((a, b) => ((a + 9) % 12) - ((b + 9) % 12));

  function editView(c) {
    const r = R(), n = Store.activeStudents().length, total = U.sum(r.items.map((x) => x.count || 0));
    return `
    <div class="split">
      <div class="card"><div class="card-head"><h3>${icon("roles")}역할 목록</h3>
        <div class="row"><button class="btn btn-sm" data-act="fit">${icon("wand")}학생 수에 맞추기</button><button class="btn btn-sm btn-soft" data-act="add-role">${icon("plus")}역할 추가</button></div></div>
        <div class="card-body">
          <div class="table-wrap"><table class="table">
            <thead><tr><th class="c" style="width:60px">아이콘</th><th>역할 이름</th><th class="c" style="width:130px">인원</th><th>하는 일</th><th style="width:44px"></th></tr></thead>
            <tbody>${r.items.map((x) => `<tr data-rid="${x.id}">
              <td class="c"><input class="input emoji-input" value="${esc(x.emoji || "")}" data-on="emoji" maxlength="4"></td>
              <td><input class="input bold" value="${esc(x.name)}" data-on="name"></td>
              <td class="c">${UI.stepper("count|" + x.id, x.count || 0, 0, 30)}</td>
              <td><input class="input" value="${esc(x.desc || "")}" data-on="desc" placeholder="—"></td>
              <td><button class="btn btn-xs btn-icon btn-ghost btn-danger" data-act="del-role">${icon("trash")}</button></td></tr>`).join("")}</tbody></table></div>
          <div class="row between" style="margin-top:12px">
            <span class="small">역할 자리 <b>${total}</b>개 · 학생 <b>${n}</b>명
              ${total === n ? '<span class="badge ok">1인 1역 딱 맞음</span>' : total < n ? `<span class="badge warn">${n - total}명은 역할 없음 (달마다 돌아가며)</span>` : `<span class="badge danger">${total - n}자리 남음</span>`}</span>
            <button class="btn btn-sm btn-ghost" data-act="preset">${icon("refresh")}기본 역할로 되돌리기</button>
          </div>
        </div></div>
      <div class="stack sticky">
        <div class="card"><div class="card-head"><h3>${icon("shuffle")}배정 방식</h3></div>
          <div class="card-body stack">
            <div class="seg block"><button class="${r.mode === "monthly" ? "on" : ""}" data-act="mode" data-v="monthly">월별 순환</button><button class="${r.mode === "once" ? "on" : ""}" data-act="mode" data-v="once">한 번 랜덤</button></div>
            ${r.mode === "monthly" ? `<div class="month-picker">${U.range(12, 1).map((m) => `<button class="${r.months.includes(m) ? "on" : ""}" data-act="month" data-m="${m}">${m}월</button>`).join("")}</div>
              <p class="help">달마다 <b>아직 해보지 않은 역할</b>을 우선 배정하고, 역할 없는 달도 모두에게 고르게 돌아가도록 최적 매칭(헝가리안 알고리즘)으로 계산합니다.</p>`
              : `<p class="help">지금 바로 한 번 랜덤 배정합니다. 직전 랜덤 배정과 같은 역할은 피합니다.</p>`}
            ${UI.switchRow("avoidRepeat", r.avoidRepeat, "같은 역할 반복 피하기")}
            <button class="btn btn-primary btn-lg btn-block" data-act="assign" ${n ? "" : "disabled"}>${icon("sparkles")}역할 배정하기</button>
          </div></div>
      </div>
    </div>`;
  }

  function resultView(c) {
    const r = R(), bmap = byId(); const st = Store.activeStudents();
    const has = r.mode === "once" ? Object.keys(r.once || {}).length : Object.keys(r.plan || {}).length;
    if (!has) return `<div class="card">${UI.empty("roles", "아직 배정 결과가 없어요", "역할 설정 탭에서 ‘역할 배정하기’를 눌러 주세요.", `<button class="btn btn-primary" data-act="tab" data-t="edit">역할 설정으로</button>`)}</div>`;
    const ms = order(Object.keys(r.plan).map(Number));
    if (r.mode === "monthly" && !r.plan[r.view]) r.view = ms[0];
    const as = curAssign();
    const assigned = new Set(Object.values(as).flat());
    const pool = Store.sortedStudents(st.filter((s) => !assigned.has(s.id)));
    return `
    ${r.mode === "monthly" ? `<div class="row" style="margin-bottom:14px;gap:6px">${ms.map((m) => `<button class="btn btn-sm ${r.view === m ? "btn-primary" : ""}" data-act="view" data-m="${m}">${m}월</button>`).join("")}<span class="grow"></span><button class="btn btn-sm ${r.view === "matrix" ? "btn-primary" : ""}" data-act="view" data-m="matrix">${icon("chart")}학생별 표</button></div>` : ""}
    ${r.view === "matrix" && r.mode === "monthly" ? matrix(c, ms, bmap) : `
    <div class="board-cols">
      ${r.items.map((x) => {
        const ids = (as[x.id] || []).filter((id) => bmap.has(id));
        const capCls = ids.length === x.count ? "full" : ids.length > x.count ? "over" : "";
        return `<div class="team role-card" data-drop="role:${x.id}">
          <div class="team-head"><span class="emo">${esc(x.emoji || "📌")}</span><div style="min-width:0"><b>${esc(x.name)}</b><div class="tiny muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(x.desc || "")}</div></div><span class="cap ${capCls}">${ids.length}/${x.count}</span></div>
          <div class="team-body">${ids.map((id) => UI.chip(bmap.get(id), { drag: "stu:" + id })).join("")}${U.range(Math.max(0, x.count - ids.length)).map(() => `<div class="slot-empty">빈 자리</div>`).join("")}</div>
        </div>`;
      }).join("")}
    </div>
    <div class="card" style="margin-top:16px"><div class="card-head"><h3>${icon("users")}역할 없는 학생 (${pool.length})</h3><span class="sub">끌어서 역할에 넣거나, 역할에서 빼려면 여기로 끌어 놓으세요</span></div>
      <div class="card-body"><div class="pool chips" data-drop="pool">${pool.map((s) => UI.chip(s, { drag: "stu:" + s.id })).join("") || '<span class="small muted">모든 학생이 역할을 맡았어요 👍</span>'}</div></div></div>`}`;
  }

  function matrix(c, ms, bmap) {
    const r = R(); const rmap = new Map(r.items.map((x) => [x.id, x]));
    const who = {}; ms.forEach((m) => Object.entries(r.plan[m] || {}).forEach(([rid, ids]) => ids.forEach((id) => ((who[id] = who[id] || {})[m] = rid))));
    return `<div class="card"><div class="card-body"><div class="table-wrap"><table class="table small">
      <thead><tr><th>번호</th><th>이름</th>${ms.map((m) => `<th class="c">${m}월</th>`).join("")}<th class="c">맡은 역할 수</th></tr></thead>
      <tbody>${Store.sortedStudents().map((s) => {
        const w = who[s.id] || {}; const seen = new Map();
        Object.values(w).forEach((rid) => seen.set(rid, (seen.get(rid) || 0) + 1));
        return `<tr><td>${esc(s.no)}</td><td class="bold"><span class="gender-dot ${s.gender}"></span> ${esc(s.name)}</td>${ms.map((m) => { const x = rmap.get(w[m]); return `<td class="c" style="${x && seen.get(w[m]) > 1 ? "color:var(--warn);font-weight:800" : ""}">${x ? esc(x.emoji + " " + x.name) : '<span class="muted">—</span>'}</td>`; }).join("")}<td class="c bold">${seen.size}</td></tr>`;
      }).join("")}</tbody></table></div><p class="help">주황색은 같은 역할을 두 번 이상 맡은 경우입니다.</p></div></div>`;
  }

  const P = {
    render() {
      const c = Store.cls, r = R();
      const has = r.mode === "once" ? Object.keys(r.once || {}).length : Object.keys(r.plan || {}).length;
      return `
      <div class="page-head">
        <div><h1>역할 배정</h1><p>1인 1역 등 학급 역할을 만들고, 랜덤 또는 달마다 돌아가며 공평하게 배정하세요.</p></div>
        ${has ? `<div class="actions"><button class="btn" data-act="print">${icon("printer")}인쇄</button><button class="btn" data-act="csv">${icon("download")}CSV</button></div>` : ""}
      </div>
      <div class="tabs">
        <button class="${tab === "edit" ? "on" : ""}" data-act="tab" data-t="edit">${icon("edit")}역할 설정</button>
        <button class="${tab === "result" ? "on" : ""}" data-act="tab" data-t="result">${icon("roles")}배정 결과</button>
      </div>
      ${tab === "edit" ? editView(c) : resultView(c)}`;
    },
    change(el) {
      const r = R(), k = el.dataset.on;
      if (k === "avoidRepeat") { r.avoidRepeat = el.checked; Store.commit(); return; }
      const x = r.items.find((i) => i.id === el.closest("tr").dataset.rid);
      x[k] = el.value.trim(); Store.commit({ render: false });
    },
    step(key, d, min, max) { const [, id] = key.split("|"); const x = R().items.find((i) => i.id === id); x.count = U.clamp((x.count || 0) + d, min, max); Store.commit(); },
    drop(drag, drop) {
      const [, sid] = drag.split(":"); const [pt, pv] = drop.split(":");
      const as = curAssign(true);
      Object.keys(as).forEach((rid) => (as[rid] = as[rid].filter((x) => x !== sid)));
      if (pt === "role") (as[pv] = as[pv] || []).push(sid);
      Store.commit();
    },
    actions: {
      tab(el) { tab = el.dataset.t; UI.renderPage(); },
      mode(el) { R().mode = el.dataset.v; Store.commit(); },
      month(el) { const r = R(), m = Number(el.dataset.m); r.months = r.months.includes(m) ? r.months.filter((x) => x !== m) : order(r.months.concat(m)); Store.commit(); },
      view(el) { const v = el.dataset.m; R().view = v === "matrix" ? "matrix" : Number(v); Store.commit(); },
      "add-role"() { R().items.push({ id: U.uid("r"), emoji: "📌", name: "새 역할", count: 1, desc: "" }); Store.commit(); },
      "del-role"(el) { const r = R(); r.items = r.items.filter((x) => x.id !== el.closest("tr").dataset.rid); Store.commit(); },
      async preset() {
        if (!(await UI.confirm("역할 목록을 기본 12개 역할로 되돌릴까요?", { ok: "되돌리기" }))) return;
        R().items = Store.newClass().roles.items; Store.commit();
      },
      fit() {
        const r = R(), n = Store.activeStudents().length; if (!r.items.length) return;
        let total = U.sum(r.items.map((x) => x.count || 0)); let i = 0;
        while (total < n) { r.items[i % r.items.length].count++; total++; i++; }
        const sorted = () => r.items.slice().sort((a, b) => b.count - a.count);
        while (total > n) { const x = sorted()[0]; if (x.count <= 1) break; x.count--; total--; }
        Store.commit(); UI.toast(`역할 자리를 ${total}개로 맞췄어요`);
      },
      assign() {
        const r = R(), st = Store.activeStudents();
        const roles = r.items.filter((x) => x.count > 0);
        if (!roles.length) return UI.toast("인원이 1명 이상인 역할이 없어요", "err");
        if (r.mode === "once") {
          const hist = Engine.roleHistory([r.once || {}]);
          r.once = Engine.assignRoles(st, roles, hist, { avoidRepeat: r.avoidRepeat });
        } else {
          if (!r.months.length) return UI.toast("배정할 달을 골라 주세요", "err");
          r.plan = Engine.planRoles(st, roles, order(r.months), { avoidRepeat: r.avoidRepeat });
          r.view = order(r.months)[0];
        }
        tab = "result"; Store.commit(); UI.toast("역할을 배정했어요");
      },
      print() {
        const c = Store.cls, r = R(), bmap = byId();
        const board = (as) => `<div class="board-cols">${r.items.filter((x) => x.count > 0).map((x) => `<div class="team role-card"><div class="team-head"><span class="emo">${esc(x.emoji)}</span><b>${esc(x.name)}</b></div><div class="team-body">${(as[x.id] || []).map((id) => bmap.get(id)).filter(Boolean).map((s) => UI.chip(s)).join("")}</div></div>`).join("")}</div>`;
        if (r.mode === "once") return UI.print(UI.printPage(`${c.name} 역할 배정표`, U.fmtDate(Date.now(), false), board(r.once)), U.fname(c.name, "역할표"));
        const ms = order(Object.keys(r.plan).map(Number));
        const m = UI.modal({ title: "역할 인쇄", body: `<div class="stack"><button class="btn btn-lg" data-v="cur">${icon("roles")}선택한 달 역할표 (게시용)</button><button class="btn btn-lg" data-v="all">${icon("calendar")}모든 달 역할표</button><button class="btn btn-lg" data-v="matrix">${icon("users")}학생별 월별 표</button></div>` });
        m.el.querySelectorAll("[data-v]").forEach((b) => (b.onclick = () => {
          const v = b.dataset.v; m.close();
          const cm = typeof r.view === "number" ? r.view : ms[0];
          if (v === "cur") UI.print(UI.printPage(`${c.name} ${cm}월 역할`, "", board(r.plan[cm] || {})), U.fname(c.name, "역할표", `${cm}월`));
          if (v === "all") UI.print(ms.map((mm) => UI.printPage(`${c.name} ${mm}월 역할`, "", board(r.plan[mm] || {}))).join(""), U.fname(c.name, "역할표", U.monthSpan(ms)));
          if (v === "matrix") UI.print(UI.printPage(`${c.name} 학생별 역할표`, "", matrix(c, ms, bmap)), U.fname(c.name, "학생별역할", U.monthSpan(ms)));
        }));
      },
      csv() {
        const c = Store.cls, r = R(); const rmap = new Map(r.items.map((x) => [x.id, x]));
        const keys = r.mode === "once" ? ["once"] : order(Object.keys(r.plan).map(Number));
        const rows = [["번호", "이름"].concat(keys.map((k) => (k === "once" ? "역할" : k + "월")))];
        Store.sortedStudents().forEach((s) => {
          rows.push([s.no, s.name].concat(keys.map((k) => {
            const as = k === "once" ? r.once : r.plan[k];
            const rid = Object.keys(as || {}).find((id) => as[id].includes(s.id));
            return rid ? rmap.get(rid)?.name || "" : "";
          })));
        });
        U.download(U.fname(c.name, "역할", r.mode === "once" ? "" : U.monthSpan(keys)) + ".csv", U.csv(rows), "text/csv;charset=utf-8");
      },
    },
  };
  UI.register("roles", P);
})();
