/* 자리 지도(SeatMap) 생성과 렌더링 — 교실 · 버스 */
(function () {
  const SM = {};
  const cache = new Map();
  SM.bandOf = (r, rows) => (rows <= 1 ? 0 : Math.min(2, Math.floor((r * 3) / rows)));
  SM.sideOf = (sg, segs) => (segs <= 1 ? 1 : sg === 0 ? 0 : sg === segs - 1 ? 2 : 1);
  SM.BANDS = ["앞", "중간", "뒤"];
  SM.SIDES = ["왼쪽", "가운데", "오른쪽"];

  SM.sig = (l) => JSON.stringify([l.rows, l.segs, l.per, l.groupRows, l.cells]);
  SM.snapshot = (l) => ({ rows: l.rows, segs: l.segs, per: l.per, groupRows: l.groupRows, cells: U.clone(l.cells || {}) });

  /* 교실 레이아웃 → 자리 지도 */
  SM.roomMap = (layout) => {
    const sig = SM.sig(layout);
    if (cache.has(sig)) return cache.get(sig);
    const { rows, segs, per, groupRows } = layout; const cells = layout.cells || {};
    const seats = [], at = {};
    for (let r = 0; r < rows; r++) for (let sg = 0; sg < segs; sg++) for (let p = 0; p < per; p++) {
      const c = sg * per + p, key = r + "-" + c, cell = cells[key];
      if (cell && cell.off) continue;
      at[key] = seats.length;
      seats.push({ key, r, c, seg: sg, g: (cell && cell.g) || "", band: SM.bandOf(r, rows), side: SM.sideOf(sg, segs) });
    }
    const pairs = [], groups = [], edges = [], segList = [];
    if (per >= 2) for (let r = 0; r < rows; r++) for (let sg = 0; sg < segs; sg++) {
      const l = []; for (let p = 0; p < per; p++) { const i = at[r + "-" + (sg * per + p)]; if (i != null) l.push(i); }
      if (l.length >= 2) pairs.push(l);
    }
    const gr = groupRows > 0 ? groupRows : 0;
    if (gr) for (let g = 0; g < Math.ceil(rows / gr); g++) for (let sg = 0; sg < segs; sg++) {
      const l = seats.map((s, i) => [s, i]).filter(([s]) => s.seg === sg && Math.floor(s.r / gr) === g).map(([, i]) => i);
      if (l.length >= 2) groups.push(l);
    }
    seats.forEach((s, i) => { const j = at[s.r + 1 + "-" + s.c]; if (j != null) edges.push([i, j]); });
    for (let sg = 0; sg < segs; sg++) segList.push(seats.map((s, i) => [s, i]).filter(([s]) => s.seg === sg).map(([, i]) => i));
    const map = { seats, pairs, groups, edges, segs: segList, at };
    if (cache.size > 60) cache.clear();
    cache.set(sig, map);
    return map;
  };

  SM.groupNo = (layout, r, sg) => Math.floor(r / layout.groupRows) * layout.segs + sg + 1;

  /* 학생 수 대비 좌석 요약 */
  SM.capacity = (layout) => {
    const m = SM.roomMap(layout);
    const out = { total: m.seats.length, M: 0, F: 0, A: 0 };
    m.seats.forEach((s) => { if (s.g === "M") out.M++; else if (s.g === "F") out.F++; else out.A++; });
    return out;
  };

  /* 버스 → 자리 지도 */
  SM.busMap = (bus) => {
    const { rows, left: L, right: R } = bus;
    const all = [];
    for (let r = 0; r < rows; r++) {
      const isBack = bus.back && r === rows - 1 && rows > 1;
      const cols = U.range(L).concat(isBack ? [L] : [], U.range(R, L + 1));
      cols.forEach((c) => all.push({ key: r + "-" + c, r, c, back: isBack }));
    }
    const resN = Math.min(bus.reserved || 0, all.length);
    all.forEach((s, i) => (s.reserved = i < resN));
    const seats = [], at = {};
    all.forEach((s) => { if (s.reserved) return; at[s.key] = seats.length; seats.push({ key: s.key, r: s.r, c: s.c, g: "", band: SM.bandOf(s.r, rows), side: s.c < L ? 0 : s.c > L ? 2 : 1 }); });
    const pairs = [];
    for (let r = 0; r < rows; r++) {
      const rowSeats = seats.map((s, i) => [s, i]).filter(([s]) => s.r === r);
      const isBack = bus.back && r === rows - 1 && rows > 1;
      const groupsInRow = isBack ? [rowSeats] : [rowSeats.filter(([s]) => s.c < L), rowSeats.filter(([s]) => s.c > L)];
      groupsInRow.forEach((g) => { if (g.length >= 2) pairs.push(g.map(([, i]) => i)); });
    }
    return { seats, pairs, groups: [], edges: [], segs: [], at, all };
  };
  SM.busCapacity = (bus) => SM.busMap(bus).seats.length;

  /* ---------- 렌더링 ---------- */
  function seatHTML(key, o, st, extra = "") {
    const cls = ["seat"];
    let inner = "";
    if (o.mode === "edit") {
      const cell = (o.layout.cells || {})[key] || {};
      if (cell.off) { cls.push("off"); inner = `<span class="nm">없음</span>`; }
      else if (cell.g === "M") { cls.push("need-M"); inner = `<span class="req M">♂</span><span class="nm">남학생</span>`; }
      else if (cell.g === "F") { cls.push("need-F"); inner = `<span class="req F">♀</span><span class="nm">여학생</span>`; }
      else { cls.push("vacant"); inner = `<span class="nm">자유석</span>`; }
      return `<div class="${cls.join(" ")}" data-cell="${key}">${inner}</div>`;
    }
    if (st) {
      cls.push(st.gender === "F" ? "F" : "M");
      const marks = (o.marks ? o.marks(st, key) : "");
      inner = `${marks ? `<span class="marks">${marks}</span>` : ""}<span class="no">${U.esc(st.no || "")}</span><span class="nm">${U.esc(o.hideNames ? "?" : st.name)}</span>`;
    } else {
      cls.push("vacant");
      const g = o.reqOf ? o.reqOf(key) : "";
      inner = `${g ? `<span class="req ${g}">${g === "M" ? "♂" : "♀"}</span>` : ""}<span class="nm">${o.vacantText || "빈자리"}</span>`;
    }
    if (o.sel === key) cls.push("sel");
    if (o.picked && o.picked.has(key)) cls.push("picked");
    if (o.warn && o.warn.has(key)) cls.push("warn");
    if (o.revealIdx != null) { cls.push("reveal"); extra += ` style="animation-delay:${o.revealIdx() * 28}ms"`; }
    const dnd = o.dnd ? ` data-drag="${o.dnd}:${key}" data-drop="${o.dnd}:${key}"` : "";
    return `<div class="${cls.join(" ")}" data-seat="${key}"${dnd}${extra}>${inner}</div>`;
  }

  SM.renderRoom = (layout, o = {}) => {
    o.layout = layout;
    const { rows, segs, per, groupRows } = layout;
    const cells = layout.cells || {};
    const assign = o.assign || {};
    const byId = o.byId || new Map();
    if (o.reveal) { let k = 0; o.revealIdx = () => k++; }
    o.reqOf = (key) => (cells[key] && cells[key].g) || "";
    const desk = (r, sg) => {
      let h = "";
      for (let p = 0; p < per; p++) {
        const key = r + "-" + (sg * per + p);
        const off = cells[key] && cells[key].off;
        if (off && o.mode !== "edit") { h += `<div class="seat off"></div>`; continue; }
        h += seatHTML(key, o, byId.get(assign[key]));
      }
      return `<div class="desk">${h}</div>`;
    };
    let cols = "";
    for (let sg = 0; sg < segs; sg++) {
      let col = "";
      if (groupRows > 0) {
        for (let g = 0; g * groupRows < rows; g++) {
          let inner = "";
          for (let r = g * groupRows; r < Math.min(rows, (g + 1) * groupRows); r++) inner += desk(r, sg);
          col += `<div class="grp"><span class="grp-tag">${SM.groupNo(layout, g * groupRows, sg)}모둠</span>${inner}</div>`;
        }
      } else for (let r = 0; r < rows; r++) col += desk(r, sg);
      cols += `<div class="seg-col">${col}</div>`;
    }
    const classes = ["room", o.size || "", o.flip ? "flip" : "", o.mode || "view", groupRows > 0 ? "has-grp" : ""].join(" ");
    return `<div class="${classes}" style="--cols:${segs * per};--segs:${segs}">
      <div class="board">칠 판</div>
      <div class="teacher-desk">교탁</div>
      <div class="room-grid">${cols}</div>
    </div>`;
  };

  SM.renderBus = (bus, o = {}) => {
    const map = SM.busMap(bus);
    const assign = o.assign || {}; const byId = o.byId || new Map();
    const L = bus.left;
    let rowsH = "";
    for (let r = 0; r < bus.rows; r++) {
      const rs = map.all.filter((s) => s.r === r);
      const seat = (s) => s.reserved
        ? `<div class="seat reserved"><span class="nm">인솔</span></div>`
        : seatHTML(s.key, o, byId.get(assign[s.key]));
      const isBack = rs.some((s) => s.back);
      const l = rs.filter((s) => s.c < L).map(seat).join("");
      const mid = isBack ? rs.filter((s) => s.c === L).map(seat).join("") : `<div class="aisle"></div>`;
      const rt = rs.filter((s) => s.c > L).map(seat).join("");
      rowsH += `<div class="bus-row"><span class="rn">${r + 1}</span>${l}${mid}${rt}</div>`;
    }
    return `<div class="bus" data-bus="${bus.id}">
      ${o.title || ""}
      <div class="bus-front"><span class="wheel">운전</span><span>출입문 ▸</span></div>
      ${rowsH}
    </div>`;
  };

  window.SM = SM;
})();
