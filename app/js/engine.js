/* =========================================================
   배치 엔진 — 제약 기반 담금질(Simulated Annealing) 최적화
   우선순위(높음→낮음, 높은 조건은 낮은 조건보다 항상 먼저 지켜짐)
     ① 자리 고정  ② 앞자리 배려·지정 구역  ③ 떨어뜨리기  ④ 함께 앉히기(짝 순환의 짝 포함)
     ⑤~⑨ 교사가 순서를 바꿀 수 있는 항목: 남녀 자리·짝 성별 / 이전 짝 / 같은 자리 / 리더 분산 / 앞뒤·좌우 골고루
   조건끼리 충돌해도 오류 없이 '벌점이 가장 낮은(가장 덜 어긴)' 배치를 돌려주고, 어긴 조건을 보고합니다.
   ========================================================= */
(function () {
  const HARD = 1e6;
  const BASE = { fixed: 1e7, zone: 2e6, sep: 1e6, together: 2e5, gender: 2e4, rule: 1.5e4, pair: 3000, group: 350, near: 70, aloneRep: 900, seat: 900, lead: 450, leadPair: 600, band: 140, side: 70, gbal: 60, alone: 500, empty: 3000 };
  const SOFT = {
    gender: { slot: 2e4, keys: ["gender", "rule"], label: "남녀 자리 · 짝 성별" },
    prevPair: { slot: 3000, keys: ["pair", "group", "near", "aloneRep"], label: "이전 짝 피하기" },
    sameSeat: { slot: 900, keys: ["seat"], label: "같은 자리 피하기" },
    leader: { slot: 450, keys: ["lead", "leadPair"], label: "리더 고르게" },
    balance: { slot: 140, keys: ["band", "side", "gbal"], label: "앞·뒤·좌·우 골고루" },
  };
  const DEFAULT_PRIORITY = ["gender", "prevPair", "sameSeat", "leader", "balance"];
  const SLOTS = [2e4, 3000, 900, 450, 140];
  const HARD_KEY = { front: "zone", sep: "sep", together: "together" }, HARD_DEFAULT = ["front", "sep", "together"], HARD_SLOTS = [2e6, 1e6, 2e5];
  function weights(priority, hard) {
    const w = Object.assign({}, BASE);
    const ho = Array.isArray(hard) && hard.length === 3 && hard.every((k) => HARD_KEY[k]) && new Set(hard).size === 3 ? hard : HARD_DEFAULT;
    ho.forEach((k, r) => (w[HARD_KEY[k]] = HARD_SLOTS[r]));
    const order = Array.isArray(priority) && priority.length === 5 && priority.every((k) => SOFT[k]) && new Set(priority).size === 5 ? priority : DEFAULT_PRIORITY;
    order.forEach((k, r) => { const f = SLOTS[r] / SOFT[k].slot; SOFT[k].keys.forEach((key) => (w[key] = BASE[key] * f)); });
    return w;
  }
  const W = BASE;

  /* 앞자리 배려(앞 N줄·가운데 분단) → 자리별 벌점 배수 (0 = 조건 충족, 멀수록 큼) */
  function frontCost(map, need) {
    const hasCenter = map.seats.some((s) => s.side === 1);
    return Float32Array.from(map.seats, (s) => {
      let c = Math.max(0, s.r - (need.rows || 99) + 1);
      if (need.center && hasCenter && s.side !== 1) c += 1;
      return c;
    });
  }

  /* ---------- 문제 구성 ---------- */
  function makeProblem(map, students, opt) {
    const nS = map.seats.length, n = students.length;
    if (n > nS) throw new Error(`자리(${nS}석)보다 학생(${n}명)이 많습니다. 교실 설계에서 자리를 늘려 주세요.`);
    const idx = new Map(students.map((s, i) => [s.id, i]));
    const keyIdx = new Map(map.seats.map((s, i) => [s.key, i]));
    const w = weights(opt.priority, opt.hardPriority);
    const P = {
      map, students, n, nS, idx, keyIdx, w,
      G: Int8Array.from(students, (s) => (s.gender === "F" ? 2 : 1)),
      L: Uint8Array.from(students, (s) => (s.leader ? 1 : 0)),
      seatG: Int8Array.from(map.seats, (s) => (s.g === "M" ? 1 : s.g === "F" ? 2 : 0)),
      band: Uint8Array.from(map.seats, (s) => s.band || 0),
      side: Uint8Array.from(map.seats, (s) => s.side || 0),
      sep: new Uint8Array(n * n),
      pairW: new Float32Array(n * n), groupW: new Float32Array(n * n), nearW: new Float32Array(n * n),
      seatW: new Float32Array(n * nS), bandW: new Float32Array(n * 3), sideW: new Float32Array(n * 3), aloneW: new Float32Array(n),
      zc: new Array(n).fill(null), zkind: new Array(n).fill(null),
      fixed: new Int16Array(n).fill(-1),
      followGender: opt.followSeatGender !== false,
      pairRule: opt.pairRule === "mixed" ? 1 : opt.pairRule === "same" ? 2 : 0,
      leaderSpread: !!opt.leaderSpread,
      emptyBack: opt.emptyBack !== false,
      wPair: opt.avoidPrevPair === false ? 0 : w.pair,
      wGroup: opt.avoidPrevPair === false ? 0 : w.group,
      wNear: opt.avoidPrevPair === false ? 0 : w.near,
      wAloneRep: opt.avoidPrevPair === false ? w.aloneRep * 0.3 : w.aloneRep,
      wSeat: opt.avoidSameSeat === false ? 0 : w.seat,
      wBand: opt.rotateZones === false ? 0 : w.band,
      wSide: opt.rotateZones === false ? 0 : w.side,
      tog: [], togOf: Array.from({ length: n }, () => []),
    };
    (opt.separate || []).forEach((r) => {
      const a = idx.get(r.a), b = idx.get(r.b);
      if (a == null || b == null || a === b) return;
      const lv = Math.max(P.sep[a * n + b], r.level || 1);
      P.sep[a * n + b] = P.sep[b * n + a] = lv;
    });
    (opt.together || []).forEach((r) => {
      const a = idx.get(r.a), b = idx.get(r.b);
      if (a == null || b == null || a === b) return;
      const k = P.tog.push([a, b]) - 1;
      P.togOf[a].push(k); P.togOf[b].push(k);
    });
    const taken = new Set();
    Object.entries(opt.fixed || {}).forEach(([sid, key]) => {
      const a = idx.get(sid), si = keyIdx.get(key);
      if (a != null && si != null && !taken.has(si)) { P.fixed[a] = si; taken.add(si); } // 같은 자리 중복 고정은 먼저 정한 학생만
    });
    // 앞자리 배려 → 지정 구역 순으로 적용 (지정 구역이 있으면 그것이 우선)
    Object.entries(opt.front || {}).forEach(([sid, need]) => {
      const a = idx.get(sid); if (a == null || !need || !need.rows) return;
      P.zc[a] = frontCost(map, need); P.zkind[a] = "front";
    });
    Object.entries(opt.zones || {}).forEach(([sid, keys]) => {
      const a = idx.get(sid); if (a == null || !keys || !keys.length) return;
      const z = new Float32Array(nS).fill(1); let any = false;
      keys.forEach((k) => { const si = keyIdx.get(k); if (si != null) { z[si] = 0; any = true; } });
      if (any) { P.zc[a] = z; P.zkind[a] = "zone"; }
    });
    (opt.records || []).forEach((rec) => addRecord(P, rec));

    const units = [];
    const add = (t, s) => units.push({ t, s });
    map.seats.forEach((_, i) => add(0, [i]));
    P.pairOf = new Int16Array(nS).fill(-1);
    (map.pairs || []).forEach((p) => { const u = units.length; add(1, p); p.forEach((i) => (P.pairOf[i] = u)); });
    (map.groups || []).forEach((g) => add(2, g));
    (map.edges || []).forEach((e) => add(3, e));
    const leaders = U.sum(Array.from(P.L));
    const hasGroups = (map.groups || []).length > 0;
    if (P.leaderSpread && !hasGroups) (map.segs || []).forEach((s) => add(4, s));
    P.units = units;
    P.unitsOf = Array.from({ length: nS }, () => []);
    units.forEach((u, k) => u.s.forEach((i) => P.unitsOf[i].push(k)));
    P.tLead = hasGroups ? leaders / (map.groups.length || 1) : 0;
    P.tLeadSeg = (map.segs || []).length ? leaders / map.segs.length : 0;
    P.leadPair = P.leaderSpread && leaders > 0;
    P.mRatio = students.filter((s) => s.gender !== "F").length / Math.max(1, n);
    P.stamp = new Int32Array(units.length);
    P.epoch = 1;
    P.tmp = new Int32Array(units.length);
    return P;
  }

  function addRecord(P, rec) {
    const { n, nS, idx, keyIdx } = P;
    const w = rec.w == null ? 1 : rec.w;
    const m = rec.map; if (!m || !rec.assign) return;
    const at = m.seats.map((s) => { const sid = rec.assign[s.key]; const i = sid == null ? undefined : idx.get(sid); return i == null ? -1 : i; });
    const addPair = (arr, list) => {
      for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
        const x = at[list[a]], y = at[list[b]];
        if (x < 0 || y < 0) continue;
        arr[x * n + y] += w; arr[y * n + x] += w;
      }
    };
    (m.pairs || []).forEach((p) => {
      addPair(P.pairW, p);
      const here = p.map((i) => at[i]).filter((x) => x >= 0);
      if (here.length === 1) P.aloneW[here[0]] += w;
    });
    (m.groups || []).forEach((g) => addPair(P.groupW, g));
    (m.edges || []).forEach((e) => addPair(P.nearW, e));
    m.seats.forEach((s, i) => {
      const x = at[i]; if (x < 0) return;
      const ci = keyIdx.get(s.key);
      if (ci != null) P.seatW[x * nS + ci] += w;
      P.bandW[x * 3 + (s.band || 0)] += w;
      P.sideW[x * 3 + (s.side || 0)] += w;
    });
  }

  /* ---------- 비용 함수 ---------- */
  function unitCost(P, A, u) {
    const s = u.s, n = P.n, w = P.w;
    switch (u.t) {
      case 0: {
        const i = s[0], x = A[i];
        if (x < 0) return P.emptyBack ? w.empty * (2 - P.band[i]) : 0;
        let c = 0;
        const sg = P.seatG[i];
        if (sg && P.followGender && sg !== P.G[x]) c += w.gender;
        const z = P.zc[x]; if (z) c += w.zone * z[i];
        if (P.fixed[x] >= 0 && P.fixed[x] !== i) c += w.fixed;
        c += P.wSeat * P.seatW[x * P.nS + i] + P.wBand * P.bandW[x * 3 + P.band[i]] + P.wSide * P.sideW[x * 3 + P.side[i]];
        return c;
      }
      case 1: {
        let c = 0, lc = 0, cnt = 0, last = -1;
        for (let a = 0; a < s.length; a++) {
          const x = A[s[a]]; if (x < 0) continue;
          cnt++; last = x;
          if (P.L[x]) lc++;
          for (let b = a + 1; b < s.length; b++) {
            const y = A[s[b]]; if (y < 0) continue;
            const k = x * n + y;
            if (P.sep[k] >= 1) c += w.sep;
            c += P.wPair * P.pairW[k];
            if (P.pairRule === 1 && P.G[x] === P.G[y]) c += w.rule;
            else if (P.pairRule === 2 && P.G[x] !== P.G[y]) c += w.rule;
          }
        }
        if (P.leadPair && lc > 1) c += w.leadPair * (lc - 1);
        if (cnt === 1) c += w.alone + P.wAloneRep * P.aloneW[last];
        return c;
      }
      case 2: {
        let c = 0, lc = 0, m = 0, f = 0;
        for (let a = 0; a < s.length; a++) {
          const x = A[s[a]]; if (x < 0) continue;
          if (P.L[x]) lc++;
          if (P.G[x] === 1) m++; else f++;
          for (let b = a + 1; b < s.length; b++) {
            const y = A[s[b]]; if (y < 0) continue;
            const k = x * n + y;
            if (P.sep[k] >= 2) c += w.sep;
            c += P.wGroup * P.groupW[k];
          }
        }
        if (P.leaderSpread) c += w.lead * (lc - P.tLead) * (lc - P.tLead);
        const tm = (m + f) * P.mRatio;
        c += w.gbal * (m - tm) * (m - tm);
        return c;
      }
      case 3: {
        const x = A[s[0]], y = A[s[1]];
        if (x < 0 || y < 0) return 0;
        const k = x * n + y;
        return (P.sep[k] >= 3 ? w.sep : 0) + P.wNear * P.nearW[k];
      }
      case 4: {
        let lc = 0;
        for (let a = 0; a < s.length; a++) { const x = A[s[a]]; if (x >= 0 && P.L[x]) lc++; }
        const d = lc - P.tLeadSeg;
        return w.lead * 0.5 * d * d;
      }
    }
    return 0;
  }
  function togCost(P, pos, k) {
    const [a, b] = P.tog[k];
    const pa = P.pairOf[pos[a]], pb = P.pairOf[pos[b]];
    return pa >= 0 && pa === pb ? 0 : P.w.together;
  }
  function totalCost(P, A) {
    let c = 0;
    for (const u of P.units) c += unitCost(P, A, u);
    if (P.tog.length) { const pos = posOf(P, A); for (let k = 0; k < P.tog.length; k++) c += togCost(P, pos, k); }
    return c;
  }
  function posOf(P, A) { const pos = new Int16Array(P.n).fill(-1); for (let i = 0; i < A.length; i++) if (A[i] >= 0) pos[A[i]] = i; return pos; }

  /* ---------- 초기 배치 ---------- */
  const zcOf = (P, x, i) => (P.zc[x] ? P.zc[x][i] : 0);
  function placeRest(P, A, free, used) {
    const order = U.shuffle(U.range(P.n).filter((x) => !used[x]));
    order.sort((a, b) => (P.zc[b] ? 1 : 0) - (P.zc[a] ? 1 : 0));
    for (const x of order) {
      let cands = [], bestZ = Infinity;
      for (let i = 0; i < P.nS; i++) if (free[i]) { const z = zcOf(P, x, i); if (z < bestZ) { bestZ = z; cands = [i]; } else if (z === bestZ) cands.push(i); }
      let pool = cands.filter((i) => P.seatG[i] === P.G[x]);
      if (!pool.length) pool = cands.filter((i) => P.seatG[i] === 0);
      if (!pool.length) pool = cands;
      const i = U.pick(pool);
      A[i] = x; free[i] = 0; used[x] = 1;
    }
    return A;
  }
  function initial(P, pairs) {
    const A = new Int16Array(P.nS).fill(-1);
    const used = new Uint8Array(P.n), free = new Uint8Array(P.nS).fill(1), at = new Int16Array(P.n).fill(-1);
    for (let x = 0; x < P.n; x++) if (P.fixed[x] >= 0 && free[P.fixed[x]]) { A[P.fixed[x]] = x; used[x] = 1; free[P.fixed[x]] = 0; at[x] = P.fixed[x]; }
    if (pairs && pairs.length) {
      // 짝 순환: 정해진 짝을 책상 단위로 먼저 앉힘
      const desks = U.shuffle((P.map.pairs || []).slice());
      const pl = pairs.map(([a, b]) => [P.idx.get(a), P.idx.get(b)]).filter(([x, y]) => x != null && y != null);
      pl.sort((p, q) => (used[q[0]] || used[q[1]] ? 2 : 0) + (P.zc[q[0]] || P.zc[q[1]] ? 1 : 0) - ((used[p[0]] || used[p[1]] ? 2 : 0) + (P.zc[p[0]] || P.zc[p[1]] ? 1 : 0)));
      for (const [x, y] of pl) {
        if (used[x] && used[y]) continue;
        if (used[x] || used[y]) {
          const placed = used[x] ? x : y, other = used[x] ? y : x;
          const u = P.pairOf[at[placed]];
          const seat = u >= 0 ? P.units[u].s.find((i) => free[i]) : undefined;
          if (seat != null) { A[seat] = other; free[seat] = 0; used[other] = 1; at[other] = seat; }
          continue;
        }
        let best = null, bc = Infinity;
        for (const d of desks) {
          const fs = d.filter((i) => free[i]); if (fs.length < 2) continue;
          const [i, j] = fs;
          const c1 = zcOf(P, x, i) + zcOf(P, y, j), c2 = zcOf(P, x, j) + zcOf(P, y, i);
          const c = Math.min(c1, c2) + Math.random() * 0.01;
          if (c < bc) { bc = c; best = c1 <= c2 ? [i, j] : [j, i]; }
        }
        if (best) { A[best[0]] = x; A[best[1]] = y; free[best[0]] = free[best[1]] = 0; used[x] = used[y] = 1; at[x] = best[0]; at[y] = best[1]; }
      }
    }
    return placeRest(P, A, free, used);
  }

  /* ---------- 담금질 (개별 자리 교환 + 책상 단위 교환) ---------- */
  function anneal(P, A, iters, T0, T1) {
    const pos = posOf(P, A);
    const fixedSeat = new Uint8Array(P.nS);
    for (let x = 0; x < P.n; x++) if (P.fixed[x] >= 0 && A[P.fixed[x]] === x) fixedSeat[P.fixed[x]] = 1;
    const movable = U.range(P.nS).filter((i) => !fixedSeat[i]);
    const m = movable.length;
    let cost = totalCost(P, A);
    let best = cost; const bestA = A.slice();
    if (m < 2) return { A: bestA, cost };
    const desks = (P.map.pairs || []).filter((d) => d.every((i) => !fixedSeat[i]));
    const nd = desks.length, deskRate = nd >= 2 ? (P.tog.length > P.n / 4 ? 0.45 : 0.2) : 0;
    const units = P.units, stamp = P.stamp, tmp = P.tmp, unitsOf = P.unitsOf;
    const togs = [];
    const swap = (i, j) => { // 자리 i, j를 맞바꾸고 비용 변화량을 돌려줌
      const x = A[i], y = A[j];
      if (x < 0 && y < 0) return 0;
      const ep = ++P.epoch;
      let cnt = 0;
      const ui = unitsOf[i], uj = unitsOf[j];
      for (let k = 0; k < ui.length; k++) { const u = ui[k]; if (stamp[u] !== ep) { stamp[u] = ep; tmp[cnt++] = u; } }
      for (let k = 0; k < uj.length; k++) { const u = uj[k]; if (stamp[u] !== ep) { stamp[u] = ep; tmp[cnt++] = u; } }
      togs.length = 0;
      if (P.tog.length) {
        if (x >= 0) P.togOf[x].forEach((k) => togs.push(k));
        if (y >= 0) P.togOf[y].forEach((k) => { if (!togs.includes(k)) togs.push(k); });
      }
      let before = 0;
      for (let k = 0; k < cnt; k++) before += unitCost(P, A, units[tmp[k]]);
      for (const k of togs) before += togCost(P, pos, k);
      A[i] = y; A[j] = x; if (x >= 0) pos[x] = j; if (y >= 0) pos[y] = i;
      let after = 0;
      for (let k = 0; k < cnt; k++) after += unitCost(P, A, units[tmp[k]]);
      for (const k of togs) after += togCost(P, pos, k);
      return after - before;
    };
    const cool = Math.pow(T1 / T0, 1 / iters);
    let T = T0;
    for (let it = 0; it < iters; it++, T *= cool) {
      if (deskRate && Math.random() < deskRate) {
        const d1 = desks[(Math.random() * nd) | 0], d2 = desks[(Math.random() * nd) | 0];
        const moves = [];
        if (d1 === d2 || d1.length !== d2.length) { if (d1.length < 2) continue; moves.push([d1[0], d1[d1.length - 1]]); }
        else { const rev = Math.random() < 0.5; for (let k = 0; k < d1.length; k++) moves.push([d1[k], rev ? d2[d2.length - 1 - k] : d2[k]]); }
        let d = 0; for (const [a, b] of moves) d += swap(a, b);
        if (d <= 0 || Math.random() < Math.exp(-d / T)) { cost += d; if (cost < best - 1e-6) { best = cost; bestA.set(A); } }
        else for (let k = moves.length - 1; k >= 0; k--) swap(moves[k][0], moves[k][1]);
        continue;
      }
      const i = movable[(Math.random() * m) | 0], j = movable[(Math.random() * m) | 0];
      if (i === j) continue;
      const x = A[i], y = A[j];
      if (x < 0 && y < 0) continue;
      const d = swap(i, j);
      if (d <= 0 || Math.random() < Math.exp(-d / T)) {
        cost += d;
        if (cost < best - 1e-6) { best = cost; bestA.set(A); }
      } else {
        A[i] = x; A[j] = y; if (x >= 0) pos[x] = i; if (y >= 0) pos[y] = j;
      }
    }
    return { A: bestA, cost: totalCost(P, bestA) };
  }

  function toAssign(P, A) {
    const out = {};
    A.forEach((x, i) => { if (x >= 0) out[P.map.seats[i].key] = P.students[x].id; });
    return out;
  }
  function fromAssign(P, assign) {
    const A = new Int16Array(P.nS).fill(-1); const used = new Uint8Array(P.n);
    Object.entries(assign || {}).forEach(([key, sid]) => {
      const i = P.keyIdx.get(key), x = P.idx.get(sid);
      if (i != null && x != null && !used[x] && A[i] < 0) { A[i] = x; used[x] = 1; }
    });
    const free = U.shuffle(U.range(P.nS).filter((i) => A[i] < 0));
    for (let x = 0; x < P.n; x++) if (!used[x] && free.length) A[free.pop()] = x;
    return A;
  }

  /* ---------- 결과 평가 (어긴 조건을 이름과 함께 보고) ---------- */
  function evaluate(P, A) {
    const n = P.n, sid = (x) => P.students[x].id;
    const r = { hard: 0, repeatPair: 0, repeatGroup: 0, sameSeat: 0, genderMiss: 0, ruleMiss: 0, togetherMiss: 0, sepViol: 0, zoneViol: 0, fixedViol: 0, warnSeats: [], issues: [] };
    const warn = new Set();
    A.forEach((x, i) => {
      if (x < 0) return;
      const key = P.map.seats[i].key;
      if (P.seatG[i] && P.followGender && P.seatG[i] !== P.G[x]) { r.genderMiss++; r.issues.push({ type: "gender", a: sid(x), key }); }
      if (P.zc[x] && P.zc[x][i] > 0) { r.zoneViol++; warn.add(i); r.issues.push({ type: P.zkind[x], a: sid(x), key }); }
      if (P.fixed[x] >= 0 && P.fixed[x] !== i) { r.fixedViol++; warn.add(i); r.issues.push({ type: "fixed", a: sid(x), key }); }
      if (P.seatW[x * P.nS + i] > 0) r.sameSeat++;
    });
    P.units.forEach((u) => {
      const s = u.s;
      for (let a = 0; a < s.length; a++) for (let b = a + 1; b < s.length; b++) {
        const x = A[s[a]], y = A[s[b]]; if (x < 0 || y < 0) continue;
        const k = x * n + y;
        const sepHit = (u.t === 1 && P.sep[k] >= 1) || (u.t === 2 && P.sep[k] >= 2) || (u.t === 3 && P.sep[k] >= 3);
        if (sepHit) { r.sepViol++; warn.add(s[a]); warn.add(s[b]); r.issues.push({ type: "sep", a: sid(x), b: sid(y), level: P.sep[k], where: u.t }); }
        if (u.t === 1) {
          if (P.pairW[k] > 0) r.repeatPair++;
          if ((P.pairRule === 1 && P.G[x] === P.G[y]) || (P.pairRule === 2 && P.G[x] !== P.G[y])) { r.ruleMiss++; r.issues.push({ type: "rule", a: sid(x), b: sid(y) }); }
        } else if (u.t === 2 && P.groupW[k] > 0) r.repeatGroup++;
      }
    });
    if (P.tog.length) { const pos = posOf(P, A); for (let k = 0; k < P.tog.length; k++) if (togCost(P, pos, k) > 0) { r.togetherMiss++; r.issues.push({ type: "together", a: sid(P.tog[k][0]), b: sid(P.tog[k][1]) }); } }
    r.hard = r.sepViol + r.zoneViol + r.fixedViol;
    r.warnSeats = Array.from(warn).map((i) => P.map.seats[i].key);
    return r;
  }

  /* ---------- 공개 API: 자리 배치 ---------- */
  function solve(map, students, opt = {}) {
    const P = makeProblem(map, students, opt);
    const iters = opt.iters || Math.min(90000, 16000 + 900 * P.n);
    const restarts = opt.restarts || 3;
    let best = null;
    for (let r = 0; r < restarts; r++) {
      const warm = opt.init && r === 0;
      const A0 = warm ? fromAssign(P, opt.init) : initial(P, opt.pairsFirst);
      const res = anneal(P, A0, iters, warm ? 500 : 3000, 1.5);
      if (!best || res.cost < best.cost) best = res;
    }
    if (opt.init) {
      const A1 = fromAssign(P, opt.init); const c1 = totalCost(P, A1);
      if (c1 <= best.cost) best = { A: A1, cost: c1 };
    }
    return { assign: toAssign(P, best.A), cost: best.cost, stats: evaluate(P, best.A) };
  }
  function evaluateAssign(map, students, assign, opt = {}) {
    const P = makeProblem(map, students, opt);
    return evaluate(P, fromAssign(P, assign));
  }

  /* ---------- 배치 전 조건 점검: 충돌을 미리 알려 줌 (배치는 막지 않음, 자리 부족만 오류) ---------- */
  function precheck(map, students, opt = {}) {
    const out = [], nm = new Map(students.map((s) => [s.id, s.name]));
    const name = (id) => nm.get(id) || "?";
    const keyIdx = new Map(map.seats.map((s, i) => [s.key, i]));
    const add = (level, msg) => out.push({ level, msg });
    if (students.length > map.seats.length) add("error", `학생 ${students.length}명인데 자리가 ${map.seats.length}석이에요. 교실 설계에서 자리를 늘려 주세요.`);
    // 고정
    const fixedAt = new Map(), fixedSeats = new Set();
    Object.entries(opt.fixed || {}).forEach(([sid, key]) => {
      if (!nm.has(sid)) return;
      if (!keyIdx.has(key)) return add("warn", `${name(sid)}: 고정 자리가 지금 교실 설계에 없어요 → 고정 없이 배치돼요.`);
      if (fixedAt.has(key)) return add("warn", `${name(fixedAt.get(key))}·${name(sid)}: 같은 자리에 고정돼 있어요 → ${name(fixedAt.get(key))}만 고정돼요.`);
      fixedAt.set(key, sid); fixedSeats.add(keyIdx.get(key));
      const seat = map.seats[keyIdx.get(key)];
      const st = students.find((s) => s.id === sid);
      if (opt.followSeatGender !== false && seat.g && st && seat.g !== (st.gender === "F" ? "F" : "M")) add("info", `${name(sid)}: 고정 자리가 ${seat.g === "M" ? "남" : "여"}학생 자리예요 → 고정이 우선이에요.`);
      const need = (opt.front || {})[sid];
      if (need && need.rows && seat.r >= need.rows) add("info", `${name(sid)}: 고정 자리가 앞 ${need.rows}줄 밖이에요 → 고정이 우선이에요.`);
    });
    // 앞자리 배려·구역 수용량
    const restricted = [];
    Object.entries(opt.front || {}).forEach(([sid, need]) => { if (nm.has(sid) && need && need.rows && !(opt.fixed || {})[sid] && !(opt.zones || {})[sid]) restricted.push([sid, frontCost(map, need)]); });
    Object.entries(opt.zones || {}).forEach(([sid, keys]) => { if (nm.has(sid) && !(opt.fixed || {})[sid] && keys && keys.length) { const z = new Float32Array(map.seats.length).fill(1); keys.forEach((k) => keyIdx.has(k) && (z[keyIdx.get(k)] = 0)); restricted.push([sid, z]); } });
    if (restricted.length) {
      for (let rows = 1; rows <= 3; rows++) {
        const grp = Object.entries(opt.front || {}).filter(([sid, n]) => nm.has(sid) && n && n.rows && n.rows <= rows && !(opt.fixed || {})[sid]).map(([sid]) => sid);
        if (!grp.length) continue;
        const cap = map.seats.filter((s, i) => s.r < rows && !fixedSeats.has(i)).length;
        if (grp.length > cap) add("warn", `앞 ${rows}줄 안에 앉아야 하는 학생이 ${grp.length}명인데 자리는 ${cap}석이에요 → ${grp.length - cap}명은 가능한 한 앞쪽에 앉아요.`);
      }
      const union = new Set(); restricted.forEach(([, z]) => z.forEach((v, i) => { if (v === 0 && !fixedSeats.has(i)) union.add(i); }));
      if (union.size < restricted.length) add("warn", `앞자리 배려·지정 구역 학생 ${restricted.length}명이 앉을 수 있는 자리가 ${union.size}석뿐이에요.`);
    }
    // 함께 앉히기
    const togCount = new Map();
    (opt.together || []).forEach((r) => { [r.a, r.b].forEach((id) => togCount.set(id, (togCount.get(id) || 0) + 1)); });
    togCount.forEach((v, id) => { if (v > 1 && nm.has(id)) add("warn", `${name(id)}: ‘함께 앉히기’가 ${v}개라 모두 지킬 수 없어요 → 하나만 지켜져요.`); });
    if ((opt.together || []).length && !(map.pairs || []).length) add("warn", "지금 배열은 짝(2인 이상 책상)이 없어 ‘함께 앉히기’를 지킬 수 없어요.");
    (opt.together || []).forEach((r) => {
      const ka = (opt.fixed || {})[r.a], kb = (opt.fixed || {})[r.b];
      if (ka && kb && keyIdx.has(ka) && keyIdx.has(kb)) {
        const pa = (map.pairs || []).findIndex((p) => p.includes(keyIdx.get(ka))), pb = (map.pairs || []).findIndex((p) => p.includes(keyIdx.get(kb)));
        if (pa < 0 || pa !== pb) add("warn", `${name(r.a)}·${name(r.b)}: 둘 다 다른 책상에 고정돼 ‘함께 앉히기’를 지킬 수 없어요 → 고정이 우선이에요.`);
      }
    });
    // 떨어뜨리기 vs 고정
    (opt.separate || []).forEach((r) => {
      const ka = (opt.fixed || {})[r.a], kb = (opt.fixed || {})[r.b];
      if (!ka || !kb || !keyIdx.has(ka) || !keyIdx.has(kb)) return;
      const ia = keyIdx.get(ka), ib = keyIdx.get(kb);
      const same = (list) => (list || []).some((p) => p.includes(ia) && p.includes(ib));
      if (same(map.pairs) || ((r.level || 1) >= 2 && same(map.groups)) || ((r.level || 1) >= 3 && same(map.edges))) add("warn", `${name(r.a)}·${name(r.b)}: 떨어뜨려야 하는데 둘 다 가까운 자리에 고정돼 있어요 → 고정이 우선이에요.`);
    });
    // 남녀 자리
    if (opt.followSeatGender !== false) {
      const m = students.filter((s) => s.gender !== "F").length, f = students.length - m;
      const cM = map.seats.filter((s) => s.g === "M").length, cF = map.seats.filter((s) => s.g === "F").length, cA = map.seats.length - cM - cF;
      if (m > cM + cA) add("warn", `남학생 ${m}명인데 남학생·자유석이 ${cM + cA}석이에요 → ${m - cM - cA}명은 여학생 자리에 앉아요.`);
      if (f > cF + cA) add("warn", `여학생 ${f}명인데 여학생·자유석이 ${cF + cA}석이에요 → ${f - cF - cA}명은 남학생 자리에 앉아요.`);
    }
    if (opt.pairRule === "mixed") {
      const m = students.filter((s) => s.gender !== "F").length, f = students.length - m;
      if (m !== f) add("info", `남 ${m}명·여 ${f}명이라 ${Math.abs(m - f)}명은 같은 성별 짝이 돼요.`);
    }
    return out;
  }

  /* ---------- 짝 순환: 모든 학생이 한 번씩 짝이 되는 순서 만들기 ----------
     all   : 모든 친구와 한 번씩 — 원형 대진(완전그래프의 1-인수분해), N명 → N-1회(홀수면 N회, 매회 1명은 혼자)
     mixed : 이성 친구와 한 번씩 — 순환 이동(라틴 방진), 많은 쪽 인원수만큼 회차, 남는 학생은 같은 성별끼리
     same  : 같은 성별 친구와 한 번씩 — 남·여 각각 원형 대진
     ‘함께 앉히기’ 짝은 매 회차 고정, ‘떨어뜨리기’ 짝은 같은 회차의 다른 짝과 바꿔 만나지 않게 함 */
  function roundRobin(students, mode, opt = {}) {
    const G = new Map(students.map((s) => [s.id, s.gender === "F" ? "F" : "M"]));
    const togPairs = [], inTog = new Set();
    (opt.together || []).forEach((r) => { if (G.has(r.a) && G.has(r.b) && !inTog.has(r.a) && !inTog.has(r.b)) { togPairs.push([r.a, r.b]); inTog.add(r.a); inTog.add(r.b); } });
    const pool = U.shuffle(students.map((s) => s.id).filter((id) => !inTog.has(id)));
    const sepSet = new Set((opt.separate || []).map((r) => U.pairKey(r.a, r.b)));
    const notes = [];
    const circle = (list) => {
      const p = list.slice(); if (p.length % 2) p.push(null);
      const N = p.length, R = [];
      if (N < 2) return [];
      for (let r = 0; r < N - 1; r++) {
        const pr = [[p[N - 1], p[r]]];
        for (let i = 1; i < N / 2; i++) pr.push([p[(r + i) % (N - 1)], p[(r - i + N - 1) % (N - 1)]]);
        R.push(pr);
      }
      return R;
    };
    let rounds = [];
    const B = pool.filter((id) => G.get(id) === "M"), F = pool.filter((id) => G.get(id) === "F");
    if (mode === "same") {
      const rb = circle(B), rg = circle(F), R = Math.max(rb.length, rg.length);
      for (let r = 0; r < R; r++) rounds.push([...(rb.length ? rb[r % rb.length] : B.map((id) => [id, null])), ...(rg.length ? rg[r % rg.length] : F.map((id) => [id, null]))]);
      if (rb.length && rg.length && rb.length !== rg.length) notes.push(`${rb.length < rg.length ? "남" : "여"}학생은 ${Math.min(rb.length, rg.length)}회차에 한 바퀴를 돌고, 남은 ${Math.abs(rb.length - rg.length)}회차는 처음 짝을 다시 만나요.`);
    } else if (mode === "mixed" && B.length && F.length) {
      const [S, L] = B.length <= F.length ? [B, F] : [F, B];
      const met = new Map();
      for (let t = 0; t < L.length; t++) {
        const pr = [], used = new Set();
        S.forEach((s, j) => { const l = L[(j + t) % L.length]; pr.push([s, l]); used.add(l); });
        const rest = U.shuffle(L.filter((l) => !used.has(l)));
        while (rest.length > 1) {
          const a = rest.shift(); let bi = 0, bc = Infinity;
          rest.forEach((b, k) => { const c = (met.get(U.pairKey(a, b)) || 0) * 10 + (sepSet.has(U.pairKey(a, b)) ? 100 : 0) + Math.random(); if (c < bc) { bc = c; bi = k; } });
          const b = rest.splice(bi, 1)[0]; met.set(U.pairKey(a, b), (met.get(U.pairKey(a, b)) || 0) + 1); pr.push([a, b]);
        }
        if (rest.length) pr.push([rest[0], null]);
        rounds.push(pr);
      }
      if (S.length !== L.length) notes.push(`${B.length > F.length ? "남" : "여"}학생이 ${L.length - S.length}명 더 많아, 매 회차 ${L.length - S.length}명은 같은 성별 친구와 앉아요.`);
    } else {
      if (mode === "mixed") notes.push("한쪽 성별만 있어 ‘모든 친구와 한 번씩’으로 계획했어요.");
      rounds = circle(pool);
    }
    // 떨어뜨리기 짝 수리: 같은 회차의 다른 짝과 상대를 바꿈
    const cnt = new Map();
    const bump = (a, b, d = 1) => { if (a && b) { const k = U.pairKey(a, b); cnt.set(k, (cnt.get(k) || 0) + d); } };
    rounds.forEach((pr) => pr.forEach(([a, b]) => bump(a, b)));
    const blocked = [];
    rounds.forEach((pr) => {
      for (let i = 0; i < pr.length; i++) {
        const [a, b] = pr[i]; if (!a || !b || !sepSet.has(U.pairKey(a, b))) continue;
        blocked.push([a, b]);
        let best = null;
        pr.forEach((q, j) => {
          if (j === i) return; const [c, d] = q;
          const cand = c && d ? [[[a, c], [b, d]], [[a, d], [b, c]]] : [[[a, c || d], [b, null]], [[b, c || d], [a, null]]];
          cand.forEach(([x, y]) => {
            if ([x, y].some(([u, v]) => u && v && sepSet.has(U.pairKey(u, v)))) return;
            let sc = [x, y].reduce((s, [u, v]) => s + (u && v ? (cnt.get(U.pairKey(u, v)) || 0) * 10 : 6), 0);
            if (mode === "mixed" && [x, y].some(([u, v]) => u && v && G.get(u) === G.get(v))) sc += 3;
            if (mode === "same" && [x, y].some(([u, v]) => u && v && G.get(u) !== G.get(v))) sc += 50;
            sc += Math.random();
            if (!best || sc < best.sc) best = { sc, j, x, y };
          });
        });
        bump(a, b, -1);
        if (best) { bump(pr[best.j][0], pr[best.j][1], -1); pr[i] = best.x; pr[best.j] = best.y; bump(...best.x); bump(...best.y); }
        else { pr[i] = [a, null]; pr.push([b, null]); }
      }
    });
    togPairs.forEach((p) => rounds.forEach((pr) => pr.push(p.slice())));
    // 결과 통계: 만나야 할 짝 중 실제로 만난 비율
    const ideal = [];
    const addAll = (list) => { for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) ideal.push(U.pairKey(list[i], list[j])); };
    if (mode === "same") { addAll(B); addAll(F); }
    else if (mode === "mixed" && B.length && F.length) B.forEach((b) => F.forEach((f) => ideal.push(U.pairKey(b, f))));
    else addAll(pool);
    const idealOk = ideal.filter((k) => !sepSet.has(k));
    const final = new Map(); const alone = new Map();
    rounds.forEach((pr) => pr.forEach(([a, b]) => { if (a && b) { const k = U.pairKey(a, b); final.set(k, (final.get(k) || 0) + 1); } else if (a || b) alone.set(a || b, (alone.get(a || b) || 0) + 1); }));
    let repeats = 0; final.forEach((v, k) => { if (v > 1 && !togPairs.some(([x, y]) => U.pairKey(x, y) === k)) repeats += v - 1; });
    const stats = { rounds: rounds.length, ideal: idealOk.length, met: idealOk.filter((k) => final.get(k)).length, repeats, blocked: blocked.length, alone: Math.max(0, ...Array.from(alone.values()), 0), together: togPairs.length };
    return { rounds: rounds.map((pr) => pr.map(([a, b]) => (a && b ? [a, b] : [a || b])).filter((p) => p[0])), notes, stats };
  }

  /* 짝 순환 회차별 자리 배치: 짝은 그대로 두고(함께 앉히기), 자리는 앞뒤·좌우·같은 자리를 고려해 돌아가며 */
  async function rotation(map, students, rounds, baseOpt, locked, onProgress) {
    const out = [], recs = (baseOpt.records || []).slice();
    for (let r = 0; r < rounds.length; r++) {
      if (locked && locked[r]) { out[r] = locked[r]; recs.push({ map, assign: locked[r], w: 1 }); continue; }
      const pairs = rounds[r].filter((p) => p.length === 2);
      const opt = Object.assign({}, baseOpt, {
        together: pairs.map(([a, b]) => ({ a, b })), pairsFirst: pairs, avoidPrevPair: false, pairRule: "any",
        records: recs.slice(-12), restarts: 2,
      });
      out[r] = solve(map, students, opt).assign;
      recs.push({ map, assign: out[r], w: 1 });
      onProgress && onProgress((r + 1) / rounds.length);
      await U.tick();
    }
    return out;
  }

  /* ---------- 연간(다개월) 공평 계획 ----------
     1단계: 월 순서대로 앞선 달 전체를 이력으로 넣어 최적화(이전 짝·자리·구역 회피)
     2단계: 양방향 정제 — 각 달을 '나머지 모든 달'을 이력으로 두고 다시 최적화해 전체 균형을 개선 */
  async function plan(map, students, baseOpt, months, lockedItems, onProgress) {
    const res = {};
    months.forEach((m) => { if (lockedItems[m]) res[m] = lockedItems[m]; });
    const free = months.filter((m) => !lockedItems[m]);
    const total = free.length * 2 || 1; let done = 0;
    const recsFor = (m, onlyBefore) => {
      const r = (baseOpt.records || []).slice();
      months.forEach((k) => {
        if (k === m || !res[k]) return;
        if (onlyBefore && months.indexOf(k) > months.indexOf(m) && !lockedItems[k]) return;
        r.push({ map, assign: res[k], w: 1 });
      });
      return r;
    };
    for (const m of free) {
      res[m] = solve(map, students, Object.assign({}, baseOpt, { records: recsFor(m, true), restarts: 3 })).assign;
      onProgress && onProgress(++done / total, m);
      await U.tick();
    }
    for (let pass = 0; pass < 1; pass++) {
      for (const m of free) {
        res[m] = solve(map, students, Object.assign({}, baseOpt, { records: recsFor(m, false), init: res[m], restarts: 2 })).assign;
        onProgress && onProgress(++done / total, m);
        await U.tick();
      }
    }
    return res;
  }

  /* 계획 공평성 리포트 */
  function planReport(map, students, months, items, baseRecords = [], rules = {}) {
    const togKeys = new Set((rules.together || []).map((r) => U.pairKey(r.a, r.b)));
    const pinned = new Set([...(rules.fixed || []).map((r) => r.sid), ...(rules.zones || []).map((r) => r.sid)]);
    const togIds = new Set((rules.together || []).flatMap((r) => [r.a, r.b]));
    const ids = students.map((s) => s.id);
    const per = {}; ids.forEach((id) => (per[id] = { partners: new Map(), bands: [0, 0, 0], sides: [0, 0, 0], seats: new Map(), groupMates: new Map() }));
    const pairCount = new Map(); const groupCount = new Map();
    const prevPairs = new Set();
    baseRecords.forEach((rec) => (rec.map.pairs || []).forEach((p) => {
      for (let a = 0; a < p.length; a++) for (let b = a + 1; b < p.length; b++) {
        const x = rec.assign[rec.map.seats[p[a]].key], y = rec.assign[rec.map.seats[p[b]].key];
        if (x && y) prevPairs.add(U.pairKey(x, y));
      }
    }));
    let prevRepeat = 0;
    months.forEach((m) => {
      const as = items[m] && items[m].assign; if (!as) return;
      const sid = (i) => as[map.seats[i].key];
      (map.pairs || []).forEach((p) => {
        for (let a = 0; a < p.length; a++) for (let b = a + 1; b < p.length; b++) {
          const x = sid(p[a]), y = sid(p[b]); if (!x || !y || !per[x] || !per[y]) continue;
          const k = U.pairKey(x, y); pairCount.set(k, (pairCount.get(k) || 0) + 1);
          if (prevPairs.has(k)) prevRepeat++;
          per[x].partners.set(y, (per[x].partners.get(y) || 0) + 1);
          per[y].partners.set(x, (per[y].partners.get(x) || 0) + 1);
        }
      });
      (map.groups || []).forEach((g) => {
        for (let a = 0; a < g.length; a++) for (let b = a + 1; b < g.length; b++) {
          const x = sid(g[a]), y = sid(g[b]); if (!x || !y || !per[x] || !per[y]) continue;
          const k = U.pairKey(x, y); groupCount.set(k, (groupCount.get(k) || 0) + 1);
        }
      });
      map.seats.forEach((s, i) => {
        const x = sid(i); if (!x || !per[x]) return;
        per[x].bands[s.band]++; per[x].sides[s.side]++;
        per[x].seats.set(s.key, (per[x].seats.get(s.key) || 0) + 1);
      });
    });
    // 함께 앉히기·고정·구역 학생은 의도된 반복이므로 공평성 지표에서 제외
    let repeatPairs = 0; pairCount.forEach((v, k) => { if (v > 1 && !togKeys.has(k)) repeatPairs += v - 1; });
    let maxGroup = 0; groupCount.forEach((v, k) => { if (!togKeys.has(k)) maxGroup = Math.max(maxGroup, v); });
    // 구역별 기대 횟수(좌석 비율) 대비 치우침
    const bandOcc = [0, 0, 0];
    months.forEach((m) => { const as = items[m] && items[m].assign; if (as) map.seats.forEach((s) => { if (as[s.key] && per[as[s.key]]) bandOcc[s.band]++; }); });
    const expect = bandOcc.map((b) => b / Math.max(1, ids.length));
    let sameSeat = 0; const rows = [];
    ids.forEach((id) => {
      const p = per[id];
      if (!pinned.has(id)) p.seats.forEach((v) => { if (v > 1) sameSeat += v - 1; });
      const bandDev = Math.max(...p.bands.map((v, i) => Math.abs(v - expect[i])));
      rows.push({ id, unique: p.partners.size, partners: p.partners, bands: p.bands, sides: p.sides, bandDev, pinned: pinned.has(id) || togIds.has(id), repeats: Array.from(p.partners.values()).filter((v) => v > 1).length });
    });
    const fair = rows.filter((r) => !r.pinned);
    const uniq = fair.map((r) => r.unique);
    const avgSpread = fair.length ? U.sum(fair.map((r) => r.bandDev)) / fair.length : 0;
    // 공평성 점수 (100점 만점)
    const score = Math.max(0, Math.round(100 - repeatPairs * 6 - prevRepeat * 3 - sameSeat * 1.5 - Math.max(0, avgSpread - 0.7) * 15));
    return { rows, repeatPairs, prevRepeat, sameSeat, maxGroup, minUnique: uniq.length ? Math.min(...uniq) : 0, avgUnique: uniq.length ? U.sum(uniq) / uniq.length : 0, avgSpread, score, pairCount, expect };
  }

  /* ---------- 팀(모둠) 편성 ---------- */
  function teamSizes(n, mode, size, count) {
    const K = mode === "count" ? Math.max(1, Math.min(n || 1, count)) : Math.max(1, Math.ceil(n / Math.max(1, size)));
    const base = Math.floor(n / K), extra = n % K;
    return U.range(K).map((i) => base + (i < extra ? 1 : 0));
  }
  function makeTeams(students, sizes, opt = {}) {
    const n = students.length, K = sizes.length;
    const idx = new Map(students.map((s, i) => [s.id, i]));
    const G = students.map((s) => (s.gender === "F" ? 2 : 1)), L = students.map((s) => (s.leader ? 1 : 0));
    const sep = new Uint8Array(n * n), prev = new Float32Array(n * n);
    (opt.separate || []).forEach((r) => { const a = idx.get(r.a), b = idx.get(r.b); if (a != null && b != null) sep[a * n + b] = sep[b * n + a] = 1; });
    const tog = []; (opt.together || []).forEach((r) => { const a = idx.get(r.a), b = idx.get(r.b); if (a != null && b != null) tog.push([a, b]); });
    (opt.prevTeams || []).forEach((list) => {
      const xs = list.map((id) => idx.get(id)).filter((x) => x != null);
      for (let a = 0; a < xs.length; a++) for (let b = a + 1; b < xs.length; b++) { prev[xs[a] * n + xs[b]] += 1; prev[xs[b] * n + xs[a]] += 1; }
    });
    const leaders = U.sum(L), mRatio = G.filter((g) => g === 1).length / Math.max(1, n);
    const tL = leaders / K;
    const team = new Int16Array(n);
    const order = U.shuffle(U.range(n));
    // 리더를 먼저 고르게 배분
    order.sort((a, b) => (opt.leaderSpread ? L[b] - L[a] : 0));
    let p = 0; const members = sizes.map(() => []);
    const slots = []; sizes.forEach((sz, t) => { for (let k = 0; k < sz; k++) slots.push(t); });
    // 라운드로빈 슬롯
    const rr = []; const mx = Math.max(...sizes);
    for (let k = 0; k < mx; k++) for (let t = 0; t < K; t++) if (k < sizes[t]) rr.push(t);
    order.forEach((x) => { const t = rr[p++]; team[x] = t; members[t].push(x); });
    const teamCost = (t) => {
      const ms = members[t]; let c = 0, lc = 0, m = 0;
      for (let a = 0; a < ms.length; a++) {
        const x = ms[a]; lc += L[x]; if (G[x] === 1) m++;
        for (let b = a + 1; b < ms.length; b++) {
          const k = x * n + ms[b];
          if (opt.useRules !== false && sep[k]) c += HARD;
          if (opt.avoidPrev) c += 300 * prev[k];
        }
      }
      if (opt.leaderSpread) c += W.lead * (lc - tL) * (lc - tL);
      if (opt.genderBalance) { const tm = ms.length * mRatio; c += 160 * (m - tm) * (m - tm); }
      return c;
    };
    const togC = () => (opt.useRules === false ? 0 : tog.reduce((c, [a, b]) => c + (team[a] === team[b] ? 0 : W.together), 0));
    let tc = members.map((_, t) => teamCost(t));
    let cost = U.sum(tc) + togC();
    let best = cost, bestTeam = team.slice();
    const iters = 6000 + n * 400; let T = 2000; const cool = Math.pow(1 / 2000, 1 / iters);
    for (let it = 0; it < iters && n > 1 && K > 1; it++, T *= cool) {
      const x = (Math.random() * n) | 0, y = (Math.random() * n) | 0;
      const tx = team[x], ty = team[y]; if (tx === ty) continue;
      const before = tc[tx] + tc[ty] + (tog.length ? togC() : 0);
      members[tx][members[tx].indexOf(x)] = y; members[ty][members[ty].indexOf(y)] = x; team[x] = ty; team[y] = tx;
      const ax = teamCost(tx), ay = teamCost(ty);
      const after = ax + ay + (tog.length ? togC() : 0);
      const d = after - before;
      if (d <= 0 || Math.random() < Math.exp(-d / T)) {
        tc[tx] = ax; tc[ty] = ay; cost += d;
        if (cost < best) { best = cost; bestTeam = team.slice(); }
      } else {
        members[tx][members[tx].indexOf(y)] = x; members[ty][members[ty].indexOf(x)] = y; team[x] = tx; team[y] = ty;
      }
    }
    const out = sizes.map(() => []);
    bestTeam.forEach((t, x) => out[t].push(students[x].id));
    return out;
  }

  /* ---------- 역할 배정 (헝가리안 알고리즘으로 공평 최소비용 매칭) ---------- */
  function hungarian(a) {
    const n = a.length, INF = 1e18;
    const u = new Float64Array(n + 1), v = new Float64Array(n + 1), p = new Int32Array(n + 1), way = new Int32Array(n + 1);
    for (let i = 1; i <= n; i++) {
      p[0] = i; let j0 = 0;
      const minv = new Float64Array(n + 1).fill(INF), used = new Uint8Array(n + 1);
      do {
        used[j0] = 1; const i0 = p[j0]; let delta = INF, j1 = 0;
        for (let j = 1; j <= n; j++) if (!used[j]) {
          const cur = a[i0 - 1][j - 1] - u[i0] - v[j];
          if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
          if (minv[j] < delta) { delta = minv[j]; j1 = j; }
        }
        for (let j = 0; j <= n; j++) { if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta; }
        j0 = j1;
      } while (p[j0] !== 0);
      do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
    }
    const res = new Int32Array(n); for (let j = 1; j <= n; j++) if (p[j]) res[p[j] - 1] = j - 1;
    return res;
  }
  // hist: { [sid]: { had: {roleId: count}, last: roleId|null, none: count } }
  function assignRoles(students, roles, hist = {}, opt = {}) {
    const slots = []; roles.forEach((r) => { for (let k = 0; k < (r.count || 0); k++) slots.push({ rid: r.id, k }); });
    const n = students.length, m = slots.length, N = Math.max(n, m);
    if (!N) return {};
    const cost = [];
    for (let i = 0; i < N; i++) {
      const row = new Array(N);
      const h = i < n ? hist[students[i].id] || { had: {}, last: null, none: 0 } : null;
      for (let j = 0; j < N; j++) {
        if (i >= n) row[j] = j < m ? (slots[j].k === 0 ? 5000 : 0) : 0;
        else if (j >= m) row[j] = 1000 * (h.none || 0) + Math.random() * 60;
        else {
          const rid = slots[j].rid;
          row[j] = (opt.avoidRepeat === false ? 0 : 1200 * ((h.had && h.had[rid]) || 0)) + (h.last === rid ? 3000 : 0) + 1000 * (h.total || 0) + Math.random() * 100;
        }
      }
      cost.push(row);
    }
    const res = hungarian(cost);
    const out = {}; roles.forEach((r) => (out[r.id] = []));
    for (let i = 0; i < n; i++) { const j = res[i]; if (j < m) out[slots[j].rid].push(students[i].id); }
    return out;
  }
  function roleHistory(assignList) {
    const hist = {};
    assignList.forEach((as) => {
      Object.entries(as || {}).forEach(([rid, ids]) => ids.forEach((id) => {
        const h = hist[id] || (hist[id] = { had: {}, last: null, none: 0, total: 0 });
        h.had[rid] = (h.had[rid] || 0) + 1; h.total++;
      }));
      Object.keys(hist).forEach((id) => { hist[id].last = null; });
      Object.entries(as || {}).forEach(([rid, ids]) => ids.forEach((id) => (hist[id].last = rid)));
    });
    return hist;
  }
  function planRoles(students, roles, months, opt = {}) {
    const out = {}; const done = [];
    months.forEach((m) => {
      const hist = roleHistory(done);
      // '역할 없음' 횟수 계산
      students.forEach((s) => {
        const h = hist[s.id] || (hist[s.id] = { had: {}, last: null, none: 0, total: 0 });
        h.none = done.length - (h.total || 0);
      });
      const as = (opt.locked && opt.locked[m]) || assignRoles(students, roles, hist, opt);
      out[m] = as; done.push(as);
    });
    return out;
  }

  /* ---------- 버스 인원 분배 ---------- */
  function splitByCapacity(n, caps) {
    const totalCap = U.sum(caps) || 1;
    const raw = caps.map((c) => (n * c) / totalCap);
    const sizes = raw.map((r, i) => Math.min(caps[i], Math.floor(r)));
    let left = n - U.sum(sizes);
    const order = raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0]);
    while (left > 0) {
      let moved = false;
      for (const [, i] of order) { if (left > 0 && sizes[i] < caps[i]) { sizes[i]++; left--; moved = true; } }
      if (!moved) break;
    }
    return sizes;
  }

  window.Engine = { solve, evaluateAssign, precheck, weights, SOFT, DEFAULT_PRIORITY, HARD_DEFAULT, roundRobin, rotation, plan, planReport, teamSizes, makeTeams, assignRoles, planRoles, roleHistory, splitByCapacity, hungarian, W };
})();
