/* 짝 순환 계획 — 모든 학생이 한 번씩 짝이 되도록 순서를 만들고, 등교일을 나눠 자리 바꾸는 날을 계산 */
(function () {
  const { esc, icon } = U;
  const FIXED_HOLIDAYS = ["01-01", "03-01", "05-05", "06-06", "08-15", "10-03", "10-09", "12-25"];
  const WD = ["일", "월", "화", "수", "목", "금", "토"];
  const MODES = [["all", "모든 친구", "남녀 구분 없이"], ["mixed", "남녀 짝", "이성 친구 모두"], ["same", "같은 성별끼리", "동성 친구 모두"]];
  const MODE_DESC = {
    all: "남녀 구분 없이 반 친구 모두와 한 번씩 짝이 돼요. N명이면 N−1번(홀수면 N번, 매번 1명은 혼자 앉음) 바뀌어요.",
    mixed: "남학생은 모든 여학생과, 여학생은 모든 남학생과 한 번씩 짝이 돼요. 인원이 많은 성별의 수만큼 바뀌고, 남는 학생은 같은 성별끼리 앉아요.",
    same: "남학생은 남학생끼리, 여학생은 여학생끼리 모두 한 번씩 짝이 돼요.",
  };
  let running = false, progress = 0, view = "schedule", showHow = false;

  const pad = U.pad;
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const short = (s) => { const d = parse(s); return d ? `${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]})` : ""; };
  const longK = (s) => { const d = parse(s); return d ? `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일` : ""; };

  function defaults() {
    const now = new Date(), y = now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear();
    return { mode: "all", start: `${y}-03-02`, end: `${y}-12-31`, vacations: [{ label: "여름방학", from: `${y}-07-22`, to: `${y}-08-16` }], holidays: "", autoHoliday: true, snapMonday: true, plan: null, kidPrint: null };
  }
  const cfg = (c) => c.rotation || (c.rotation = defaults());

  /* 등교일 목록: 주말·공휴일·방학·입력한 쉬는 날 제외 */
  function schoolDays(r) {
    const s = parse(r.start), e = parse(r.end); if (!s || !e || e < s) return [];
    const hol = new Set((r.holidays || "").split(/[\s,]+/).map((x) => x.trim()).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)));
    const vac = (r.vacations || []).map((v) => [parse(v.from), parse(v.to)]).filter(([a, b]) => a && b);
    const out = [];
    for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
      const wd = d.getDay(); if (wd === 0 || wd === 6) continue;
      const k = ymd(d); if (hol.has(k) || (r.autoHoliday && FIXED_HOLIDAYS.includes(k.slice(5)))) continue;
      if (vac.some(([a, b]) => d >= a && d <= b)) continue;
      out.push(new Date(d));
    }
    return out;
  }
  /* k번으로 등교일을 똑같이 나눔 (선택 시 그 주의 첫 등교일로 당김) */
  function schedule(days, k, snap) {
    const D = days.length; if (!D || !k) return [];
    const idx = [];
    for (let r = 0; r < k; r++) {
      let i = Math.floor((r * D) / k);
      if (snap && r > 0) {
        // 가장 가까운 '주의 첫 등교일'(보통 월요일)로 맞춤
        const wk = (d) => { const m = new Date(d); m.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return m.getTime(); };
        let j = i; while (j > 0 && wk(days[j - 1]) === wk(days[i])) j--;
        let j2 = i; while (j2 < D && wk(days[j2]) === wk(days[i])) j2++;
        const cand = [j, j2].filter((x) => x < D && x > idx[idx.length - 1]);
        if (cand.length) i = cand.reduce((a, b) => (Math.abs(b - (r * D) / k) < Math.abs(a - (r * D) / k) ? b : a));
      }
      if (idx.length && i <= idx[idx.length - 1]) i = idx[idx.length - 1] + 1;
      if (i >= D) break;
      idx.push(i);
    }
    return idx.map((i, r) => { const endI = (r + 1 < idx.length ? idx[r + 1] : D) - 1; return { start: ymd(days[i]), end: ymd(days[endI]), days: endI - i + 1 }; });
  }

  function rotOpts(c, mode) {
    const o = Room.opts(c);
    o.followSeatGender = mode === "mixed" ? c.room.opts.followSeatGender : false;
    o.pairRule = "any";
    return o;
  }
  const curRound = (p) => { const t = ymd(new Date()); return p.rounds.findIndex((rd) => rd.start <= t && t <= rd.end); };

  /* ---------- 화면 ---------- */
  function render(c) {
    const r = cfg(c), st = Room.stuList(c), plan = r.plan;
    const rr = st.length > 1 ? Engine.roundRobin(st, r.mode, { separate: c.rules.separate, together: c.rules.together }) : null;
    const days = schoolDays(r), k = rr ? rr.stats.rounds : 0, every = k ? days.length / k : 0;
    const pc = st.length && UI.teacherView ? Engine.precheck(SM.roomMap(c.layout), st, rotOpts(c, r.mode)) : [];
    if (UI.teacherView && c.rules.together.length) pc.push({ level: "info", msg: `‘함께 앉히기’ ${c.rules.together.length}쌍은 매번 함께 앉고 순환에서 빠져요.` });
    if (UI.teacherView && c.rules.separate.length) pc.push({ level: "info", msg: `‘떨어뜨리기’ ${c.rules.separate.length}쌍은 짝이 되지 않도록 순서를 바꿔요.` });
    const canRun = st.length > 1 && k && days.length >= k && st.length <= SM.capacity(c.layout).total;
    return `
    <div class="split left">
      <div class="stack sticky">
        <div class="card"><div class="card-head"><h3>${icon("users")}짝 방식</h3></div>
          <div class="card-body stack">
            <div class="seg block">${MODES.map(([v, t, d]) => `<button class="${r.mode === v ? "on" : ""}" data-act="rot-mode" data-v="${v}" title="${d}">${t}</button>`).join("")}</div>
            <p class="help" style="margin:0">${MODE_DESC[r.mode]}</p>
            ${rr ? `<div class="callout">${icon("info")}<div><b>${st.length}명 → ${k}번 바뀌어요</b>${days.length ? `<br>등교일 ${days.length}일 ÷ ${k}번 = <b>약 ${every.toFixed(1)}일마다</b> (약 ${(every / 5).toFixed(1)}주)` : "<br>기간을 정해 주세요"}${rr.notes.map((n) => `<br>· ${esc(n)}`).join("")}</div></div>` : ""}
          </div></div>
        <div class="card"><div class="card-head"><h3>${icon("calendar")}기간 · 쉬는 날</h3><span class="sub">등교일 ${days.length}일</span></div>
          <div class="card-body stack">
            <div class="grid-2" style="gap:8px"><div class="field"><label>시작일</label><input type="date" class="input" data-on="rot-start" value="${r.start}"></div><div class="field"><label>끝나는 날</label><input type="date" class="input" data-on="rot-end" value="${r.end}"></div></div>
            <div class="field"><label>방학 (등교하지 않는 기간)</label>
              ${r.vacations.map((v, i) => `<div class="row" data-i="${i}" style="gap:6px;flex-wrap:nowrap"><input class="input input-sm" style="width:80px" data-on="vac-label" value="${esc(v.label || "")}"><input type="date" class="input input-sm" style="min-width:0;flex:1" data-on="vac-from" value="${v.from}"><span>~</span><input type="date" class="input input-sm" style="min-width:0;flex:1" data-on="vac-to" value="${v.to}"><button class="btn btn-xs btn-icon btn-ghost" data-act="vac-del">${icon("x")}</button></div>`).join("")}
              <button class="btn btn-xs btn-ghost" data-act="vac-add" style="align-self:flex-start">${icon("plus")}방학 추가</button></div>
            <label class="row small" style="cursor:pointer;flex-wrap:nowrap;align-items:flex-start"><input type="checkbox" data-on="rot-auto" ${r.autoHoliday ? "checked" : ""} style="margin-top:3px"><span>양력 공휴일 자동 제외<br><span class="muted">1/1 · 3/1 · 5/5 · 6/6 · 8/15 · 10/3 · 10/9 · 12/25</span></span></label>
            <div class="field"><label>그 밖의 쉬는 날 <span class="muted">(설·추석 연휴, 대체공휴일, 재량휴업일 등)</span></label><textarea class="input" rows="3" data-on="rot-hol" placeholder="2027-09-14, 2027-09-15&#10;2027-05-13">${esc(r.holidays || "")}</textarea></div>
            <label class="row small" style="cursor:pointer;flex-wrap:nowrap;align-items:flex-start"><input type="checkbox" data-on="rot-snap" ${r.snapMonday ? "checked" : ""} style="margin-top:3px"><span>바꾸는 날을 가장 가까운 월요일(그 주 첫 등교일)로 맞추기<br><span class="muted">한 번의 기간이 주 단위로 맞춰져 조금씩 달라질 수 있어요</span></span></label>
            ${pc.length ? `<div><div class="label" style="margin-bottom:6px">조건 점검</div>${UI.precheckList(pc)}</div>` : ""}
            ${k && days.length && days.length < k ? `<div class="callout warn">${icon("alert")}<div>등교일(${days.length}일)이 바꿀 횟수(${k}번)보다 적어요. 기간을 늘려 주세요.</div></div>` : ""}
            ${running ? `<div class="stack" style="gap:6px"><div class="progress"><i style="width:${Math.round(progress * 100)}%"></i></div><div class="small muted">자리를 계산하는 중… ${Math.round(progress * 100)}%</div></div>`
              : `<button class="btn btn-primary btn-lg btn-block" data-act="rot-generate" ${canRun ? "" : "disabled"}>${icon("sparkles")}${plan ? "짝 순환 다시 만들기" : "짝 순환 계획 만들기"}</button>`}
          </div></div>
        ${howCard()}
      </div>
      <div class="stack">${plan && plan.rounds && plan.rounds.length ? result(c, r, plan, st) : `<div class="card">${UI.empty("users", "아직 짝 순환 계획이 없어요", "짝 방식과 기간을 정하고 ‘짝 순환 계획 만들기’를 누르면, 모든 학생이 한 번씩 짝이 되는 순서와 자리 바꾸는 날을 계산해 드려요.")}</div>`}</div>
    </div>`;
  }

  function howCard() {
    return `<div class="card"><div class="card-head"><h3>${icon("info")}이렇게 계산해요</h3><button class="btn btn-xs btn-ghost" data-act="rot-how">${showHow ? "접기" : "펼치기"}</button></div>
    ${showHow ? `<div class="card-body small stack" style="gap:8px;color:var(--text-2)">
      <div><b>① 짝 순서 — 원형 순서표.</b> 한 명을 고정하고 나머지가 한 칸씩 돌아가며 마주 보는 방식(운동 경기 리그 대진표)으로, 짝수 N명이면 N−1번 만에 모든 두 사람이 정확히 한 번씩 만나요.</div>
      <div><b>② 남녀 짝 — 순환 이동.</b> 남학생 줄을 고정하고 여학생 줄을 한 칸씩 밀면, 많은 쪽 인원수만큼 바꿀 때 모든 남녀가 한 번씩 만나요.</div>
      <div><b>③ 자리 바꾸는 날.</b> 기간 안의 등교일(주말·공휴일·방학·입력한 휴일 제외)을 바꿀 횟수로 똑같이 나눠요. 그래서 달마다가 아니라 ‘약 n일마다’ 바뀌어요.</div>
      <div><b>④ 자리.</b> 정해진 짝은 그대로 두고, 앞·뒤·창가·복도를 골고루 돌며 같은 자리는 피하도록 계산해요.${UI.teacherView ? " 자리 고정·앞자리 배려가 짝보다 우선이라, 이 학생들끼리 짝이 되는 날은 짝이 떨어질 수 있어요(결과에 표시)." : ""}</div>
    </div>` : ""}</div>`;
  }

  function result(c, r, p, st) {
    const byId = Room.byId(c), s = p.stats, every = p.days / p.rounds.length, now = curRound(p);
    const warn = [];
    if (SM.sig(p.layout) !== SM.sig(c.layout)) warn.push("계획을 만든 뒤 교실 설계가 바뀌었어요. 새 설계로 바꾸려면 다시 만들어 주세요.");
    if (p.mode !== r.mode || p.n !== st.length) warn.push("짝 방식이나 학생 수가 바뀌었어요. 다시 만들어야 반영돼요.");
    const pct = s.ideal ? Math.round((s.met / s.ideal) * 100) : 100;
    return `
    ${warn.map((w) => `<div class="callout warn">${icon("alert")}<div>${w}</div></div>`).join("")}
    <div class="card"><div class="card-head"><h3>${icon("chart")}짝 순환 점검</h3><span class="sub">${MODES.find((m) => m[0] === p.mode)[1]} · ${U.fmtDate(p.at)} 생성</span></div>
      <div class="card-body"><div class="kpis">
        <div class="kpi"><div class="k">바뀌는 횟수</div><div class="v">${p.rounds.length}번</div><div class="d">${short(p.rounds[0].start)} ~ ${short(p.rounds[p.rounds.length - 1].end)}</div></div>
        <div class="kpi"><div class="k">바꾸는 간격</div><div class="v">약 ${every.toFixed(1)}일</div><div class="d">등교일 기준 · 총 ${p.days}일</div></div>
        <div class="kpi"><div class="k">만나야 할 짝</div><div class="v ${pct === 100 ? "good" : ""}">${pct}%</div><div class="d">${s.met} / ${s.ideal}쌍이 한 번 이상 짝</div></div>
        <div class="kpi"><div class="k">같은 짝 다시</div><div class="v ${s.repeats ? "" : "good"}">${s.repeats}번</div><div class="d">${p.mode === "same" ? "한 바퀴 뒤 남는 회차 포함" : UI.teacherView ? "떨어뜨리기 조정 때문에 생김" : "다시 만난 짝"}</div></div>
        ${s.blocked && UI.teacherView ? `<div class="kpi"><div class="k">떨어뜨리기로 뺀 짝</div><div class="v">${s.blocked}쌍</div><div class="d">교사 설정에 따라 만나지 않음</div></div>` : ""}
        ${UI.teacherView ? `<div class="kpi"><div class="k">짝이 떨어진 회차</div><div class="v ${p.broken ? "bad" : "good"}">${p.broken}건</div><div class="d">고정·앞자리 배려가 우선이라서</div></div>` : ""}
      </div>${p.notes && p.notes.length ? `<div class="small muted" style="margin-top:10px">${p.notes.map((n) => "· " + esc(n)).join("<br>")}</div>` : ""}</div></div>
    <div class="tabs" style="margin-bottom:0">
      <button class="${view === "schedule" ? "on" : ""}" data-act="rot-view-tab" data-v="schedule">${icon("calendar")}일정표</button>
      <button class="${view === "students" ? "on" : ""}" data-act="rot-view-tab" data-v="students">${icon("users")}학생별 짝 순서</button>
    </div>
    ${view === "schedule" ? `<div class="card"><div class="card-body"><div class="table-wrap"><table class="table sched">
      <thead><tr><th class="c">회차</th><th>바꾸는 날</th><th>~ 끝나는 날</th><th class="c">등교일</th><th>짝 (일부)</th><th></th></tr></thead>
      <tbody>${p.rounds.map((rd, i) => {
        const pv = rd.pairs.filter((x) => x.length === 2).slice(0, 3).map(([a, b]) => `${esc(byId.get(a)?.name || "?")}·${esc(byId.get(b)?.name || "?")}`).join(", ");
        return `<tr style="${i === now ? "background:var(--primary-weak)" : ""}"><td class="c bold">${i + 1}${i === now ? ' <span class="badge primary">지금</span>' : ""}</td><td class="date">${short(rd.start)}</td><td class="muted">${short(rd.end)}</td><td class="c">${rd.days}일</td><td class="small muted" style="max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${pv} …</td>
          <td style="white-space:nowrap"><button class="btn btn-xs btn-ghost" data-act="rot-show" data-i="${i}">보기</button><button class="btn btn-xs btn-ghost" data-act="rot-edit" data-i="${i}" title="편집 · 1:1 자리 교체">${icon("edit")}</button><button class="btn btn-xs btn-ghost" data-act="rot-reseat" data-i="${i}" title="짝은 그대로, 자리만 다시">${icon("refresh")}</button><button class="btn btn-xs btn-ghost" data-act="rot-load" data-i="${i}" title="교실 자리로 불러오기">${icon("seat")}</button></td></tr>`;
      }).join("")}</tbody></table></div></div></div>` : studentTable(c, p, byId)}`;
  }

  function studentTable(c, p, byId, forPrint) {
    const parts = p.rounds.map((rd) => Room.partnersOf(p.layout, rd.assign));
    const sched = p.rounds.map((rd) => { const m = {}; rd.pairs.forEach((pr) => pr.forEach((id) => (m[id] = pr.filter((x) => x !== id)))); return m; });
    const body = `<div class="table-wrap"><table class="table small rot-table">
      <thead><tr><th>번호</th><th>이름</th>${p.rounds.map((rd, i) => `<th class="c">${i + 1}회<br><span class="tiny muted">${short(rd.start).replace(/\(.\)/, "")}</span></th>`).join("")}</tr></thead>
      <tbody>${Store.sortedStudents(Room.stuList(c)).map((s) => `<tr><td>${esc(s.no)}</td><td class="bold"><span class="gender-dot ${s.gender}"></span> ${esc(s.name)}</td>${parts.map((pt, i) => {
        const ids = pt[s.id] || [], planned = (sched[i][s.id] || []).join() === ids.join() || (sched[i][s.id] || []).sort().join() === ids.slice().sort().join();
        return `<td class="c p" style="${!planned && UI.teacherView && !forPrint ? "color:var(--danger)" : ""}">${ids.length ? ids.map((id) => esc(byId.get(id)?.name || "")).join(",") : '<span class="muted">혼자</span>'}</td>`;
      }).join("")}</tr>`).join("")}</tbody></table></div>`;
    return forPrint ? body : `<div class="card"><div class="card-body">${body}${UI.teacherView ? `<p class="help">빨간 이름은 고정·앞자리 배려 때문에 계획과 다르게 앉은 경우예요.</p>` : ""}</div></div>`;
  }

  /* 출력용 자료 (학생용 출력물과 같은 형식) */
  function src(c) {
    const p = c.rotation.plan, s = p.stats, R = p.rounds.length, every = (p.days / R).toFixed(0);
    const rules = [
      ["🤝", p.mode === "same" ? "같은 성별 친구와 한 번씩" : p.mode === "mixed" ? "남녀 친구와 한 번씩" : "모든 친구와 한 번씩",
        p.mode === "same" ? "같은 성별 친구 모두와 한 번씩 짝이 돼요." : p.mode === "mixed" ? "남학생은 모든 여학생과, 여학생은 모든 남학생과 한 번씩 짝이 돼요." : "올해 우리 반 친구 모두와 꼭 한 번씩 짝이 돼요."],
      ["📅", "바꾸는 날은 계산으로", `등교일을 ${R}번으로 똑같이 나눠서 약 ${every}일마다 바꿔요. 그래서 달마다 바뀌지 않아요.`],
      ["🔁", "같은 짝은 한 번만", s.repeats ? "같은 친구와 다시 짝이 되는 일을 최대한 줄였어요." : "한 번 만난 짝은 다시 만나지 않아요."],
      ["↕️", "자리도 골고루", "짝과 함께 앞·뒤, 창가·복도 자리를 돌아가며 앉아요."],
    ];
    return {
      kind: "rotation", layout: p.layout, fname: `${R}회`,
      period: `${longK(p.rounds[0].start)} ~ ${longK(p.rounds[R - 1].end)} · 짝 순환 ${R}번`,
      info: PlanPrint.infoFrom(p.layout, p.rounds.map((rd, i) => ({ label: `${i + 1}회`, sub: `${short(rd.start)}~${short(rd.end)}`, assign: rd.assign }))),
      facts: {
        title: "모든 친구와 한 번씩 짝이 돼요", changeDay: `약 ${every}일(등교일)마다 · 날짜는 카드에 있어요`,
        who: "짝 순서는 <b>‘원형 순서표’</b>라는 수학 방법으로 정했어요. 운동 경기에서 모든 팀이 한 번씩 맞붙도록 대진표를 짜는 방법과 같아요. 자리는 ‘짝꿍 플래너’ 프로그램이 앞·뒤·좌·우를 골고루 돌아가도록 계산했어요.",
        rules,
        stats: [[`${R}번`, "올해 짝이<br>바뀌는 횟수"], [`${s.met}쌍`, "한 번씩 만나는<br>짝의 수"], [`약 ${every}일`, "자리 바꾸는<br>간격(등교일)"], [`${s.repeats}번`, "같은 짝을<br>다시 만난 횟수"]],
        note: p.notes && p.notes.length ? p.notes.join(" ") : "",
        why: `누가 언제 짝이 될지는 순서표에 따라 정해져요.${c.rules.together.length ? "" : " 선생님이 특정 친구를 골라 붙인 것이 아니에요."} 지금 짝이 낯설어도 곧 다음 친구를 만나요. 1년 동안 모두와 한 번씩 짝이 되는 것이 우리 반의 약속이에요.`,
      },
    };
  }

  async function generate(c) {
    const r = cfg(c), st = Room.stuList(c), map = SM.roomMap(c.layout);
    if (st.length < 2) return UI.toast("학생이 2명 이상이어야 짝 순환을 만들 수 있어요", "err");
    if (st.length > map.seats.length) return UI.toast("자리보다 학생이 많아요. 교실 설계에서 자리를 늘려 주세요.", "err");
    const rr = Engine.roundRobin(st, r.mode, { separate: c.rules.separate, together: c.rules.together });
    if (!rr.rounds.length) return UI.toast("짝을 만들 수 있는 학생이 부족해요", "err");
    const days = schoolDays(r), sched = schedule(days, rr.rounds.length, r.snapMonday);
    if (!days.length || sched.length < rr.rounds.length) return UI.toast("등교일이 부족해요. 기간을 늘려 주세요.", "err");
    running = true; progress = 0; UI.renderPage();
    try {
      const opts = rotOpts(c, r.mode);
      const res = await Engine.rotation(map, st, rr.rounds, opts, null, (x) => {
        progress = x; const bar = document.querySelector(".progress i"); if (bar) bar.style.width = Math.round(x * 100) + "%";
        const t = document.querySelector(".progress + .small"); if (t) t.textContent = `자리를 계산하는 중… ${Math.round(x * 100)}%`;
      });
      let broken = 0;
      res.forEach((as, i) => { broken += Engine.evaluateAssign(map, st, as, Object.assign({}, opts, { together: rr.rounds[i].filter((x) => x.length === 2).map(([a, b]) => ({ a, b })) })).togetherMiss; });
      r.plan = { mode: r.mode, n: st.length, layout: SM.snapshot(c.layout), at: Date.now(), notes: rr.notes, stats: rr.stats, broken, days: days.length,
        rounds: rr.rounds.map((pairs, i) => ({ pairs, assign: res[i], start: sched[i].start, end: sched[i].end, days: sched[i].days })) };
      running = false; Store.commit(); Store.snapshot("짝 순환 계획 생성");
      UI.toast(`${rr.rounds.length}번의 짝 순환 계획을 만들었어요`);
    } catch (e) { running = false; UI.renderPage(); UI.toast(e.message, "err"); }
  }

  const Rotation = {
    render, schoolDays, schedule, src,
    headActions(c) {
      const p = c.rotation && c.rotation.plan; if (!p) return "";
      if (!p.rounds || !p.rounds.length) return "";
      return `<div class="actions"><button class="btn btn-soft" data-act="rot-kids">${icon("users")}학생용 출력물</button><button class="btn" data-act="rot-print">${icon("printer")}인쇄</button><button class="btn" data-act="rot-csv">${icon("download")}CSV</button></div>`;
    },
    change(el) {
      const c = Store.cls, r = cfg(c), k = el.dataset.on; if (!k) return;
      const row = el.closest("[data-i]"), i = row ? Number(row.dataset.i) : -1;
      if (k === "rot-start") r.start = el.value;
      else if (k === "rot-end") r.end = el.value;
      else if (k === "rot-auto") r.autoHoliday = el.checked;
      else if (k === "rot-snap") r.snapMonday = el.checked;
      else if (k === "rot-hol") r.holidays = el.value;
      else if (k === "vac-label") r.vacations[i].label = el.value;
      else if (k === "vac-from") r.vacations[i].from = el.value;
      else if (k === "vac-to") r.vacations[i].to = el.value;
      else return;
      Store.commit();
    },
    actions: {
      "rot-mode"(el) { cfg(Store.cls).mode = el.dataset.v; Store.commit(); },
      "rot-how"() { showHow = !showHow; UI.renderPage(); },
      "vac-add"() { const r = cfg(Store.cls), y = (r.start || "").slice(0, 4) || new Date().getFullYear(); r.vacations.push({ label: "겨울방학", from: `${y}-12-31`, to: `${Number(y) + 1}-02-28` }); Store.commit(); },
      "vac-del"(el) { const r = cfg(Store.cls); r.vacations.splice(Number(el.closest("[data-i]").dataset.i), 1); Store.commit(); },
      "rot-generate"() { return generate(Store.cls); },
      "rot-view-tab"(el) { view = el.dataset.v; UI.renderPage(); },
      "rot-show"(el) {
        const c = Store.cls, p = c.rotation.plan, i = Number(el.dataset.i), rd = p.rounds[i];
        UI.modal({ title: `${i + 1}회 자리 · ${short(rd.start)} ~ ${short(rd.end)}`, size: "wide", body: SM.renderRoom(p.layout, { assign: rd.assign, byId: Room.byId(c), size: "compact", flip: c.layout.view === "teacher", marks: UI.seatMarks(c.rules) }) });
      },
      "rot-edit"(el) {
        const c = Store.cls, p = c.rotation.plan, i = Number(el.dataset.i), rd = p.rounds[i];
        Room.openEditor({ title: `${i + 1}회 자리 편집 · 1:1 교체`, layout: p.layout, assign: rd.assign, extraOpt: { together: rd.pairs.filter((x) => x.length === 2).map(([a, b]) => ({ a, b })), avoidPrevPair: false }, onSave: (as) => { rd.assign = as; Store.commit(); UI.toast(`${i + 1}회 자리를 저장했어요`); } });
      },
      "rot-reseat"(el) {
        const c = Store.cls, p = c.rotation.plan, i = Number(el.dataset.i), rd = p.rounds[i], map = SM.roomMap(p.layout);
        const pairs = rd.pairs.filter((x) => x.length === 2);
        const opt = Object.assign(rotOpts(c, p.mode), { together: pairs.map(([a, b]) => ({ a, b })), pairsFirst: pairs, avoidPrevPair: false, records: p.rounds.filter((_, j) => j !== i).map((x) => ({ map, assign: x.assign, w: 1 })) });
        try { rd.assign = Engine.solve(map, Room.stuList(c), opt).assign; Store.commit(); UI.toast(`${i + 1}회 자리를 다시 배치했어요 (짝은 그대로)`); } catch (e) { UI.toast(e.message, "err"); }
      },
      "rot-load"(el) {
        const c = Store.cls, p = c.rotation.plan, i = Number(el.dataset.i), rd = p.rounds[i];
        c.room.cur = { assign: U.clone(rd.assign), layout: U.clone(p.layout), at: Date.now(), label: `짝 순환 ${i + 1}회 (${short(rd.start)})`, src: "rot-" + i };
        Store.commit(); UI.go("room"); UI.toast(`${i + 1}회 자리를 교실 자리로 불러왔어요`);
      },
      "rot-kids"() { const c = Store.cls; if (!c.rotation || !c.rotation.plan || !c.rotation.plan.rounds.length) return; PlanPrint.dialog(c, src(c)); },
      "rot-print"() {
        const c = Store.cls, p = c.rotation.plan, byId = Room.byId(c);
        if (!p) return UI.toast("먼저 짝 순환 계획을 만들어 주세요", "info");
        const m = UI.modal({
          title: "짝 순환 인쇄", body: `<div class="stack">
            <button class="btn btn-lg" data-v="order">${icon("users")}전체 짝 순서표 (학생 × 회차)</button>
            <button class="btn btn-lg" data-v="sched">${icon("calendar")}일정표 + 회차별 자리 모아 보기</button>
            <button class="btn btn-lg btn-primary" data-v="kids">${icon("printer")}학생용 출력물 (안내문 · 게시용 · 카드)</button></div>`,
        });
        m.el.querySelectorAll("[data-v]").forEach((b) => (b.onclick = () => {
          const v = b.dataset.v; m.close();
          if (v === "kids") return PlanPrint.dialog(c, src(c));
          const meta = `${longK(p.rounds[0].start)} ~ ${longK(p.rounds[p.rounds.length - 1].end)} · ${p.rounds.length}번`;
          if (v === "order") UI.print(UI.printPage(`${c.name} 짝 순서표`, meta, `<div class="rot-print">${studentTable(c, p, byId, true)}</div>`), U.fname(c.name, "짝순서표", `${p.rounds.length}회`));
          else {
            const list = `<table class="table small"><thead><tr><th>회차</th><th>바꾸는 날</th><th>끝나는 날</th><th>등교일</th></tr></thead><tbody>${p.rounds.map((rd, i) => `<tr><td>${i + 1}회</td><td>${longK(rd.start)} (${short(rd.start).slice(-2, -1)})</td><td>${short(rd.end)}</td><td>${rd.days}일</td></tr>`).join("")}</tbody></table>`;
            const rooms = `<div class="print-months">${p.rounds.map((rd, i) => `<div class="pm"><h4>${i + 1}회 · ${short(rd.start)}</h4>${SM.renderRoom(p.layout, { assign: rd.assign, byId, size: "mini" })}</div>`).join("")}</div>`;
            UI.print(UI.printPage(`${c.name} 짝 순환 일정표`, meta, list) + UI.printPage(`${c.name} 회차별 자리`, meta, rooms), U.fname(c.name, "짝순환일정", `${p.rounds.length}회`));
          }
        }));
      },
      "rot-csv"() {
        const c = Store.cls, p = c.rotation.plan, byId = Room.byId(c);
        const parts = p.rounds.map((rd) => Room.partnersOf(p.layout, rd.assign));
        const rows = [["번호", "이름"].concat(p.rounds.map((rd, i) => `${i + 1}회(${short(rd.start)}~${short(rd.end)})`))];
        Store.sortedStudents(Room.stuList(c)).forEach((s) => rows.push([s.no, s.name].concat(parts.map((pt) => (pt[s.id] || []).map((id) => byId.get(id)?.name).join(" ") || "혼자"))));
        rows.push([]); rows.push(["회차", "바꾸는 날", "끝나는 날", "등교일"]);
        p.rounds.forEach((rd, i) => rows.push([`${i + 1}회`, rd.start, rd.end, rd.days]));
        U.download(U.fname(c.name, "짝순환", `${p.rounds.length}회`) + ".csv", U.csv(rows), "text/csv;charset=utf-8");
      },
    },
  };
  window.Rotation = Rotation;
})();
