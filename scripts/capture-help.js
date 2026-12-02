/* 도움말용 화면 캡처 + 번호 표시 위치 자동 계산
   실행: npx electron scripts/capture-help.js  → app/help/img/*.jpg, app/help/shots.js 생성 */
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs"), os = require("os");
const root = path.join(__dirname, "..");
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "jj-help-")));
const W = 1280, MAXH = 1500;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const SETUP = `(async () => {
  const sl = (ms) => new Promise(r => setTimeout(r, ms));
  Store.state.settings.theme = "light"; UI.applyTheme();
  UI.go("students"); await UI.pages.students.actions.sample();
  const c = Store.cls; c.name = "6학년 2반";
  c.students[2].front = 2; c.students[2].frontReason = "시력";
  c.rules.separate.push({ id: "r1", a: c.students[0].id, b: c.students[5].id, level: 3 });
  c.rules.together.push({ id: "r2", a: c.students[10].id, b: c.students[11].id });
  UI.go("room"); UI.pages.room.actions.pattern({ dataset: { p: "auto" } });
  c.room.opts.reveal = false; await UI.pages.room.actions.generate(); await sl(100);
  c.room.history.unshift({ id: "h1", kind: "room", label: "3월 자리", at: Date.now() - 864e5 * 30, layout: U.clone(c.room.cur.layout), assign: U.clone(c.room.cur.assign) });
  await UI.pages.room.actions.generate(); await sl(100);
  UI.go("plan"); await UI.pages.plan.actions.generate();
  UI.pages.plan.actions.ptab({ dataset: { t: "rotation" } }); c.rotation.mode = "mixed";
  c.rotation.holidays = c.rotation.start.slice(0, 4) + "-09-14, " + c.rotation.start.slice(0, 4) + "-09-15, " + c.rotation.start.slice(0, 4) + "-09-16";
  await UI.pages.plan.actions["rot-generate"](); UI.pages.plan.actions.ptab({ dataset: { t: "month" } });
  UI.go("bus"); UI.pages.bus.actions["add-bus"](); UI.pages.bus.actions.auto({ dataset: { m: "balanced" } }); UI.pages.bus.actions["seat-all"]();
  UI.go("teams"); UI.pages.teams.actions.random();
  UI.go("roles"); UI.pages.roles.actions.assign();
  await Store.snapshot("자동 백업"); await Store.snapshot("배치 기록 저장");
  Store.commit(); UI.go("home"); return c.students.length;
})()`;

