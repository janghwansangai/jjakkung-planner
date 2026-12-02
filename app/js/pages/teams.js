/* 모둠 · 팀 편성 — 랜덤(조건 반영) + 드래그 앤 드롭 */
(function () {
  const { esc, icon } = U;
  const COLORS = ["#5b5bf0", "#ec4d8b", "#16a34a", "#f59f0b", "#0ea5e9", "#a855f7", "#ef4444", "#14b8a6", "#f97316", "#64748b"];
  const byId = () => new Map(Store.cls.students.map((s) => [s.id, s]));
  const cur = (c) => c.teams.sets.find((s) => s.id === c.teams.currentId) || null;

  function newSet(c, name) {
    const s = { id: U.uid("t"), name, at: Date.now(), teams: [] };
    c.teams.sets.unshift(s); c.teams.currentId = s.id; return s;
  }
  function prevTeams(c, except) {
    const out = [];
    c.teams.sets.forEach((s) => { if (s.id !== except) s.teams.forEach((t) => out.push(t.members)); });
    return out;
  }

  const P = {
    render() {
      const c = Store.cls, o = c.teams.opts, set = cur(c), bmap = byId();
      const st = Store.activeStudents();
      const sizes = Engine.teamSizes(st.length, o.mode, o.size, o.count);
      const inTeam = new Set(set ? set.teams.flatMap((t) => t.members) : []);
      const pool = Store.sortedStudents(st.filter((s) => !inTeam.has(s.id)));
      return `
      <div class="page-head">
        <div><h1>모둠 · 팀 편성</h1><p>체험학습·프로젝트 팀을 조건에 맞게 랜덤으로 만들고, 끌어서 손쉽게 조정하세요.</p></div>
        ${set ? `<div class="actions"><button class="btn" data-act="print">${icon("printer")}인쇄</button><button class="btn" data-act="csv">${icon("download")}CSV</button></div>` : ""}
      </div>
      <div class="split left">
        <div class="stack sticky">
          <div class="card"><div class="card-head"><h3>${icon("wand")}편성 방법</h3></div>
            <div class="card-body stack">
              <div class="seg block"><button class="${o.mode === "size" ? "on" : ""}" data-act="mode" data-v="size">인원 기준</button><button class="${o.mode === "count" ? "on" : ""}" data-act="mode" data-v="count">팀 개수 기준</button></div>
              <div class="row between"><span class="label">${o.mode === "size" ? "한 팀 인원" : "팀 개수"}</span>${o.mode === "size" ? UI.stepper("size", o.size, 2, 20) : UI.stepper("count", o.count, 2, 20)}</div>
              ${o.mode === "size" ? `<div class="row" style="gap:6px">${[4, 5, 6, 8].map((n) => `<button class="btn btn-xs ${o.size === n ? "btn-soft" : ""}" data-act="quick-size" data-n="${n}">${n}인 1조</button>`).join("")}</div>` : ""}
              <div class="callout">${icon("info")}<div>${st.length}명 → <b>${sizes.length}개 팀</b> (${sizes.join(", ")}명)</div></div>
              <div>
                ${UI.switchRow("genderBalance", o.genderBalance, "남녀 균형")}
                ${UI.teacherView ? UI.switchRow("leaderSpread", o.leaderSpread, "리더 고르게", "팀마다 리더가 한 명씩") + UI.switchRow("useRules", o.useRules, "교사 설정 적용", "떨어뜨리기 · 함께하기") : ""}
                ${UI.switchRow("avoidPrev", o.avoidPrev, "이전 팀과 겹치지 않게", "저장된 다른 편성 참고")}
              </div>
              <button class="btn btn-primary btn-lg btn-block" data-act="random" ${st.length ? "" : "disabled"}>${icon("shuffle")}랜덤 편성</button>
              <button class="btn btn-block" data-act="manual">${icon("grip")}빈 팀으로 직접 편성</button>
            </div></div>
          <div class="card"><div class="card-head"><h3>${icon("folder")}저장된 편성</h3><span class="sub">${c.teams.sets.length}개</span></div>
            <div class="card-body">${c.teams.sets.length ? c.teams.sets.map((s) => `<div class="list-item" style="cursor:pointer;${s.id === c.teams.currentId ? "border-color:var(--primary);background:var(--primary-weak)" : ""}" data-act="open-set" data-id="${s.id}">
              <div class="meta"><b>${esc(s.name)}</b><small>${s.teams.length}팀 · ${U.fmtDate(s.at)}</small></div>
              <button class="btn btn-xs btn-icon btn-ghost" data-act="rename-set" data-id="${s.id}" title="이름 바꾸기">${icon("edit")}</button>
              <button class="btn btn-xs btn-icon btn-ghost btn-danger" data-act="del-set" data-id="${s.id}" title="삭제">${icon("trash")}</button></div>`).join("") : `<p class="small muted" style="margin:0">편성을 만들면 자동으로 저장돼요.</p>`}</div></div>
        </div>
        <div class="stack">
          ${!set ? `<div class="card">${UI.empty("team", "팀을 만들어 볼까요?", "왼쪽에서 인원 기준(예: 6인 1조)을 정하고 ‘랜덤 편성’을 누르거나, 빈 팀을 만들어 학생을 끌어다 놓으세요.")}</div>` : `
          <div class="card"><div class="card-body row between">
            <div class="row"><input class="input bold" style="width:260px;font-size:16px" value="${esc(set.name)}" data-on="set-name"><span class="small muted">${set.teams.length}팀 · ★ 버튼으로 팀장 지정</span></div>
            <div class="row"><button class="btn btn-sm" data-act="add-team">${icon("plus")}팀 추가</button><button class="btn btn-sm" data-act="reshuffle">${icon("refresh")}이 편성 다시 섞기</button></div>
          </div></div>
          <div class="board-cols">
            ${set.teams.map((t, i) => {
              const ms = t.members.map((id) => bmap.get(id)).filter(Boolean);
              const m = ms.filter((s) => s.gender !== "F").length;
              return `<div class="team" data-drop="team:${t.id}" data-team="${t.id}">
                <div class="team-head"><span class="dot" style="background:${COLORS[i % COLORS.length]}"></span><input value="${esc(t.name)}" data-on="team-name"><span class="badge">${ms.length}</span><button class="btn btn-xs btn-icon btn-ghost" data-act="del-team" title="팀 삭제">${icon("x")}</button></div>
                <div class="team-body">${ms.map((s) => UI.chip(s, { drag: "stu:" + s.id, extra: `<button class="lead-btn ${t.leader === s.id ? "on" : ""}" data-act="team-leader" data-sid="${s.id}" data-nodrag title="팀장 지정">${icon("star")}</button>` })).join("") || `<div class="slot-empty">여기로 끌어 놓기</div>`}</div>
                <div class="team-foot small muted">남 ${m} · 여 ${ms.length - m}${t.leader ? ` · 팀장 ${esc(bmap.get(t.leader)?.name || "")}` : ""}</div>
              </div>`;
            }).join("")}
          </div>
          <div class="card"><div class="card-head"><h3>${icon("users")}팀 없는 학생 (${pool.length})</h3><span class="sub">끌어서 팀에 넣으세요</span></div>
            <div class="card-body"><div class="pool chips" data-drop="pool">${pool.map((s) => UI.chip(s, { drag: "stu:" + s.id })).join("") || '<span class="small muted">모든 학생이 팀에 들어갔어요 👍</span>'}</div></div></div>
          `}
        </div>
      </div>`;
    },
    change(el) {
      const c = Store.cls, k = el.dataset.on, set = cur(c);
      if (k === "set-name") { set.name = el.value.trim() || set.name; Store.commit(); }
      else if (k === "team-name") { const t = set.teams.find((x) => x.id === el.closest("[data-team]").dataset.team); t.name = el.value.trim() || t.name; Store.commit({ render: false }); }
      else { c.teams.opts[k] = el.checked; Store.commit(); }
    },
    step(key, d, min, max) { const o = Store.cls.teams.opts; o[key] = U.clamp(o[key] + d, min, max); Store.commit(); },
    drop(drag, drop) {
      const c = Store.cls, set = cur(c); if (!set) return;
      const [, sid] = drag.split(":"); const [pt, pv] = drop.split(":");
      set.teams.forEach((t) => { t.members = t.members.filter((x) => x !== sid); if (t.leader === sid) t.leader = null; });
      if (pt === "team") set.teams.find((t) => t.id === pv).members.push(sid);
      Store.commit();
    },
    actions: {
      mode(el) { Store.cls.teams.opts.mode = el.dataset.v; Store.commit(); },
      "quick-size"(el) { Store.cls.teams.opts.size = Number(el.dataset.n); Store.commit(); },
      random() { build(Store.cls, null); },
      reshuffle() { const c = Store.cls; build(c, cur(c)); },
      manual() {
        const c = Store.cls, o = c.teams.opts, n = Store.activeStudents().length;
        const set = newSet(c, `팀 편성 ${U.fmtDate(Date.now(), false)}`);
        set.teams = Engine.teamSizes(n, o.mode, o.size, o.count).map((_, i) => ({ id: U.uid("tm"), name: `${i + 1}팀`, members: [], leader: null }));
        Store.commit();
      },
      "open-set"(el, e) { if (e.target.closest("button")) return; Store.cls.teams.currentId = el.dataset.id; Store.commit(); },
      async "rename-set"(el) {
        const s = Store.cls.teams.sets.find((x) => x.id === el.dataset.id);
        const n = await UI.prompt("편성 이름", s.name); if (n) { s.name = n; Store.commit(); }
      },
      async "del-set"(el) {
        const c = Store.cls; if (!(await UI.confirm("이 편성을 삭제할까요?", { danger: true, ok: "삭제" }))) return;
        c.teams.sets = c.teams.sets.filter((x) => x.id !== el.dataset.id);
        if (c.teams.currentId === el.dataset.id) c.teams.currentId = c.teams.sets[0]?.id || null;
        Store.commit();
      },
      "add-team"() { const set = cur(Store.cls); set.teams.push({ id: U.uid("tm"), name: `${set.teams.length + 1}팀`, members: [], leader: null }); Store.commit(); },
      "del-team"(el) { const set = cur(Store.cls); set.teams = set.teams.filter((t) => t.id !== el.closest("[data-team]").dataset.team); Store.commit(); },
      "team-leader"(el) {
        const set = cur(Store.cls); const t = set.teams.find((x) => x.id === el.closest("[data-team]").dataset.team);
        t.leader = t.leader === el.dataset.sid ? null : el.dataset.sid; Store.commit();
      },
      print() {
        const c = Store.cls, set = cur(c), bmap = byId(); if (!set) return UI.toast("먼저 팀을 편성해 주세요", "info");
        const body = `<div class="board-cols">${set.teams.map((t, i) => `<div class="team"><div class="team-head"><span class="dot" style="background:${COLORS[i % COLORS.length]}"></span><b>${esc(t.name)}</b><span class="badge">${t.members.length}명</span></div><div class="team-body">${t.members.map((id) => bmap.get(id)).filter(Boolean).map((s) => UI.chip(s, { extra: t.leader === s.id ? " <b style='color:var(--leader)'>팀장</b>" : "" })).join("")}</div></div>`).join("")}</div>`;
        UI.print(UI.printPage(`${c.name} · ${set.name}`, U.fmtDate(Date.now(), false), body), U.fname(c.name, "팀편성", /^팀편성/.test(set.name.replace(/\s/g, "")) ? "" : set.name));
      },
      csv() {
        const c = Store.cls, set = cur(c), bmap = byId(); if (!set) return UI.toast("먼저 팀을 편성해 주세요", "info"); const rows = [["팀", "번호", "이름", "성별", "팀장"]];
        set.teams.forEach((t) => t.members.forEach((id) => { const s = bmap.get(id); if (s) rows.push([t.name, s.no, s.name, s.gender === "F" ? "여" : "남", t.leader === id ? "O" : ""]); }));
        U.download(U.fname(c.name, "팀편성", /^팀편성/.test(set.name.replace(/\s/g, "")) ? "" : set.name) + ".csv", U.csv(rows), "text/csv;charset=utf-8");
      },
    },
  };

  function build(c, set) {
    const o = c.teams.opts, st = Store.activeStudents();
    if (!st.length) return UI.toast("학생 명단이 비어 있습니다", "err");
    const sizes = set ? set.teams.map((t) => t.members.length).filter((n) => n > 0) : Engine.teamSizes(st.length, o.mode, o.size, o.count);
    const fitSizes = U.sum(sizes) === st.length ? sizes : Engine.teamSizes(st.length, o.mode, o.size, o.count);
    const groups = Engine.makeTeams(st, fitSizes, {
      genderBalance: o.genderBalance, leaderSpread: o.leaderSpread, useRules: o.useRules, avoidPrev: o.avoidPrev,
      separate: o.useRules ? c.rules.separate : [], together: o.useRules ? c.rules.together : [], prevTeams: o.avoidPrev ? prevTeams(c, set && set.id) : [],
    });
    const bmap = byId();
    if (!set) set = newSet(c, `팀 편성 ${U.fmtDate(Date.now(), false)}`);
    set.teams = groups.map((g, i) => {
      const old = set.teams[i];
      const lead = g.find((id) => bmap.get(id)?.leader) || null;
      return { id: old ? old.id : U.uid("tm"), name: old ? old.name : `${i + 1}팀`, members: g, leader: lead };
    });
    set.at = Date.now();
    Store.commit(); UI.toast(`${groups.length}개 팀으로 편성했어요`);
  }

  UI.register("teams", P);
})();
