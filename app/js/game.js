/* 자리 뽑기 게임 — 이름 공이 핀볼 판을 튕기며 떨어져 자기 자리로 쏙!
   자리는 배치 엔진이 먼저 정하고(고정·앞자리·떨어뜨리기 등 모든 조건 반영), 공은 그 자리로 '자연스럽게' 떨어지도록 유도됩니다. */
(function () {
  const { esc } = U;
  const FONT = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  const COL = { M: ["#7db3ff", "#2f6fe0"], F: ["#ff9cc4", "#e0437f"] };
  let G = null;

  /* ---------- 소리 (WebAudio, 아주 작게) ---------- */
  const Snd = {
    ctx: null, on: true, last: 0,
    init() { if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; } } },
    tone(f, t = 0.06, v = 0.03, type = "triangle", delay = 0) {
      if (!this.on || !this.ctx) return;
      const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t0 = c.currentTime + delay;
      o.type = type; o.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + t);
      o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + t + 0.02);
    },
    blip() { const n = performance.now(); if (n - this.last < 45) return; this.last = n; this.tone(520 + Math.random() * 520, 0.05, 0.022); },
    boing() { this.tone(180, 0.18, 0.05, "sine"); this.tone(360, 0.12, 0.03, "sine", 0.03); },
    land() { this.tone(660, 0.08, 0.04); this.tone(990, 0.12, 0.035, "triangle", 0.07); },
    fanfare() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.25, 0.05, "triangle", i * 0.12)); },
  };

  /* ---------- 배치(정답) 만들기 ---------- */
  function draw(c) {
    const st = Room.stuList(c), map = SM.roomMap(c.layout);
    const res = Engine.solve(map, st, Room.opts(c));
    return { assign: res.assign, order: U.shuffle(Object.keys(res.assign)) };
  }

  /* ---------- 화면 배치 계산 ---------- */
  function geom() {
    const g = G, W = window.innerWidth, H = window.innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    g.W = W; g.H = H; g.canvas.width = W * dpr; g.canvas.height = H * dpr; g.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const L = g.layout, cols = L.segs * L.per, aisles = L.segs - 1;
    const aisleW = Math.max(14, Math.min(40, W * 0.025)), gap = 5;
    let areaW = Math.min(W - 40, cols * 120 + aisles * aisleW);
    let cw = (areaW - aisles * aisleW - (cols - aisles - 1) * gap) / cols;
    let ch = Math.max(26, Math.min(54, cw * 0.48));
    const rowGap = Math.max(6, ch * 0.22), boardH = 24;
    let areaH = L.rows * (ch + rowGap) + boardH + 26;
    if (areaH > H * 0.44) { ch = Math.max(22, (H * 0.44 - boardH - 26) / L.rows - rowGap); areaH = L.rows * (ch + rowGap) + boardH + 26; }
    areaW = cols * cw + aisles * aisleW + (cols - aisles - 1) * gap;
    const ax = (W - areaW) / 2, ay = H - areaH - 14;
    g.area = { x: ax - 16, y: ay - 8, w: areaW + 32, h: areaH + 4, boardY: ay };
    g.seatPos = {};
    for (let r = 0; r < L.rows; r++) for (let sg = 0; sg < L.segs; sg++) for (let p = 0; p < L.per; p++) {
      const col = sg * L.per + p, key = r + "-" + col;
      if (g.map.at[key] == null) continue;
      const x = ax + col * (cw + gap) + sg * (aisleW - gap), y = ay + boardH + 14 + r * (ch + rowGap);
      g.seatPos[key] = { x, y, w: cw, h: ch, cx: x + cw / 2, cy: y + ch / 2 };
    }
    g.r = Math.max(15, Math.min(25, Math.min(W, 1400) / 52));
    g.fieldTop = 74; g.fieldBottom = g.area.y - 14;
    // 핀(페그)과 범퍼
    const sx = Math.max(52, Math.min(86, W / 15)), sy = sx * 0.82;
    g.pegs = []; g.bumpers = [];
    const fw = g.fieldBottom - g.fieldTop;
    const bumpN = W > 900 ? 4 : 2;
    for (let i = 0; i < bumpN; i++) g.bumpers.push({ x: W * (0.2 + (0.6 * (i + 0.5)) / bumpN), y: g.fieldTop + fw * (i % 2 ? 0.42 : 0.3), R: Math.max(20, sx * 0.36), flash: 0 });
    let row = 0;
    for (let y = g.fieldTop + sy * 1.1; y < g.fieldBottom - sy * 0.6; y += sy, row++) {
      for (let x = 34 + (row % 2 ? sx / 2 : 0); x < W - 30; x += sx) {
        if (g.bumpers.some((b) => Math.hypot(b.x - x, b.y - y) < b.R + g.r * 2 + 8)) continue;
        g.pegs.push({ x, y, glow: 0 });
      }
    }
    g.balls.forEach((b) => { const s = g.seatPos[b.key]; if (s) b.tx = s.cx; });
  }

  /* ---------- 공 ---------- */
  function spawn() {
    const g = G; if (g.next >= g.order.length) return;
    const key = g.order[g.next++], sid = g.assign[key], st = g.byId.get(sid), s = g.seatPos[key];
    if (!st || !s) return;
    g.balls.push({ key, sid, name: st.name, gender: st.gender === "F" ? "F" : "M", x: g.W * (0.3 + Math.random() * 0.4), y: g.fieldTop + g.r + 4, vx: (Math.random() - 0.5) * 260, vy: 40, tx: s.cx, state: "fall", age: 0, rot: 0 });
  }
  function step(dt) {
    const g = G, grav = 1500 * g.speed * g.speed, falling = g.balls.filter((b) => b.state === "fall");
    for (const b of falling) {
      b.age += dt;
      const prog = U.clamp((b.y - g.fieldTop) / (g.fieldBottom - g.fieldTop), 0, 1);
      b.vy += grav * dt;
      b.vx += ((b.tx - b.x) * 26 * prog * prog - b.vx * 3.2 * prog) * dt;
      b.vx = U.clamp(b.vx, -950, 950); b.vy = Math.min(b.vy, 1500 * g.speed);
      b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vx * dt * 0.01;
      if (b.x < g.r + 8) { b.x = g.r + 8; b.vx = Math.abs(b.vx) * 0.6; }
      if (b.x > g.W - g.r - 8) { b.x = g.W - g.r - 8; b.vx = -Math.abs(b.vx) * 0.6; }
      for (const p of g.pegs) {
        const dx = b.x - p.x, dy = b.y - p.y, rr = g.r + 5;
        if (Math.abs(dx) > rr || Math.abs(dy) > rr) continue;
        const d = Math.hypot(dx, dy); if (d >= rr || d === 0) continue;
        const nx = dx / d, ny = dy / d; b.x = p.x + nx * rr; b.y = p.y + ny * rr;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) { b.vx -= 1.55 * vn * nx; b.vy -= 1.55 * vn * ny; b.vx += (Math.random() - 0.5) * 90; p.glow = 1; Snd.blip(); }
      }
      for (const q of g.bumpers) {
        const dx = b.x - q.x, dy = b.y - q.y, rr = g.r + q.R, d = Math.hypot(dx, dy);
        if (d >= rr || d === 0) continue;
        const nx = dx / d, ny = dy / d; b.x = q.x + nx * rr; b.y = q.y + ny * rr;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) { b.vx -= 2.2 * vn * nx; b.vy -= 2.2 * vn * ny; b.vx += nx * 260; b.vy += ny * 260; q.flash = 1; Snd.boing(); }
      }
      if (b.y > g.fieldBottom - g.r || b.age > 7) { b.state = "fly"; b.t = 0; b.fx = b.x; b.fy = b.y; }
    }
    // 공끼리 부딪힘
    for (let i = 0; i < falling.length; i++) for (let j = i + 1; j < falling.length; j++) {
      const a = falling[i], b = falling[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), rr = g.r * 2;
      if (d >= rr || d === 0) continue;
      const nx = dx / d, ny = dy / d, o = (rr - d) / 2;
      a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rv < 0) { const imp = -0.9 * rv; a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny; }
    }
    // 자리로 날아 들어가기
    const flyT = 0.6 / g.speed;
    for (const b of g.balls) {
      if (b.state !== "fly") continue;
      b.t += dt / flyT;
      const s = g.seatPos[b.key]; if (!s) { b.state = "landed"; continue; }
      if (b.t >= 1) { b.state = "landed"; g.landed.set(b.key, b.sid); g.pulse.set(b.key, 1); burst(s.cx, s.cy, b.gender); Snd.land(); updateCount(); continue; }
      const t = b.t, e = 1 - Math.pow(1 - t, 3);
      const cx = (b.fx + s.cx) / 2, cy = Math.min(b.fy, s.cy) - 60;
      b.x = (1 - e) * (1 - e) * b.fx + 2 * (1 - e) * e * cx + e * e * s.cx;
      b.y = (1 - e) * (1 - e) * b.fy + 2 * (1 - e) * e * cy + e * e * s.cy;
    }
    g.balls = g.balls.filter((b) => b.state !== "landed");
    g.pegs.forEach((p) => (p.glow = Math.max(0, p.glow - dt * 3)));
    g.bumpers.forEach((q) => (q.flash = Math.max(0, q.flash - dt * 3)));
    g.pulse.forEach((v, k) => (v - dt * 1.5 <= 0 ? g.pulse.delete(k) : g.pulse.set(k, v - dt * 1.5)));
    g.parts = g.parts.filter((p) => (p.life -= dt) > 0);
    g.parts.forEach((p) => { p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; });
  }
  function burst(x, y, gender, n = 14) {
    const cols = gender === "F" ? ["#ff9cc4", "#ffd1e3", "#fff"] : gender === "M" ? ["#7db3ff", "#cfe2ff", "#fff"] : ["#ffd166", "#7db3ff", "#ff9cc4", "#8affc1", "#fff"];
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = 150 + Math.random() * 380; G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 220, life: 0.6 + Math.random() * 0.6, c: U.pick(cols), s: 2 + Math.random() * 3 }); }
  }

  /* ---------- 그리기 ---------- */
  function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function render() {
    const g = G, ctx = g.ctx, W = g.W, H = g.H;
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#151a45"); bg.addColorStop(0.6, "#22195a"); bg.addColorStop(1, "#120f2e");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // 별빛
    ctx.fillStyle = "rgba(255,255,255,.06)"; g.stars.forEach((s) => { ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 7); ctx.fill(); });
    // 판 테두리
    ctx.strokeStyle = "rgba(160,150,255,.35)"; ctx.lineWidth = 2; rrect(ctx, 8, g.fieldTop - 6, W - 16, g.fieldBottom - g.fieldTop + 10, 18); ctx.stroke();
    // 페그
    for (const p of g.pegs) {
      ctx.fillStyle = `rgba(140,200,255,${0.12 + p.glow * 0.5})`; ctx.beginPath(); ctx.arc(p.x, p.y, 9 + p.glow * 6, 0, 7); ctx.fill();
      ctx.fillStyle = p.glow > 0.1 ? "#fff" : "#bfe0ff"; ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, 7); ctx.fill();
    }
    for (const q of g.bumpers) {
      const R = q.R * (1 + q.flash * 0.18);
      const gr = ctx.createRadialGradient(q.x - R * 0.3, q.y - R * 0.3, R * 0.2, q.x, q.y, R);
      gr.addColorStop(0, "#fff3b0"); gr.addColorStop(0.5, q.flash > 0.1 ? "#ffd166" : "#ff9f43"); gr.addColorStop(1, "#d9480f");
      ctx.fillStyle = `rgba(255,190,90,${0.15 + q.flash * 0.35})`; ctx.beginPath(); ctx.arc(q.x, q.y, R + 10, 0, 7); ctx.fill();
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(q.x, q.y, R, 0, 7); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.font = `800 ${Math.round(R * 0.55)}px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("★", q.x, q.y + 1);
    }
    // 자리 영역
    const a = g.area;
    ctx.fillStyle = "rgba(255,255,255,.06)"; rrect(ctx, a.x, a.y, a.w, a.h, 16); ctx.fill();
    ctx.fillStyle = "#2e5e4e"; const bw = Math.min(360, a.w * 0.5); rrect(ctx, W / 2 - bw / 2, a.boardY, bw, 22, 6); ctx.fill();
    ctx.fillStyle = "#d9efe5"; ctx.font = `700 12px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("칠   판", W / 2, a.boardY + 11);
    for (const key in g.seatPos) {
      const s = g.seatPos[key], sid = g.landed.get(key), pul = g.pulse.get(key) || 0;
      if (sid) {
        const st = g.byId.get(sid), c = COL[st && st.gender === "F" ? "F" : "M"];
        if (pul) { ctx.fillStyle = `rgba(255,255,255,${pul * 0.35})`; rrect(ctx, s.x - pul * 8, s.y - pul * 8, s.w + pul * 16, s.h + pul * 16, 12); ctx.fill(); }
        const gr = ctx.createLinearGradient(0, s.y, 0, s.y + s.h); gr.addColorStop(0, c[0]); gr.addColorStop(1, c[1]);
        ctx.fillStyle = gr; rrect(ctx, s.x, s.y, s.w, s.h, 9); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = `800 ${Math.round(Math.min(s.h * 0.42, s.w / 3.4))}px ${FONT}`; ctx.fillText(st ? st.name : "", s.cx, s.cy + 1);
      } else {
        ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5; rrect(ctx, s.x + 1, s.y + 1, s.w - 2, s.h - 2, 9); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    // 공
    for (const b of g.balls) {
      const c = COL[b.gender], r = b.state === "fly" ? g.r * (1 - 0.25 * b.t) : g.r;
      ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.arc(b.x + 3, b.y + 5, r, 0, 7); ctx.fill();
      const gr = ctx.createRadialGradient(b.x - r * 0.35, b.y - r * 0.4, r * 0.15, b.x, b.y, r);
      gr.addColorStop(0, "#fff"); gr.addColorStop(0.25, c[0]); gr.addColorStop(1, c[1]);
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = `800 ${Math.round(r * (b.name.length > 3 ? 0.5 : 0.62))}px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 3; ctx.fillText(b.name, b.x, b.y + 1); ctx.shadowBlur = 0;
    }
    for (const p of g.parts) { ctx.globalAlpha = Math.min(1, p.life * 1.6); ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, p.s, p.s); }
    ctx.globalAlpha = 1;
  }
  function loop(t) {
    const g = G; if (!g) return;
    const dt = Math.min(0.05, (t - (g.lastT || t)) / 1000); g.lastT = t;
    if (g.phase === "play") {
      g.spawnT -= dt;
      if (g.spawnT <= 0 && g.next < g.order.length) { spawn(); g.spawnT = 0.62 / g.speed; }
      const sub = 4; for (let i = 0; i < sub; i++) step(dt / sub);
      if (g.next >= g.order.length && !g.balls.length) finish();
    } else step(dt);
    render();
    g.raf = requestAnimationFrame(loop);
  }

  /* ---------- 진행 ---------- */
  const $ = (q) => G.el.querySelector(q);
  function updateCount() { $("#g-count").textContent = `${G.landed.size} / ${G.order.length}명`; }
  function start(redraw) {
    const g = G; Snd.init();
    if (redraw) { const d = draw(g.c); g.assign = d.assign; g.order = d.order; }
    g.landed = new Map(); g.balls = []; g.next = 0; g.spawnT = 0; g.phase = "play"; g.pulse = new Map();
    $("#g-center").hidden = true; $("#g-apply").hidden = true; $("#g-start").textContent = "↻ 다시 뽑기"; $("#g-skip").hidden = false;
    updateCount();
  }
  function finish() {
    const g = G; if (g.phase === "done") return;
    g.phase = "done"; $("#g-apply").hidden = false; $("#g-skip").hidden = true;
    for (let i = 0; i < 5; i++) burst(g.W * (0.15 + Math.random() * 0.7), g.H * (0.2 + Math.random() * 0.3), "", 30);
    Snd.fanfare();
  }
  function skip() {
    const g = G; if (g.phase !== "play") return;
    g.balls = []; g.order.slice(g.next).forEach((k) => {});
    g.order.forEach((k, i) => { if (!g.landed.has(k)) { g.landed.set(k, g.assign[k]); g.pulse.set(k, 1 - Math.min(0.9, i * 0.02)); } });
    g.next = g.order.length; updateCount(); finish();
  }
  function apply() {
    const g = G, c = g.c;
    c.room.cur = { assign: U.clone(g.assign), layout: SM.snapshot(c.layout), at: Date.now(), label: `${new Date().getMonth() + 1}월 자리 (자리 뽑기)` };
    Store.commit(); close(); UI.go("room"); UI.toast("자리 뽑기 결과를 교실 자리에 넣었어요");
  }
  function close() {
    const g = G; if (!g) return;
    cancelAnimationFrame(g.raf); window.removeEventListener("resize", g.onResize); document.removeEventListener("keydown", g.onKey);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    g.el.remove(); document.body.style.overflow = ""; G = null;
  }
  function toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (G.el.requestFullscreen) G.el.requestFullscreen().catch(() => {});
  }

  window.Game = {
    open(c) {
      const st = Room.stuList(c), map = SM.roomMap(c.layout);
      if (!st.length) return UI.toast("학생 명단을 먼저 입력해 주세요", "err");
      if (st.length > map.seats.length) return UI.toast("자리보다 학생이 많아요. 교실 설계에서 자리를 늘려 주세요.", "err");
      let d; try { d = draw(c); } catch (e) { return UI.toast(e.message, "err"); }
      const el = document.createElement("div"); el.className = "game";
      el.innerHTML = `<canvas></canvas>
        <div class="game-bar">
          <div class="gb-title">${U.logo()}<b>${esc(c.name)} 자리 뽑기</b><span id="g-count"></span></div>
          <div class="gb-actions">
            <div class="seg dark" id="g-speed"><button class="on" data-s="1">보통</button><button data-s="1.6">빠르게</button></div>
            <button class="gbtn" id="g-sound" title="소리">🔊</button>
            <button class="gbtn" id="g-full" title="전체 화면">⛶</button>
            <button class="gbtn" id="g-skip" hidden>⏩ 한 번에</button>
            <button class="gbtn primary" id="g-start">▶ 시작</button>
            <button class="gbtn ok" id="g-apply" hidden>✔ 이 자리로 확정</button>
            <button class="gbtn" id="g-close" title="닫기">✕</button>
          </div>
        </div>
        <div class="game-center" id="g-center"><div class="gc-card"><div class="gc-emoji">🎯</div><h2>자리 뽑기</h2><p>이름 공이 핀볼 판을 튕기며 떨어져<br>자기 자리에 쏙 들어가요!</p><p class="gc-sub">${st.length}명 · 마음에 들 때까지 다시 뽑을 수 있어요</p><button class="gbtn primary big" id="g-start2">▶ 시작하기</button></div></div>`;
      document.body.appendChild(el); document.body.style.overflow = "hidden";
      const canvas = el.querySelector("canvas");
      G = { c, el, canvas, ctx: canvas.getContext("2d"), layout: c.layout, map, byId: Room.byId(c), assign: d.assign, order: d.order,
        balls: [], landed: new Map(), pulse: new Map(), parts: [], next: 0, spawnT: 0, phase: "ready", speed: 1,
        stars: Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.6 + 0.3 })) };
      G.onResize = () => geom();
      G.onKey = (e) => { if (e.code === "Space" && !e.target.closest("input,textarea")) { e.preventDefault(); start(G.phase !== "ready"); } };
      window.addEventListener("resize", G.onResize); document.addEventListener("keydown", G.onKey);
      geom();
      $("#g-start").onclick = () => start(G.phase !== "ready");
      $("#g-start2").onclick = () => start(false);
      $("#g-skip").onclick = skip;
      $("#g-apply").onclick = apply;
      $("#g-close").onclick = close;
      $("#g-full").onclick = toggleFull;
      $("#g-sound").onclick = (e) => { Snd.on = !Snd.on; e.currentTarget.textContent = Snd.on ? "🔊" : "🔇"; };
      el.querySelectorAll("#g-speed button").forEach((b) => (b.onclick = () => { el.querySelectorAll("#g-speed button").forEach((x) => x.classList.toggle("on", x === b)); G.speed = Number(b.dataset.s); }));
      if (document.fonts && document.fonts.load) document.fonts.load(`800 16px "Pretendard Variable"`).catch(() => {});
      if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
      G.raf = requestAnimationFrame(loop);
    },
    close,
  };
})();
