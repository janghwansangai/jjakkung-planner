/* 연간(다개월) 공평 자리 계획 */
(function () {
  const { esc, icon } = U;
  let months = null, running = false, progress = 0, view = "months", showHow = false, ptab = "month";
  const tabsHTML = () => `<div class="tabs"><button class="${ptab === "month" ? "on" : ""}" data-act="ptab" data-t="month">${icon("calendar")}월별 계획</button><button class="${ptab === "rotation" ? "on" : ""}" data-act="ptab" data-t="rotation">${icon("users")}짝 순환 (모든 친구와 한 번씩)</button></div>`;

  function bandsHTML(b) {
    const cols = ["#5b5bf0", "#8a8fb0", "#c3c7da"];
    return `<span class="bands">${b.map((v, i) => `<i title="${SM.BANDS[i]} ${v}회" style="background:${v ? cols[i] : "var(--surface-3)"};color:${v ? (i === 2 ? "#333" : "#fff") : "var(--muted)"}">${v}</i>`).join("")}</span>`;
  }

  function report(c) {
    if (!c.plan) return null;
    return Engine.planReport(SM.roomMap(c.plan.layout), Room.stuList(c), c.plan.months, c.plan.items, Room.records(c, c.room.opts.historyDepth), c.rules);
  }

  function howCard() {
    return `<div class="card"><div class="card-head"><h3>${icon("info")}공평 배치는 이렇게 만들어져요</h3><button class="btn btn-xs btn-ghost" data-act="how">${showHow ? "접기" : "펼치기"}</button></div>
    ${showHow ? `<div class="card-body small stack" style="gap:10px;color:var(--text-2)">
      <div><b>① 목표를 점수로 바꿉니다.</b> 꼭 지켜야 할 조건은 어기면 아주 큰 벌점, 바람직한 조건은 작은 벌점을 줍니다.
      벌점 크기: 짝 중복 ≫ 같은 자리 반복 > 모둠 중복 > 앞·뒤 구역 반복 > 좌·우 구역 반복 > 앞뒤 이웃 중복.</div>
      <div><b>② 1단계 — 달마다 차례로.</b> 3월부터 순서대로, 앞선 달의 짝·자리·구역을 모두 ‘이력’으로 넣고 벌점이 가장 낮은 배치를 찾습니다(담금질 최적화, 달마다 3번 재시작).</div>
      <div><b>③ 2단계 — 양방향 정제.</b> 각 달을 ‘나머지 모든 달’과 비교해 다시 다듬습니다. 앞쪽 달만 유리하거나 뒤쪽 달에 무리가 몰리는 현상을 줄여 9개월 전체의 균형을 맞춥니다.</div>
      <div><b>④ 수학적 근거.</b> 학생이 10명 이상이면 9개월 동안 짝이 한 번도 겹치지 않는 배치가 반드시 존재합니다(완전그래프의 1-인수분해 · 라틴 방진). 남녀 짝이면 남녀 각 9명 이상일 때 가능합니다. 최적화는 이 해를 찾아가며, 결과를 아래 지표로 검증합니다.</div>
      <div><b>⑤ 구역 순환.</b> 교실을 앞·중간·뒤, 왼쪽·가운데·오른쪽으로 나눠 9개월 동안 각 구역을 약 3번씩 경험하도록 맞춥니다.</div>
      <div><b>⑥ 교사 조정.</b> 마음에 드는 달은 <b>잠금</b>하고 나머지만 다시 만들 수 있어요. 잠긴 달도 이력으로 반영됩니다.</div>
    </div>` : ""}</div>`;
  }

  const P = {
    render() {
      const c = Store.cls; const st = Room.stuList(c);
      if (ptab === "rotation") return `<div class="page-head"><div><h1>연간 계획</h1><p>모든 학생이 한 번씩 서로 짝이 되도록 순서를 만들고, 자리 바꾸는 날을 등교일에 맞춰 계산합니다.</p></div>${Rotation.headActions(c)}</div>${tabsHTML()}${Rotation.render(c)}`;
      if (!months) months = c.plan ? c.plan.months.slice() : Store.DEFAULT_MONTHS.slice();
      const plan = c.plan; const rep = plan ? report(c) : null;
      const byId = Room.byId(c);
      const changed = plan && SM.sig(plan.layout) !== SM.sig(c.layout);
      const lockedN = plan ? plan.months.filter((m) => plan.items[m] && plan.items[m].locked).length : 0;
      return `
      <div class="page-head">
        <div><h1>연간 계획</h1><p>여러 달의 자리를 한 번에 — 매달 다른 짝, 앞·뒤·좌·우를 골고루 경험하도록 설계합니다.</p></div>
        ${plan ? `<div class="actions">
          <button class="btn btn-soft" data-act="kids-print">${icon("users")}학생용 출력물</button>
          <button class="btn" data-act="print">${icon("printer")}인쇄</button>
          <button class="btn" data-act="csv">${icon("download")}CSV</button>
          <button class="btn" data-act="to-history">${icon("save")}모두 기록에 저장</button>
        </div>` : ""}
      </div>
      ${tabsHTML()}
      <div class="split left">
        <div class="stack sticky">
          <div class="card"><div class="card-head"><h3>${icon("calendar")}배치할 달</h3><span class="sub">${months.length}개월</span></div>
            <div class="card-body stack">
              <div class="month-picker">${U.range(12, 1).map((m) => `<button class="${months.includes(m) ? "on" : ""}" data-act="month" data-m="${m}">${m}월</button>`).join("")}</div>
              <div class="row"><button class="btn btn-xs btn-ghost" data-act="months-preset" data-p="year">3~12월(8월 제외)</button><button class="btn btn-xs btn-ghost" data-act="months-preset" data-p="s1">1학기</button><button class="btn btn-xs btn-ghost" data-act="months-preset" data-p="s2">2학기</button></div>
              <div class="small muted">${UI.teacherView ? `교실 배치 조건(남녀 자리·짝 성별·리더·이전 짝 피하기)과 교사 설정 규칙 <b>${Room.rulesCount(c)}개</b>가 그대로 적용됩니다.` : "교실 자리의 배치 조건이 그대로 적용됩니다."}
                <button class="btn btn-xs btn-ghost" data-act="go" data-id="room">조건 보기</button></div>
              ${running ? `<div class="stack" style="gap:6px"><div class="progress"><i style="width:${Math.round(progress * 100)}%"></i></div><div class="small muted">공평한 배치를 계산하는 중… ${Math.round(progress * 100)}%</div></div>`
                : `<button class="btn btn-primary btn-lg btn-block" data-act="generate" ${st.length && months.length ? "" : "disabled"}>${icon("sparkles")}${plan ? (lockedN ? `잠금 제외 ${months.length - lockedN}개월 다시 만들기` : "계획 다시 만들기") : "공평 계획 만들기"}</button>`}
              ${!st.length ? `<div class="callout warn">${icon("alert")}<div>학생 명단을 먼저 입력해 주세요.</div></div>` : ""}
            </div></div>
          ${howCard()}
        </div>
        <div class="stack">
          ${changed ? `<div class="callout warn">${icon("alert")}<div>계획을 만든 뒤 교실 설계가 바뀌었어요. 새 설계로 적용하려면 계획을 다시 만들어 주세요.</div></div>` : ""}
          ${!plan ? `<div class="card">${UI.empty("calendar", "아직 연간 계획이 없어요", "왼쪽에서 달을 고르고 ‘공평 계획 만들기’를 누르면, 몇 초 안에 모든 달의 자리를 만들어 드려요.")}</div>` : `
          <div class="card"><div class="card-head"><h3>${icon("chart")}공평성 점검</h3><span class="sub">${U.fmtDate(plan.at)} 생성</span></div>
            <div class="card-body"><div class="kpis">
              <div class="kpi"><div class="k">공평성 점수</div><div class="v ${rep.score >= 90 ? "good" : rep.score < 70 ? "bad" : ""}">${rep.score}<small class="muted" style="font-size:12px">/100</small></div><div class="d">높을수록 공평</div></div>
              <div class="kpi"><div class="k">계획 내 짝 중복</div><div class="v ${rep.repeatPairs ? "bad" : "good"}">${rep.repeatPairs}회</div><div class="d">같은 짝을 두 번 이상</div></div>
              <div class="kpi"><div class="k">서로 다른 짝 (최소/평균)</div><div class="v">${rep.minUnique} / ${rep.avgUnique.toFixed(1)}</div><div class="d">${plan.months.length}개월 기준</div></div>
              <div class="kpi"><div class="k">같은 자리 반복</div><div class="v ${rep.sameSeat ? "" : "good"}">${rep.sameSeat}회</div><div class="d">한 학생이 같은 자리 재착석</div></div>
              <div class="kpi"><div class="k">앞·중간·뒤 치우침</div><div class="v ${rep.avgSpread <= 1 ? "good" : ""}">${rep.avgSpread.toFixed(1)}</div><div class="d">기대 횟수 ${rep.expect.map((v) => v.toFixed(1)).join("/")}와의 차이</div></div>
              ${SM.roomMap(plan.layout).groups.length ? `<div class="kpi"><div class="k">같은 모둠 최다</div><div class="v">${rep.maxGroup}회</div><div class="d">두 학생이 같은 모둠</div></div>` : ""}
              ${rep.prevRepeat ? `<div class="kpi"><div class="k">기존 기록과 짝 중복</div><div class="v bad">${rep.prevRepeat}회</div><div class="d">저장된 이전 기록 대비</div></div>` : ""}
            </div></div></div>
          <div class="tabs" style="margin-bottom:0">
            <button class="${view === "months" ? "on" : ""}" data-act="view" data-v="months">${icon("grid")}월별 자리</button>
            <button class="${view === "students" ? "on" : ""}" data-act="view" data-v="students">${icon("users")}학생별 표</button>
            <button class="${view === "matrix" ? "on" : ""}" data-act="view" data-v="matrix">${icon("chart")}짝 매트릭스</button>
          </div>
          ${view === "months" ? `<div class="plan-grid">${plan.months.map((m) => {
            const it = plan.items[m]; if (!it) return "";
            return `<div class="card month-card ${it.locked ? "locked" : ""}">
              <div class="card-head"><div class="mh"><div class="mn">${m}</div><div><b>${m}월</b><div class="tiny muted">${it.locked ? "잠김 · 다시 만들기에서 제외" : "자동 배치"}</div></div></div>
                <div class="row" style="gap:2px">
                  <button class="btn btn-xs btn-icon btn-ghost" data-act="lock" data-m="${m}" title="${it.locked ? "잠금 해제" : "이 달 잠그기"}">${icon(it.locked ? "lock" : "unlock")}</button>
                  <button class="btn btn-xs btn-icon btn-ghost" data-act="regen" data-m="${m}" title="이 달만 다시" ${it.locked ? "disabled" : ""}>${icon("refresh")}</button>
                  <button class="btn btn-xs btn-icon btn-ghost" data-act="edit-month" data-m="${m}" title="편집 · 1:1 자리 교체">${icon("edit")}</button>
                  <button class="btn btn-xs btn-icon btn-ghost" data-act="apply" data-m="${m}" title="교실 자리로 불러오기">${icon("seat")}</button>
                </div></div>
              <div data-act="zoom" data-m="${m}">${SM.renderRoom(plan.layout, { assign: it.assign, byId, size: "mini", flip: c.layout.view === "teacher" })}</div>
            </div>`;
          }).join("")}</div>` : ""}
          ${view === "students" ? studentTable(c, plan, rep, byId) : ""}
          ${view === "matrix" ? matrix(c, rep, byId) : ""}
          `}
        </div>
      </div>`;
    },
    actions: {
      how() { showHow = !showHow; UI.renderPage(); },
      month(el) { const m = Number(el.dataset.m); months = months.includes(m) ? months.filter((x) => x !== m) : months.concat(m).sort((a, b) => ((a + 9) % 12) - ((b + 9) % 12)); UI.renderPage(); },
      "months-preset"(el) { const p = el.dataset.p; months = p === "year" ? Store.DEFAULT_MONTHS.slice() : p === "s1" ? [3, 4, 5, 6, 7] : [9, 10, 11, 12]; UI.renderPage(); },
      view(el) { view = el.dataset.v; UI.renderPage(); },
      async generate() {
        const c = Store.cls; const st = Room.stuList(c);
        const order = months.slice().sort((a, b) => ((a + 9) % 12) - ((b + 9) % 12)); // 3월 시작 학년도 순서
        const keep = c.plan && SM.sig(c.plan.layout) === SM.sig(c.layout);
        const locked = {};
        if (keep) order.forEach((m) => { const it = c.plan.items[m]; if (it && it.locked) locked[m] = it.assign; });
        running = true; progress = 0; UI.renderPage();
        try {
          const res = await Engine.plan(SM.roomMap(c.layout), st, Room.opts(c), order, locked, (p) => {
            progress = p; const bar = document.querySelector(".progress i"); if (bar) bar.style.width = Math.round(p * 100) + "%";
            const t = document.querySelector(".progress + .small"); if (t) t.textContent = `공평한 배치를 계산하는 중… ${Math.round(p * 100)}%`;
          });
          c.plan = { months: order, layout: SM.snapshot(c.layout), at: Date.now(), items: {} };
          order.forEach((m) => (c.plan.items[m] = { assign: res[m], locked: !!locked[m] }));
          months = order.slice();
          running = false; Store.commit(); Store.snapshot("연간 계획 생성");
          UI.toast(`${order.length}개월 계획을 만들었어요`);
        } catch (e) { running = false; UI.renderPage(); UI.toast(e.message, "err"); }
      },
      lock(el) { const it = Store.cls.plan.items[el.dataset.m]; it.locked = !it.locked; Store.commit(); },
      regen(el) {
        const c = Store.cls, m = Number(el.dataset.m), plan = c.plan;
        const base = Room.opts(c);
        const map = SM.roomMap(plan.layout);
        base.records = base.records.concat(plan.months.filter((k) => k !== m && plan.items[k]).map((k) => ({ map, assign: plan.items[k].assign, w: 1 })));
        try { plan.items[m].assign = Engine.solve(map, Room.stuList(c), base).assign; Store.commit(); UI.toast(`${m}월을 다시 만들었어요`); }
        catch (e) { UI.toast(e.message, "err"); }
      },
      apply(el) {
        const c = Store.cls, m = Number(el.dataset.m);
        c.room.cur = { assign: U.clone(c.plan.items[m].assign), layout: U.clone(c.plan.layout), at: Date.now(), label: `${m}월 자리 (연간 계획)`, src: "plan-" + m };
        Store.commit(); UI.go("room"); UI.toast(`${m}월 자리를 교실 자리로 불러왔어요`);
      },
      zoom(el) {
        const c = Store.cls, m = Number(el.dataset.m);
        UI.modal({ title: `${m}월 자리`, size: "wide", body: SM.renderRoom(c.plan.layout, { assign: c.plan.items[m].assign, byId: Room.byId(c), size: "compact", flip: c.layout.view === "teacher", marks: UI.seatMarks(c.rules) }) });
      },
      async "to-history"() {
        const c = Store.cls, plan = c.plan;
        if (!(await UI.confirm(`${plan.months.length}개월 계획을 모두 배치 기록에 저장할까요?\n이후 새 배치·새 계획에서 이 짝들을 피하게 됩니다.`, { ok: "저장" }))) return;
        const y = new Date().getFullYear();
        plan.months.slice().reverse().forEach((m) => c.room.history.unshift({ id: U.uid("h"), kind: "room", label: `${y}년 ${m}월 (연간 계획)`, at: Date.now(), layout: U.clone(plan.layout), assign: U.clone(plan.items[m].assign) }));
        Store.commit(); UI.toast("배치 기록에 저장했어요");
      },
      "kids-print"() { kidsPrintDialog(Store.cls, monthSrc(Store.cls)); },
      ptab(el) { ptab = el.dataset.t; UI.renderPage(); },
      "edit-month"(el) {
        const c = Store.cls, m = Number(el.dataset.m), it = c.plan.items[m];
        Room.openEditor({ title: `${m}월 자리 편집 · 1:1 교체`, layout: c.plan.layout, assign: it.assign, onSave: (as) => { it.assign = as; it.locked = true; Store.commit(); UI.toast(`${m}월을 저장하고 잠갔어요 (다시 만들기에서 제외)`); } });
      },
      print() {
        if (ptab === "rotation") return P.actions["rot-print"]();
        if (!Store.cls.plan) return UI.toast("먼저 연간 계획을 만들어 주세요", "info");
        const c = Store.cls, plan = c.plan, byId = Room.byId(c);
        const m = UI.modal({
          title: "연간 계획 인쇄", body: `<div class="stack">
            <button class="btn btn-lg" data-v="all">${icon("calendar")}한 장에 모아 보기 (모든 달)</button>
            <button class="btn btn-lg" data-v="each">${icon("grid")}월별로 한 장씩 (게시용)</button>
            <button class="btn btn-lg" data-v="students">${icon("users")}학생별 자리·짝 표</button></div>`,
        });
        m.el.querySelectorAll("[data-v]").forEach((b) => (b.onclick = () => {
          const v = b.dataset.v; m.close();
          const flip = c.layout.view === "teacher";
          let html = "";
          if (v === "all") html = UI.printPage(`${c.name} 연간 자리 계획`, `${plan.months.map((x) => x + "월").join(" · ")}`, `<div class="print-months">${plan.months.map((mm) => `<div class="pm"><h4>${mm}월</h4>${SM.renderRoom(plan.layout, { assign: plan.items[mm].assign, byId, size: "mini", flip })}</div>`).join("")}</div>`);
          if (v === "each") html = plan.months.map((mm) => UI.printPage(`${c.name} ${mm}월 자리 배치표`, U.fmtDate(Date.now(), false), SM.renderRoom(plan.layout, { assign: plan.items[mm].assign, byId, flip }), "print-fit")).join("");
          if (v === "students") html = UI.printPage(`${c.name} 학생별 월별 자리표`, "", studentTable(c, plan, report(c), byId, true));
          UI.print(html, U.fname(c.name, { all: "연간계획", each: "월별자리표", students: "학생별자리" }[v], U.monthSpan(plan.months)));
        }));
      },
      csv() {
        const c = Store.cls, plan = c.plan, byId = Room.byId(c);
        const head = ["번호", "이름"]; plan.months.forEach((m) => head.push(`${m}월 자리`, `${m}월 짝`));
        const rows = [head];
        const per = plan.months.map((m) => {
          const as = plan.items[m].assign; const pos = {};
          Object.entries(as).forEach(([k, sid]) => (pos[sid] = k));
          return { pos, partners: Room.partnersOf(plan.layout, as) };
        });
        Store.sortedStudents(Room.stuList(c)).forEach((s) => {
          const r = [s.no, s.name];
          per.forEach((p) => { r.push(p.pos[s.id] ? Room.seatLabel(plan.layout, p.pos[s.id]) : "", (p.partners[s.id] || []).map((id) => byId.get(id)?.name).join(" ")); });
          rows.push(r);
        });
        U.download(U.fname(c.name, "연간계획", U.monthSpan(plan.months)) + ".csv", U.csv(rows), "text/csv;charset=utf-8");
      },
    },
  };

  function studentTable(c, plan, rep, byId, forPrint = false) {
    const rows = new Map(rep.rows.map((r) => [r.id, r]));
    const per = plan.months.map((m) => Room.partnersOf(plan.layout, plan.items[m].assign));
    return `<div class="${forPrint ? "" : "card"}"><div class="${forPrint ? "" : "card-body"}"><div class="table-wrap"><table class="table small">
      <thead><tr><th>번호</th><th>이름</th>${plan.months.map((m) => `<th class="c">${m}월 짝</th>`).join("")}<th class="c">다른 짝</th><th class="c">앞·중·뒤</th></tr></thead>
      <tbody>${Store.sortedStudents(Room.stuList(c)).map((s) => {
        const r = rows.get(s.id) || { unique: 0, bands: [0, 0, 0], partners: new Map() };
        return `<tr><td>${esc(s.no)}</td><td class="bold"><span class="gender-dot ${s.gender}"></span> ${esc(s.name)}</td>
          ${per.map((p) => { const ps = p[s.id] || []; return `<td class="c">${ps.map((id) => { const o = byId.get(id); const rep2 = (r.partners.get(id) || 0) > 1; return `<span style="${rep2 ? "color:var(--danger);font-weight:800" : ""}">${esc(o ? o.name : "")}</span>`; }).join(", ") || '<span class="muted">—</span>'}</td>`; }).join("")}
          <td class="c bold">${r.unique}</td><td class="c">${bandsHTML(r.bands)}</td></tr>`;
      }).join("")}</tbody></table></div></div></div>`;
  }

  function matrix(c, rep, byId) {
    const list = Store.sortedStudents(Room.stuList(c));
    const n = list.length;
    const cell = (a, b) => {
      if (a.id === b.id) return `<div class="hc" style="background:var(--line)"></div>`;
      const v = rep.pairCount.get(U.pairKey(a.id, b.id)) || 0;
      const bg = v === 0 ? "var(--surface-3)" : v === 1 ? "#7b7bff" : "#e5484d";
      return `<div class="hc" title="${esc(a.name)} · ${esc(b.name)}: ${v}회" style="background:${bg}"></div>`;
    };
    return `<div class="card"><div class="card-head"><h3>${icon("chart")}짝 매트릭스</h3><span class="sub"><span class="legend-sw" style="background:#7b7bff;border-color:#7b7bff"></span> 1회 &nbsp; <span class="legend-sw" style="background:#e5484d;border-color:#e5484d"></span> 2회 이상</span></div>
      <div class="card-body" style="overflow:auto"><div class="heat" style="grid-template-columns:70px repeat(${n}, 15px)">
        <div></div>${list.map((s) => `<div class="hl top">${esc(s.name)}</div>`).join("")}
        ${list.map((a) => `<div class="hl">${esc(a.name)}</div>${list.map((b) => cell(a, b)).join("")}`).join("")}
      </div><p class="help">각 칸은 두 학생이 계획 기간 동안 짝이 된 횟수입니다. 빨간 칸이 없으면 모든 짝이 서로 다릅니다.</p></div></div>`;
  }

  /* ===================== 학생용 출력물 (월별 계획 · 짝 순환 공용) ===================== */
  const KID_MSG = "새로운 짝과 서로 도우며 즐겁게 지내요!\n짝이 바뀌어도 우리는 모두 한 반 친구예요. 😊";
  const KBAND = ["앞쪽", "가운데", "뒤쪽"];
  function kidSeat(layout, key) {
    const [r, col] = key.split("-").map(Number);
    const seg = Math.floor(col / layout.per), p = col % layout.per;
    const side = layout.per === 2 ? (p === 0 ? " 왼쪽" : " 오른쪽") : layout.per > 2 ? ` ${p + 1}번째` : "";
    return `${seg + 1}분단 ${r + 1}째 줄${side}`;
  }
  const shortSeat = (layout, key) => kidSeat(layout, key).replace(/ (왼쪽|오른쪽|\d번째)$/, "");
  function infoFrom(layout, items) {
    return items.map((it) => {
      const pos = {}; Object.entries(it.assign).forEach(([k, sid]) => (pos[sid] = k));
      return { label: it.label, sub: it.sub || "", as: it.assign, pos, partners: Room.partnersOf(layout, it.assign) };
    });
  }
  function micro(layout, assign, me, mates) {
    const { rows, segs, per } = layout; const cells = layout.cells || {};
    const cols = []; for (let g = 0; g < segs; g++) { cols.push(`repeat(${per}, 1fr)`); if (g < segs - 1) cols.push("0.55fr"); }
    let h = "";
    for (let r = 0; r < rows; r++) for (let g = 0; g < segs; g++) {
      for (let q = 0; q < per; q++) {
        const k = r + "-" + (g * per + q);
        const cls = cells[k] && cells[k].off ? "x" : k === me ? "me" : mates.includes(k) ? "mate" : assign[k] ? "o" : "v";
        h += `<i class="${cls}">${cls === "me" ? "나" : ""}</i>`;
      }
      if (g < segs - 1) h += "<b></b>";
    }
    return `<div class="micro" style="--mh:${Math.min(5.2, 30 / rows).toFixed(2)}mm"><div class="mboard"></div><div class="mgrid" style="grid-template-columns:${cols.join(" ")}">${h}</div></div>`;
  }

  /* 월별 계획 → 출력 자료 */
  function monthSrc(c) {
    const plan = c.plan, rep = report(c), n = plan.months.length;
    const map = SM.roomMap(plan.layout), cap = SM.capacity(plan.layout), ro = c.room.opts;
    const rules = [
      ["🔄", "매달 새로운 짝", rep.repeatPairs === 0 ? `${n}개월 동안 같은 친구와 두 번 짝이 되지 않아요.` : "같은 친구와 다시 짝이 되는 일을 최대한 줄였어요."],
      ["🪑", "같은 자리는 한 번만", rep.sameSeat === 0 && !c.rules.fixed.length && !c.rules.zones.length ? "한 번 앉았던 자리에는 다시 앉지 않아요." : "같은 자리에 다시 앉는 일을 최대한 줄였어요."],
      ["↕️", "앞자리·뒷자리 골고루", "앞쪽, 가운데, 뒤쪽을 친구들 모두 비슷한 횟수만큼 앉아요."],
      ["↔️", "창가·복도 쪽도 골고루", "왼쪽, 가운데, 오른쪽 분단을 돌아가며 앉아요."],
    ];
    if (map.groups.length) rules.push(["👥", "모둠 친구도 골고루", "같은 친구와 계속 같은 모둠이 되지 않도록 섞었어요."]);
    if (ro.pairRule === "mixed") rules.push(["🧑‍🤝‍🧑", "남녀 짝", "짝은 남학생 한 명, 여학생 한 명으로 정했어요."]);
    else if (ro.pairRule === "same") rules.push(["🧑‍🤝‍🧑", "같은 성별 짝", "짝은 같은 성별 친구끼리 정했어요."]);
    else if (ro.followSeatGender && (cap.M || cap.F)) rules.push(["🧑‍🤝‍🧑", "남녀 자리", "교실 설계에 따라 남학생 자리와 여학생 자리를 나눠 앉아요."]);
    const ex = rep.expect.map((v) => Math.round(v));
    const bandTxt = ex.map((v, i) => (v > 0 ? `${KBAND[i]} 약 ${v}번` : "")).filter(Boolean).join(" · ");
    return {
      kind: "month", layout: plan.layout, fname: U.monthSpan(plan.months),
      period: `${plan.months.map((m) => m + "월").join(" · ")} 자리 배치 안내`,
      info: infoFrom(plan.layout, plan.months.filter((m) => plan.items[m]).map((m) => ({ label: m + "월", assign: plan.items[m].assign }))),
      facts: {
        title: "우리 반 자리는 이렇게 정해졌어요", changeDay: "매달 첫 등교일",
        who: "선생님이 한 명씩 정하지 않았어요. ‘짝꿍 플래너’라는 컴퓨터 프로그램이 아래 약속을 <b>모든 친구에게 똑같이</b> 적용하고, 수만 번 비교해서 약속을 가장 잘 지키는 자리를 골랐어요.",
        rules,
        stats: [[`${rep.repeatPairs}번`, "같은 친구와<br>또 짝이 된 횟수"], [`${rep.avgUnique.toFixed(1)}명`, "한 사람이 만나는<br>서로 다른 짝"], [`${rep.sameSeat}번`, "같은 자리에<br>다시 앉은 횟수"], [`${rep.score}점`, "공평성 점수<br>(100점 만점)"]],
        note: bandTxt ? `${n}개월 동안 한 사람이 앉는 횟수: ${bandTxt}` : "",
        why: `${c.rules.together.length ? "" : "누구와 짝이 될지는 미리 정해 두지 않았어요. "}프로그램이 위의 약속을 가장 잘 지키도록 계산한 결과예요. 마음에 드는 짝이든 아니든, 한 달 뒤에는 새로운 친구를 만나요. 올해 우리는 평균 ${rep.avgUnique.toFixed(0)}명의 서로 다른 친구와 짝이 돼요.`,
      },
    };
  }

  function handoutHTML(c, o, src) {
    const f = src.facts;
    return `<section class="print-page kid ho">
      <div class="ho-head"><span class="ho-badge">${esc(c.name)}</span><h1>${f.title}</h1><p>${esc(src.period)}</p></div>
      <div class="ho-body">
        <div class="ho-col">
          <div class="ho-box"><h2>🎲 누가 자리를 정했나요?</h2><p>${f.who}</p></div>
          <div class="ho-box"><h2>✅ 모두에게 똑같이 적용한 약속</h2><ol class="ho-rules">${f.rules.map(([e, t, d]) => `<li><i>${e}</i><div><b>${t}</b><span>${d}</span></div></li>`).join("")}</ol></div>
          ${o.msg ? `<div class="ho-msg"><b>💌 선생님 한마디</b><p>${esc(o.msg)}</p></div>` : ""}
        </div>
        <div class="ho-col">
          <div class="ho-box"><h2>📊 숫자로 확인해요</h2>
            <div class="ho-stats">${f.stats.map(([v, l]) => `<div class="ho-stat"><b>${v}</b><span>${l}</span></div>`).join("")}</div>
            ${f.note ? `<p class="ho-note">${f.note}</p>` : ""}</div>
          <div class="ho-box"><h2>🤔 왜 이 친구와 짝이 됐을까요?</h2><p>${f.why}</p></div>
          <div class="ho-box ho-promise"><h2>🤝 우리의 약속</h2><ul>
            <li>새 짝과 먼저 인사하고 이름을 불러 줘요.</li>
            <li>짝이 어려워하면 먼저 도와줘요.</li>
            <li>자리 때문에 친구를 놀리거나 서운하게 하지 않아요.</li>
            <li>자리를 바꿔 달라고 하기 전에 정해진 기간 동안 잘 지내 봐요.</li></ul></div>
        </div>
      </div>
      <div class="ho-foot">📅 자리 바꾸는 날: <b>${esc(o.changeDay || f.changeDay)}</b> · 내 자리는 ‘나의 자리 안내 카드’와 교실 게시판에서 확인해요.</div>
    </section>`;
  }

  function postingHTML(c, src, byId) {
    const list = Store.sortedStudents(Room.stuList(c)), two = list.length > 30;
    return src.info.map((mi) => `<section class="print-page kid post">
      <div class="post-head"><h1><em>${esc(mi.label)}</em> 우리 반 자리</h1><span>${mi.sub ? `<b>${esc(mi.sub)}</b> · ` : ""}${esc(c.name)} · 칠판이 앞쪽이에요 · 새 짝과 인사해요 👋</span></div>
      <div class="post-body">
        <div class="post-map">${SM.renderRoom(src.layout, { assign: mi.as, byId })}</div>
        <div class="find"><h3>🔎 내 자리 찾기</h3><div class="find-list ${two ? "two" : ""}">${list.map((s) => {
          const k = mi.pos[s.id]; const mates = (mi.partners[s.id] || []).map((id) => byId.get(id)?.name).filter(Boolean).join(", ");
          return `<div class="fr"><span class="n">${esc(s.no)}</span><span class="nm">${esc(s.name)}</span><span class="st">${k ? shortSeat(src.layout, k) : "—"}</span>${two ? "" : `<span class="mt">${mates ? "짝 " + esc(mates) : ""}</span>`}</div>`;
        }).join("")}</div></div>
      </div></section>`).join("");
  }

  function cardsHTML(c, src, byId, size) {
    const list = Store.sortedStudents(Room.stuList(c)), info = src.info;
    if (size === "big" && info.length > 12) size = "tall";
    const per = size === "small" ? 4 : 2, rows = Math.ceil(info.length / 3);
    const dense = size === "small" ? (info.length > 12 ? (info.length > 18 ? "dense2" : "dense") : "") : info.length > 30 ? "dense2" : info.length > 18 ? "dense" : "";
    const card = (s) => {
      const head = `<div class="sc-head"><div class="sc-no ${s.gender === "F" ? "F" : ""}">${esc(s.no || "·")}</div><div class="t"><b>${esc(s.name)}</b>의 ${src.kind === "rotation" ? "짝 순서" : "자리 안내"}</div><div class="cls">${esc(c.name)}${size === "big" ? "<br>칠판이 위쪽이에요" : ""}</div></div>`;
      if (size !== "big") {
        return `<div class="scard">${head}<table class="sc-table ${dense}"><thead><tr><th>${src.kind === "rotation" ? "회차" : "달"}</th>${src.kind === "rotation" ? "<th>기간</th>" : ""}<th>내 자리</th><th>짝</th></tr></thead><tbody>${info.map((mi) => {
          const k = mi.pos[s.id]; const mates = (mi.partners[s.id] || []).map((id) => byId.get(id)?.name).filter(Boolean);
          return `<tr><td>${esc(mi.label)}</td>${src.kind === "rotation" ? `<td class="dt">${esc(mi.sub)}</td>` : ""}<td>${k ? (src.kind === "rotation" ? shortSeat(src.layout, k) : kidSeat(src.layout, k)) : "—"}</td><td><b>${mates.length ? esc(mates.join(", ")) : "—"}</b></td></tr>`;
        }).join("")}</tbody></table></div>`;
      }
      return `<div class="scard">${head}<div class="sc-tiles" style="grid-template-rows:repeat(${rows}, minmax(0, 1fr))">${info.map((mi) => {
        const k = mi.pos[s.id]; const mateIds = mi.partners[s.id] || [];
        const mates = mateIds.map((id) => byId.get(id)?.name).filter(Boolean);
        return `<div class="mt-tile"><div class="mt-top"><b>${esc(mi.label)}</b><span>${k ? shortSeat(src.layout, k) : ""}</span></div>
          ${micro(src.layout, mi.as, k, mateIds.map((id) => mi.pos[id]))}
          <div class="mt-mate">짝 <b>${mates.length ? esc(mates.join(", ")) : "—"}</b></div></div>`;
      }).join("")}</div><div class="sc-legend"><span><i style="background:#5b5bf0"></i>내 자리</span><span><i style="background:#f59f0b"></i>짝 자리</span><span>짝이 바뀌어도 서로 도와요 🤝</span></div></div>`;
    };
    let out = "";
    for (let i = 0; i < list.length; i += per) out += `<section class="print-page kid cards cards-${per}">${list.slice(i, i + per).map(card).join("")}</section>`;
    return out;
  }

  function kidsBuild(c, o, src) {
    const byId = Room.byId(c);
    return (o.handout ? handoutHTML(c, o, src) : "") + (o.posting ? postingHTML(c, src, byId) : "") + (o.cards ? cardsHTML(c, src, byId, o.cardSize) : "");
  }
  const kidDefaults = (src) => ({ handout: true, posting: true, cards: true, cardSize: src && src.kind === "rotation" ? "tall" : "big", changeDay: src ? src.facts.changeDay : "매달 첫 등교일", msg: KID_MSG });
  window.PlanPrint = { build: (c, o, src) => kidsBuild(c, o, src || monthSrc(c)), defaults: (src) => kidDefaults(src), monthSrc, infoFrom, kidSeat, shortSeat, dialog: (c, src) => kidsPrintDialog(c, src) };

  function kidsPrintDialog(c, src) {
    const store = src.kind === "rotation" ? c.rotation : c.room;
    const o = Object.assign(kidDefaults(src), store.kidPrint || {});
    if (src.kind === "rotation" && o.cardSize === "big") o.cardSize = "tall";
    const n = Room.stuList(c).length, pages = src.info.length;
    const sizes = src.kind === "rotation" ? [["tall", "크게 · 표 (2명/쪽)"], ["small", "작게 · 표 (4명/쪽)"]] : [["big", "크게 · 자리 지도 (2명/쪽)"], ["small", "작게 · 표 (4명/쪽)"]];
    const m = UI.modal({
      title: "학생용 출력물", size: "mid",
      body: `<p class="muted small" style="margin-top:0">학생이 이해하기 쉬운 말로 자리 배정 원리를 설명하고, 자기 자리와 짝을 확인할 수 있는 안내물을 만듭니다.${UI.teacherView ? " 교사 설정의 내용과 그런 설정이 있다는 사실은 출력되지 않아요." : ""}</p>
        ${UI.switchRow("handout", o.handout, "학생용 안내문 (1쪽)", src.kind === "rotation" ? "짝 순서를 정한 방법 · 자리 바꾸는 날 · 숫자로 확인" : "자리를 정한 방법 · 공평한 약속 · 숫자로 확인", "data-k")}
        ${UI.switchRow("posting", o.posting, `${src.kind === "rotation" ? "회차별" : "월별"} 게시용 자리표 (${pages}쪽)`, "교실 자리 + ‘내 자리 찾기’ 번호순 목록", "data-k")}
        ${UI.switchRow("cards", o.cards, src.kind === "rotation" ? "나의 짝 순서 카드 (학생별)" : "나의 자리 안내 카드 (학생별)", "잘라서 나눠 주세요", "data-k")}
        <div class="seg block" id="kp-size" style="margin:4px 0 12px">${sizes.map(([v, t]) => `<button class="${o.cardSize === v ? "on" : ""}" data-s="${v}">${t}</button>`).join("")}</div>
        <div class="field"><label>자리 바꾸는 날</label><input class="input" id="kp-day" value="${esc(o.changeDay)}"></div>
        <div class="field" style="margin-top:10px"><label>선생님 한마디 (안내문에 들어가요)</label><textarea class="input" id="kp-msg" rows="3">${esc(o.msg)}</textarea></div>`,
      foot: `<span class="grow small muted" id="kp-pages"></span><button class="btn" data-close>취소</button><button class="btn btn-primary" data-ok>${icon("printer")}인쇄</button>`,
    });
    const read = () => {
      m.el.querySelectorAll("[data-k]").forEach((x) => (o[x.dataset.k] = x.checked));
      o.cardSize = m.el.querySelector("#kp-size .on").dataset.s;
      o.changeDay = m.el.querySelector("#kp-day").value.trim();
      o.msg = m.el.querySelector("#kp-msg").value.trim();
      const cnt = (o.handout ? 1 : 0) + (o.posting ? pages : 0) + (o.cards ? Math.ceil(n / (o.cardSize === "small" ? 4 : 2)) : 0);
      m.el.querySelector("#kp-pages").textContent = `A4 가로 ${cnt}쪽`;
      return cnt;
    };
    m.el.addEventListener("change", read);
    m.el.querySelectorAll("#kp-size button").forEach((b) => (b.onclick = () => { m.el.querySelectorAll("#kp-size button").forEach((x) => x.classList.toggle("on", x === b)); read(); }));
    read();
    m.el.querySelector("[data-ok]").onclick = () => {
      if (!read()) return UI.toast("출력할 항목을 하나 이상 골라 주세요", "err");
      store.kidPrint = Object.assign({}, o); Store.commit({ render: false });
      m.close(); UI.print(kidsBuild(c, o, src), U.fname(c.name, src.kind === "rotation" ? "짝순환_학생용" : "학생용", src.fname));
    };
  }

  Object.assign(P.actions, Rotation.actions);
  P.change = (el, e) => Rotation.change(el, e);
  P.live = (el, e) => Rotation.live && Rotation.live(el, e);
  UI.register("plan", P);
})();
