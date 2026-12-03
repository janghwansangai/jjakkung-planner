/* 영상 녹화용 화면 덧씌우기 (앱 코드는 건드리지 않음)
   커서 · 클릭 물결 · 강조(스포트라이트) · 자막 · 키 표시 · 장 제목 카드 · 엑셀 표 · 인쇄 미리보기 */
(() => {
  if (window.VC) return;
  const css = `
  html { scrollbar-width: none; } ::-webkit-scrollbar { width: 0 !important; height: 0 !important; display: none; }
  #vc, #vc * { box-sizing: border-box; }
  #vc { position: fixed; inset: 0; z-index: 2147483000; pointer-events: none; font-family: "Pretendard Variable", Pretendard, -apple-system, sans-serif; }
  #vc-cursor { position: absolute; left: 0; top: 0; width: 30px; height: 30px; transform: translate(760px, 470px); transition: transform 650ms cubic-bezier(.45,.05,.25,1), opacity .3s; z-index: 9; filter: drop-shadow(0 3px 4px rgba(0,0,0,.35)); }
  #vc-cursor.hide { opacity: 0; }
  .vc-ripple { position: absolute; width: 18px; height: 18px; margin: -9px 0 0 -9px; border-radius: 50%; border: 3px solid #5b5bf0; background: rgba(91,91,240,.25); animation: vcR .55s ease-out forwards; z-index: 8; }
  @keyframes vcR { to { transform: scale(3.4); opacity: 0; } }
  #vc-spot { position: absolute; border-radius: 14px; box-shadow: 0 0 0 4px #ffc933, 0 0 0 9999px rgba(14,16,40,.5); opacity: 0; transition: all .45s cubic-bezier(.4,0,.2,1); z-index: 3; }
  #vc-spot.on { opacity: 1; }
  #vc-call { position: absolute; max-width: 520px; padding: 9px 16px; border-radius: 12px; background: #ffc933; color: #241a00; font-size: 21px; font-weight: 750; line-height: 1.35; box-shadow: 0 8px 24px rgba(0,0,0,.25); opacity: 0; transform: translateY(6px); transition: opacity .35s, transform .35s; z-index: 4; white-space: nowrap; }
  #vc-call.on { opacity: 1; transform: none; }
  #vc-sub { position: absolute; left: 50%; bottom: 26px; transform: translateX(-50%); max-width: 1180px; width: max-content; padding: 10px 26px 12px; border-radius: 14px; background: rgba(12,14,34,.82); color: #fff; font-size: 29px; font-weight: 600; line-height: 1.42; text-align: center; letter-spacing: -0.2px; word-break: keep-all; opacity: 0; transition: opacity .25s; z-index: 30; text-shadow: 0 1px 2px rgba(0,0,0,.4); }
  #vc-sub.on { opacity: 1; }
  #vc-keys { position: absolute; left: 50%; bottom: 150px; transform: translateX(-50%) scale(.9); display: flex; gap: 12px; align-items: center; opacity: 0; transition: all .3s; z-index: 29; }
  #vc-keys.on { opacity: 1; transform: translateX(-50%) scale(1); }
  #vc-keys kbd { min-width: 74px; padding: 14px 22px; border-radius: 14px; background: #fff; color: #191d2c; font: 800 34px/1 inherit; font-family: inherit; text-align: center; box-shadow: 0 6px 0 #c9cde0, 0 10px 30px rgba(0,0,0,.3); border: 2px solid #e3e6f0; }
  #vc-keys span { color: #fff; font-size: 34px; font-weight: 800; text-shadow: 0 2px 8px rgba(0,0,0,.6); }
  #vc-card { position: absolute; inset: 0; display: grid; place-items: center; background: radial-gradient(1200px 700px at 30% 20%, #7b6dff 0%, #5b5bf0 40%, #3a2f9e 100%); color: #fff; opacity: 0; transition: opacity .45s; z-index: 20; }
  #vc-card.on { opacity: 1; }
  #vc-card .in { text-align: center; transform: translateY(14px) scale(.97); transition: transform .6s cubic-bezier(.2,.8,.2,1); }
  #vc-card.on .in { transform: none; }
  #vc-card .num { display: inline-block; padding: 6px 18px; border-radius: 999px; background: rgba(255,255,255,.18); font-size: 24px; font-weight: 700; letter-spacing: 1px; }
  #vc-card h1 { margin: 18px 0 10px; font-size: 76px; font-weight: 850; letter-spacing: -1.5px; }
  #vc-card p { margin: 0; font-size: 30px; font-weight: 500; opacity: .9; }
  #vc-card .logo svg { width: 120px; height: 120px; }
  #vc-card .small { margin-top: 26px; font-size: 24px; opacity: .85; line-height: 1.7; }
  #vc-card .pill { display: inline-block; margin: 6px 6px 0; padding: 8px 18px; border-radius: 12px; background: rgba(255,255,255,.16); font-size: 26px; font-weight: 650; }
  #vc-card .deco { position: absolute; inset: 0; overflow: hidden; }
  #vc-card .deco i { position: absolute; border-radius: 50%; opacity: .16; background: #fff; }
  #vc-xl { position: absolute; left: 50%; top: 22px; width: 980px; transform: translate(-50%, 16px) scale(.98); opacity: 0; transition: all .5s cubic-bezier(.2,.8,.2,1); z-index: 15; background: #fff; border-radius: 14px; overflow: hidden; box-shadow: 0 30px 80px rgba(0,0,0,.45); }
  #vc-xl.on { opacity: 1; transform: translate(-50%, 0) scale(1); }
  #vc-xl-back { position: absolute; inset: 0; background: rgba(20,24,48,.55); opacity: 0; transition: opacity .4s; z-index: 14; }
  #vc-xl-back.on { opacity: 1; }
  #vc-xl .bar { display: flex; align-items: center; gap: 10px; height: 46px; padding: 0 16px; background: #1f7a4c; color: #fff; font-size: 18px; font-weight: 700; }
  #vc-xl .bar i { width: 12px; height: 12px; border-radius: 50%; background: rgba(255,255,255,.45); display: inline-block; }
  #vc-xl table { border-collapse: collapse; width: 100%; font-size: 15px; line-height: 19px; color: #222; table-layout: fixed; }
  #vc-xl th, #vc-xl td { border: 1px solid #dadce0; height: 21px; padding: 0 10px; text-align: left; white-space: nowrap; overflow: hidden; }
  #vc-xl th { background: #f1f3f4; color: #5f6368; font-weight: 600; text-align: center; font-size: 14px; }
  #vc-xl td.rn { background: #f1f3f4; color: #5f6368; text-align: center; font-size: 13px; width: 46px; }
  #vc-xl td.h { font-weight: 700; background: #fafafa; }
  #vc-xl td.sel { background: #e3f1ea; }
  #vc-xl .rect { position: absolute; border: 3px solid #1f7a4c; pointer-events: none; transition: all .08s linear; }
  #vc-xl .rect.ants { border-style: dashed; animation: vcAnt .6s linear infinite; }
  @keyframes vcAnt { 50% { border-color: #7fcfa6; } }
  #vc-print { position: absolute; inset: 0; overflow: hidden; background: #dfe2ea; opacity: 0; transition: opacity .4s; z-index: 12; }
  #vc-print.on { opacity: 1; }
  #vc-print .lab { position: absolute; left: 24px; top: 18px; padding: 8px 16px; border-radius: 10px; background: #191d2c; color: #fff; font-size: 20px; font-weight: 700; z-index: 2; }
  #vc-print .sheets { position: absolute; left: 50%; top: 0; transform-origin: top center; transition: transform 1.2s cubic-bezier(.4,0,.2,1); }
  #vc-print .print-page { display: block; width: 1123px; min-height: 794px; margin: 64px auto 40px; padding: 38px 42px; background: #fff; box-shadow: 0 14px 40px rgba(0,0,0,.22); color: #000; overflow: hidden; }
  `;
  const st = document.createElement("style"); st.id = "vc-style"; st.textContent = css; document.head.appendChild(st);
  const root = document.createElement("div"); root.id = "vc";
  root.innerHTML = `<div id="vc-spot"></div><div id="vc-call"></div><div id="vc-print"><div class="lab">🖨️ 인쇄 미리보기</div><div class="sheets"></div></div>
    <div id="vc-xl-back"></div><div id="vc-xl"></div><div id="vc-card"></div><div id="vc-keys"></div><div id="vc-sub"></div>
    <svg id="vc-cursor" viewBox="0 0 24 24"><path d="M4 2.5 19.5 13l-7 1.4 4.2 7.3-3 1.7-4.2-7.3L4.6 20.6z" fill="#fff" stroke="#191d2c" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const cur = $("#vc-cursor");
  let cx = 760, cy = 470;
  const q = (sel) => (typeof sel === "string" ? document.querySelector(sel) : sel);

  const VC = {
    /* 요소 위치(뷰포트 기준 CSS px). 화면 밖이면 부드럽게 스크롤 → scrolled=true */
    locate(sel, fx = 0.5, fy = 0.5) {
      const el = q(sel); if (!el) return null;
      let r = el.getBoundingClientRect(), scrolled = false;
      if (r.top < 70 || r.bottom > innerHeight - 140) {
        const want = Math.max(0, scrollY + r.top - Math.max(90, (innerHeight - 140 - r.height) / 2));
        if (Math.abs(want - scrollY) > 4) { window.scrollTo({ top: want, behavior: "smooth" }); scrolled = true; }
      }
      return { scrolled, sel: typeof sel === "string" ? sel : null };
    },
    point(sel, fx = 0.5, fy = 0.5) {
      const el = q(sel); if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width * fx, y: r.top + r.height * fy, w: r.width, h: r.height, top: r.top, left: r.left };
    },
    move(x, y, ms = 650) { cur.style.transitionDuration = ms + "ms"; cur.style.transform = `translate(${x - 4}px, ${y - 3}px)`; cx = x; cy = y; },
    pos() { return { x: cx, y: cy }; },
    cursor(on) { cur.classList.toggle("hide", !on); },
    ripple() { const d = document.createElement("div"); d.className = "vc-ripple"; d.style.left = cx + "px"; d.style.top = cy + "px"; root.appendChild(d); setTimeout(() => d.remove(), 700); },
    sub(text) { const s = $("#vc-sub"); if (!text) { s.classList.remove("on"); return; } s.textContent = text; s.classList.add("on"); },
    spot(sel, label, pad = 8) {
      const el = q(sel), sp = $("#vc-spot"), call = $("#vc-call"); if (!el) return false;
      const r = el.getBoundingClientRect();
      Object.assign(sp.style, { left: r.left - pad + "px", top: r.top - pad + "px", width: r.width + pad * 2 + "px", height: r.height + pad * 2 + "px" });
      sp.classList.add("on");
      if (label) {
        call.textContent = label; call.classList.add("on");
        const below = r.bottom + pad + 64 < innerHeight - 120;
        const cw = call.offsetWidth, left = Math.min(innerWidth - cw - 20, Math.max(20, r.left + r.width / 2 - cw / 2));
        Object.assign(call.style, { left: left + "px", top: (below ? r.bottom + pad + 14 : r.top - pad - 14 - call.offsetHeight) + "px" });
      } else call.classList.remove("on");
      return true;
    },
    unspot() { $("#vc-spot").classList.remove("on"); $("#vc-call").classList.remove("on"); },
    keys(list) { const k = $("#vc-keys"); if (!list) { k.classList.remove("on"); return; } k.innerHTML = list.map((x) => `<kbd>${x}</kbd>`).join("<span>+</span>"); k.classList.add("on"); },
    card(html) { const c = $("#vc-card"); if (!html) { c.classList.remove("on"); return; }
      const deco = [[8, 12, 220], [78, 8, 140], [86, 70, 260], [12, 78, 160], [55, 88, 90]].map(([x, y, s]) => `<i style="left:${x}%;top:${y}%;width:${s}px;height:${s}px"></i>`).join("");
      c.innerHTML = `<div class="deco">${deco}</div><div class="in">${html}</div>`; void c.offsetWidth; c.classList.add("on"); },
    logo() { try { return window.U && U.logo ? U.logo() : ""; } catch (e) { return ""; } },
    /* 엑셀 명렬표 모형: rows = [[번호, 이름, 성별, 리더], ...] */
    excel(rows) {
      const x = $("#vc-xl"), b = $("#vc-xl-back");
      if (!rows) { x.classList.remove("on"); b.classList.remove("on"); return; }
      const cols = ["", "A", "B", "C", "D", "E"];
      x.innerHTML = `<div class="bar"><i></i><i></i><i></i>&nbsp; 6학년 2반 명렬표 — 스프레드시트</div><div style="position:relative"><table><colgroup><col style="width:46px"><col style="width:110px"><col style="width:180px"><col style="width:110px"><col style="width:110px"><col></colgroup>
        <tr>${cols.map((c) => `<th>${c}</th>`).join("")}</tr>
        ${[["번호", "이름", "성별", "리더"], ...rows].map((r, i) => `<tr><td class="rn">${i + 1}</td>${r.map((v) => `<td class="${i === 0 ? "h" : ""}" data-r="${i}">${v}</td>`).join("")}<td></td></tr>`).join("")}
        </table><div class="rect" style="display:none"></div></div>`;
      void x.offsetWidth; x.classList.add("on"); b.classList.add("on");
    },
    /* 선택 영역: 1행(머리글)부터 n행까지, A~D열 */
    excelSel(n, ants) {
      const x = $("#vc-xl"), rect = x.querySelector(".rect"), cells = x.querySelectorAll("td[data-r]");
      cells.forEach((td) => td.classList.toggle("sel", +td.dataset.r <= n));
      const a = x.querySelector('td[data-r="0"]'), rows = x.querySelectorAll("tr"), last = rows[Math.min(n + 1, rows.length - 1)];
      const box = x.querySelector("table").getBoundingClientRect(), ra = a.getBoundingClientRect(), rl = last.children[4].getBoundingClientRect();
      Object.assign(rect.style, { display: "block", left: ra.left - box.left - 1 + "px", top: ra.top - box.top - 1 + "px", width: rl.right - ra.left + 2 + "px", height: rl.bottom - ra.top + 2 + "px" });
      rect.classList.toggle("ants", !!ants);
      return { x: rl.right - 6, y: rl.bottom - 5 };
    },
    excelCell(r, c) { const td = $("#vc-xl").querySelectorAll("tr")[r + 1].children[c + 1].getBoundingClientRect(); return { x: td.left + 12, y: td.top + td.height / 2 }; },
    /* 인쇄 미리보기: UI.print가 만든 HTML을 종이 모양으로 보여 줌 */
    printShow(html) { const p = $("#vc-print"), s = p.querySelector(".sheets"); s.innerHTML = html; const sc = Math.min(1, (innerHeight - 40) / 900, (innerWidth - 120) / 1123); s.style.transform = `translateX(-50%) scale(${sc})`; s.dataset.sc = sc; p.classList.add("on"); },
    printScroll(page) { const s = $("#vc-print .sheets"), sc = +s.dataset.sc || 1, pg = s.querySelectorAll(".print-page")[page]; if (!pg) return; s.style.transform = `translateX(-50%) translateY(${-(pg.offsetTop - 30) * sc}px) scale(${sc})`; },
    printHide() { const p = $("#vc-print"); p.classList.remove("on"); setTimeout(() => (p.querySelector(".sheets").innerHTML = ""), 450); },
  };
  // 실제 인쇄 대화상자 대신 미리보기용으로 내용만 받아 둠
  window.print = () => { const r = document.querySelector("#print-root"); window.__vcPrint = r ? r.innerHTML : ""; };
  window.VC = VC;
})();