// [id, 제목, 한 줄 설명, 준비 코드, [[선택자 또는 {x,y}(%), 설명], ...]]
const SHOTS = [
  ["home", "홈", "앱을 켜면 처음 보이는 화면이에요. 왼쪽 메뉴에서 원하는 기능으로 가요.", `UI.go("home")`, [
    [".nav", "왼쪽 메뉴 — 화면 고르기"], [".hero .actions", "자주 쓰는 기능 바로가기"], [".steps", "처음이라면 1→4 순서대로"],
    ['#sidebar [data-act="to-student"]', "학생에게 보여 줄 땐 ‘학생 화면’"], ['#sidebar [data-act="bug-report"]', "🐞 오류 신고·개선 요청"]]],
  ["students", "학생 명단", "엑셀에서 복사해 붙여넣으면 한 번에 들어가요. 성별·리더·자리 배려도 여기서 정해요.", `UI.go("students")`, [
    ['.page-head [data-act="paste"]', "엑셀 붙여넣기 (화면에서 Ctrl+V도 돼요)"], ['thead input[data-on="pick-all"]', "체크해서 여러 명 한 번에 삭제"],
    ["tbody tr:first-child .seg", "성별 남·여"], ['tbody tr:first-child [data-act="leader"]', "리더 ★ (모둠마다 고르게)"],
    ['tbody tr:nth-child(3) select[data-on="front"]', "자리 배려 — 시력·키 때문에 앞 1~3줄"], ["#add-name", "한 명씩 추가"]]],
  ["design", "교실 설계", "교실 모양을 만들어요. 학생 수에 맞춰 자리가 자동으로 켜져요.", `UI.go("room"); UI.pages.room.actions.tab({ dataset: { t: "design" } })`, [
    [".design-bar .ds-row:nth-child(1) .ds-item", "줄 · 분단 · 짝 크기"], ['.design-bar [data-act="preset"]', "빠른 설정: 2인 짝 · 모둠 · 시험 대형"],
    [".brush", "칠할 색 고르기 → 자리를 클릭·드래그"], ['.design-bar [data-act="pattern"]', "남녀 자리 한 번에 정하기"],
    [".mini-switch", "학생 수만큼 자리 자동"], [".room.edit .room-grid", "교실 자리표"]]],
  ["arrange", "자리 배치", "조건을 고르고 버튼 한 번! 결과는 눌러서 바로 바꿀 수 있어요.", `UI.go("room"); UI.pages.room.actions.tab({ dataset: { t: "arrange" } })`, [
    [".room .room-grid", "두 자리를 차례로 누르면 맞바뀌어요"], ['.room-actions [data-act="generate"]', "다시 배치하기"], ['.room-actions [data-act="game"]', "🎯 핀볼 자리 뽑기 게임"],
    ['.room-actions [data-act="edit"]', "편집 · 1:1 자리 교체"], ['.switch:has(input[data-on="avoidPrevPair"])', "배치 조건 켜고 끄기"],
    ['[data-act="save-history"]', "기록으로 저장 → 다음엔 이전 짝을 피해요"], ['[data-act="present-on"]', "크게 보기 (전자칠판)"], ['[data-act="view"][data-v="teacher"]', "교사 시점으로 돌려 보기"]]],
  ["game", "🎯 자리 뽑기 게임", "이름 공이 핀볼 판을 튕기다 자기 자리로 쏙 들어가요. 학생들이 제일 좋아하는 기능!", `UI.go("room"); Game.open(Store.cls); document.querySelectorAll("#g-speed button")[1].click(); document.querySelector("#g-sound").click(); document.querySelector("#g-start2").click()`, [
    [{ x: 48, y: 30 }, "이름 공이 핀과 별 범퍼에 튕겨요"], [{ x: 50, y: 80 }, "공이 떨어져 자기 자리에 쏙!"],
    ["#g-speed", "속도 (보통·빠르게)"], ["#g-skip", "한 번에 결과 보기"], ["#g-start", "↻ 다시 뽑기 (몇 번이든)"], ["#g-full", "전체 화면"]], 2600],
  ["plan", "연간 계획 (월별)", "3월~12월 자리를 한 번에! 매달 다른 짝, 같은 자리 반복 없이 공평하게.", `UI.go("plan"); UI.pages.plan.actions.ptab({ dataset: { t: "month" } })`, [
    [".month-picker", "바꿀 달 고르기"], ['#page .split [data-act="generate"]', "공평 계획 만들기"], [".kpis", "공평성 점검 (짝 중복·같은 자리 0회)"],
    ['.month-card:first-child [data-act="edit-month"]', "이 달 직접 고치기"], ['.month-card:first-child [data-act="lock"]', "잠그면 다시 만들어도 그대로"], ['[data-act="kids-print"]', "학생용 안내문·자리표 인쇄"]]],
  ["rotation", "짝 순환 (모든 친구와 한 번씩)", "1년 동안 모든 친구와 한 번씩 짝이 되도록 순서를 만들고, 바꾸는 날을 등교일로 계산해요.", `UI.go("plan"); UI.pages.plan.actions.ptab({ dataset: { t: "rotation" } })`, [
    ["#page .split .seg.block", "짝 방식: 모든 친구 · 남녀 짝 · 같은 성별"], ['input[data-on="rot-start"]', "시작일 · 끝나는 날"], ['[data-act="vac-add"]', "방학 추가"],
    ['textarea[data-on="rot-hol"]', "추석 연휴 같은 쉬는 날"], [".kpis", "모든 짝을 한 번씩 만나는지 확인"], ["table.sched", "자리 바꾸는 날 자동 계산"]]],
  ["bus", "버스 자리 — 인원 나누기", "체험학습 버스별로 학생을 나눠요.", `UI.go("bus"); UI.pages.bus.actions.tab({ dataset: { t: "alloc" } }); UI.pages.bus.actions["reset-alloc"](); const c = Store.cls; c.buses.list[0].studentIds = c.students.slice(0, 4).map(s => s.id); Store.commit()`, [
    ['[data-act="add-bus"]', "버스 추가"], [".list-item[data-bus] .stepper", "줄 수 · 인솔 교사석"], ['[data-act="fill-bus"]', "남은 학생 모두 이 버스로"],
    ['[data-act="fill-rest"]', "남은 학생만 버스별로 나눠 넣기"], ['[data-act="auto"]', "전체 다시 나누기"], [".pool", "끌어서 버스에 넣어도 돼요"]]],
  ["busseat", "버스 자리 — 좌석 배치", "버스마다 짝을 정해 앉혀요.", `UI.go("bus"); UI.pages.bus.actions.auto({ dataset: { m: "balanced" } }); UI.pages.bus.actions["seat-all"](); UI.pages.bus.actions.tab({ dataset: { t: "seats" } })`, [
    ["#page .card .seg", "짝 성별 (같은 성별·남녀·상관없음)"], ['[data-act="seat-all"]', "좌석 배치하기"], [".bus", "버스 좌석표 — 끌어서 맞바꾸기"], ['#page .card [data-act="print"]', "인쇄"]]],
  ["teams", "모둠 · 팀", "6인 1조처럼 기준만 정하면 남녀·리더를 고르게 섞어 팀을 만들어요.", `UI.go("teams")`, [
    ['[data-act="quick-size"]', "몇 명씩 한 조?"], ['[data-act="random"]', "랜덤 편성"], [".board-cols .team:first-child .chip", "끌어서 다른 팀으로"],
    [".lead-btn", "★ 팀장 지정"], ['[data-act="open-set"]', "편성 여러 개 저장 (체험학습, 프로젝트…)"]]],
  ["roles", "역할 배정", "1인 1역을 달마다 돌아가며 공평하게 맡겨요.", `UI.go("roles"); UI.pages.roles.actions.tab({ dataset: { t: "result" } })`, [
    ['#page [data-act="view"]', "달 고르기"], [".role-card", "역할 카드 — 학생을 끌어서 바꾸기"], ['[data-act="view"][data-m="matrix"]', "학생별로 어떤 역할을 했는지 표로"], ['.tabs [data-t="edit"]', "역할 이름·인원 고치기"]]],
  ["teacher", "교사 설정", "학생에게는 보이지 않는 배치 규칙이에요.", `UI.go("teacher")`, [
    [".prio", "조건 우선순위 (▲▼로 순서 바꾸기)"], ["#fr-s", "앞자리 배려 (시력·키·청력)"], ['.switch:has(input[data-on="pinOn"])', "PIN 잠금 (기본 꺼짐)"],
    ["#sep-a", "떨어뜨리기 (짝·모둠·근처 금지)"], ["#tog-a", "함께 앉히기 (도우미 짝)"], ['[data-act="add-fix"]', "특정 자리 고정"]], 500, 2400],
  ["data", "기록 · 백업", "자동 저장·백업, 다른 컴퓨터로 옮기기, 자료 암호화를 해요.", `UI.go("data")`, [
    ['[data-act="enc-on"]', "자료 잠금(암호화) — 공용 컴퓨터라면 켜기"], ['.page-head [data-act="export-all"]', "전체 백업 파일로 저장"], ['.page-head [data-act="import"]', "백업 파일 불러오기"],
    ['[data-act="snap"]', "지금 백업"], ['[data-act="restore"]', "이 시점으로 되돌리기"], [".heat", "누가 누구와 짝이었는지 한눈에"]]],
];

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: W, height: 860, useContentSize: true, webPreferences: { backgroundThrottling: false } });
  await win.loadFile(path.join(root, "app/index.html"));
  await wait(800);
  const js = (code) => win.webContents.executeJavaScript(code);
  console.log("students:", await js(SETUP));
  const out = {};
  const dbg = win.webContents.debugger; dbg.attach("1.3");
  const size = (h) => dbg.sendCommand("Emulation.setDeviceMetricsOverride", { width: W, height: h, deviceScaleFactor: 1, mobile: false });
  for (const [id, title, desc, prep, pins, delay, maxH] of SHOTS) {
    await size(860); await wait(150);
    await js(`(async () => { window.scrollTo(0,0); ${prep}; return 1; })()`);
    await wait(delay || 500);
    const h = id === "game" ? 800 : Math.min(maxH || MAXH, await js(`Math.max(document.documentElement.scrollHeight, 700)`));
    await size(h); await wait(400);
    const marks = await js(`(() => { window.scrollTo(0,0); const P = ${JSON.stringify(pins)}; const H = window.innerHeight, Wd = window.innerWidth;
      return P.map(([sel, text]) => { if (typeof sel === "object") return { x: sel.x, y: sel.y, text };
        const el = document.querySelector(sel); if (!el) return { miss: sel, text };
        const r = el.getBoundingClientRect(); if (r.width === 0 || r.top > H) return { miss: sel, text };
        return { x: +(((r.left + Math.min(14, r.width / 2)) / Wd) * 100).toFixed(2), y: +(((r.top + Math.min(12, r.height / 2)) / H) * 100).toFixed(2), text }; }); })()`);
    const miss = marks.filter((m) => m.miss); if (miss.length) console.log("  ⚠", id, "없음:", miss.map((m) => m.miss).join(" | "));
    const shot = await dbg.sendCommand("Page.captureScreenshot", { format: "jpeg", quality: 80 });
    fs.writeFileSync(path.join(root, "app/help/img", id + ".jpg"), Buffer.from(shot.data, "base64"));
    out[id] = { title, desc, ratio: +(h / W).toFixed(4), pins: marks.filter((m) => !m.miss).map(({ x, y, text }) => ({ x, y, text })) };
    if (id === "game") await js(`Game.close(); 1`);
    console.log("✓", id, h + "px", out[id].pins.length + "개 표시");
  }
  fs.writeFileSync(path.join(root, "app/help/shots.js"), "/* 자동 생성: scripts/capture-help.js — 도움말 화면 캡처와 번호 표시 위치 */\nwindow.HELP_SHOTS = " + JSON.stringify(out, null, 1) + ";\n");
  app.exit(0);
});
