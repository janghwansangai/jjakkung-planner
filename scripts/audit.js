/* 종합 점검(오류·무결성·보안·성능) — 실행: npx electron scripts/audit.js
   화면 없이 앱을 띄워 극단 상황·공격 입력으로 모든 화면과 기능을 돌려 보고 결과를 출력합니다. */
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs"), os = require("os");
const root = path.join(__dirname, "..");
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "jj-audit-")));
const consoleErrors = [];

const TEST = String.raw`(async () => {
  const R = { fails: [], notes: [], timing: {}, xss: [] };
  R.notes.push("앱 시작 직후 외부 스크립트: " + ([...document.scripts].filter((x) => x.src && !x.src.startsWith(location.origin) && !x.src.startsWith("file:")).map((x) => x.src.slice(0, 40)).join(", ") || "없음"));
  const sl = (ms) => new Promise((r) => setTimeout(r, ms));
  window.print = () => {};                                 // 인쇄 창 대신 내용만 만들기
  const origConfirm = UI.confirm; UI.confirm = async () => true;   // 확인창 자동 승인
  const origPrompt = UI.prompt; let promptAnswer = null; UI.prompt = async () => promptAnswer;
  const PAGES = ["home", "students", "room", "plan", "bus", "teams", "roles", "teacher", "data", "help"];
  const TABS = { room: ["arrange", "design"], plan: ["month", "rotation"], bus: ["alloc", "seats"], roles: ["edit", "result"] };
  const tab = (p, t) => { const a = UI.pages[p].actions; if (p === "plan") a.ptab({ dataset: { t } }); else a.tab({ dataset: { t } }); };
  const check = (tag) => {
    const bad = document.querySelector("#page .callout.danger");
    if (bad && /오류가 발생/.test(bad.textContent)) R.fails.push(tag + " 화면 오류: " + bad.textContent.slice(0, 160));
    if (window.__pwned) { R.xss.push(tag + " 스크립트 실행됨!"); window.__pwned = 0; }
    const ev = document.querySelectorAll("[onerror],[onload]:not(body),[onclick],[onmouseover],script:not([src])");
    if (ev.length) R.xss.push(tag + " 위험 속성 " + ev.length + "개: " + ev[0].outerHTML.slice(0, 80));
  };
  const renderAll = async (tag) => {
    for (const p of PAGES) {
      try {
        UI.go(p); await sl(5); check(tag + "/" + p);
        for (const t of TABS[p] || []) { tab(p, t); await sl(5); check(tag + "/" + p + ":" + t); }
      } catch (e) { R.fails.push(tag + "/" + p + " 예외: " + e.message); }
    }
  };
  const run = async (tag, fn) => { try { await fn(); } catch (e) { R.fails.push(tag + " 예외: " + (e && e.message)); } check(tag); };
  const allActions = async (tag) => {
    const c = Store.cls;
    await run(tag + " 자리배치", async () => { UI.go("room"); c.room.opts.reveal = false; await UI.pages.room.actions.generate(); });
    await run(tag + " 인쇄(교실)", async () => { UI.go("room"); if (c.room.cur) { UI.pages.room.actions.print(); await sl(10); const b = document.querySelector('.modal [data-v="both"]'); b && b.click(); await sl(120); } });
    await run(tag + " CSV(교실)", async () => { if (c.room.cur) UI.pages.room.actions.csv(); });
    await run(tag + " 편집기", async () => { if (c.room.cur) { UI.pages.room.actions.edit(); await sl(20); check(tag + " 편집기 열림"); const x = document.querySelector(".modal [data-close]"); x && x.click(); } });
    await run(tag + " 기록저장", async () => { if (c.room.cur) { promptAnswer = "기록"; await UI.pages.room.actions["save-history"](); } });
    await run(tag + " 게임", async () => { UI.go("room"); Game.open(c); await sl(30); const s = document.querySelector("#g-start2"); s && s.click(); await sl(300); const k = document.querySelector("#g-skip"); k && !k.hidden && k.click(); await sl(50); const ap = document.querySelector("#g-apply"); ap && !ap.hidden ? ap.click() : Game.close(); });
    await run(tag + " 연간계획", async () => { UI.go("plan"); UI.pages.plan.actions.ptab({ dataset: { t: "month" } }); await UI.pages.plan.actions.generate(); });
    await run(tag + " 학생용 출력물", async () => { if (c.plan) { UI.pages.plan.actions["kids-print"](); await sl(10); const b = document.querySelector(".modal [data-ok]"); b && b.click(); await sl(120); } });
    for (const mode of ["all", "mixed", "same"]) await run(tag + " 짝순환 " + mode, async () => { UI.go("plan"); UI.pages.plan.actions.ptab({ dataset: { t: "rotation" } }); c.rotation.mode = mode; await UI.pages.plan.actions["rot-generate"](); });
    await run(tag + " 짝순환 인쇄", async () => { if (c.rotation && c.rotation.plan) { UI.pages.plan.actions["rot-kids"](); await sl(10); const b = document.querySelector(".modal [data-ok]"); b && b.click(); await sl(120); } });
    await run(tag + " 버스", async () => { UI.go("bus"); UI.pages.bus.actions.auto({ dataset: { m: "balanced" } }); UI.pages.bus.actions["seat-all"](); UI.pages.bus.actions.csv(); UI.pages.bus.actions.print(); await sl(120); });
    await run(tag + " 팀", async () => { UI.go("teams"); UI.pages.teams.actions.random(); UI.pages.teams.actions.csv(); });
    await run(tag + " 역할", async () => { UI.go("roles"); UI.pages.roles.actions.assign(); UI.pages.roles.actions.csv(); });
    await run(tag + " 백업", async () => { UI.pages.data.actions["export-class"](); });
    UI.go("home");
  };
  const dl = []; U.download = (name, content) => dl.push([name, typeof content === "string" ? content : ""]);
  const mk = (nb, nf, nameFn) => Array.from({ length: nb + nf }, (_, i) => ({ id: U.uid("s"), no: String(i + 1), name: nameFn ? nameFn(i) : "학생" + (i + 1), gender: i < nb ? "M" : "F", leader: i % 5 === 0, note: "", active: true }));
  const fresh = (name, students) => { const k = Store.newClass(name); Store.state.classes.push(k); Store.state.currentClassId = k.id; k.students = students; Room.fitIfAuto(k); Store.commit(); return k; };

  /* 1) 빈 학급 */
  fresh("빈 학급", []); await renderAll("빈학급"); await allActions("빈학급");
  /* 2) 아주 작은 학급: 1명·2명·3명 */
  for (const n of [1, 2, 3]) { fresh(n + "명 학급", mk(Math.ceil(n / 2), Math.floor(n / 2))); await allActions(n + "명"); await renderAll(n + "명"); }
  /* 3) 한쪽 성별만 */
  fresh("여학생만", mk(0, 15)); await allActions("여학생만");
  /* 4) 자리보다 학생이 많음 (자동 맞춤 끔) */
  { const k = fresh("자리부족", mk(15, 15)); k.layout.autoFit = false; k.layout.rows = 2; k.layout.cells = {}; Store.commit(); await allActions("자리부족"); await renderAll("자리부족"); }
  /* 5) 1인 책상 + 함께 앉히기, 6인 모둠 */
  { const k = fresh("1인 책상", mk(10, 10)); k.layout.per = 1; k.layout.segs = 5; Room.fitToStudents(k); k.rules.together.push({ id: "t", a: k.students[0].id, b: k.students[1].id }); Store.commit(); await allActions("1인책상"); }
  { const k = fresh("6인 모둠", mk(12, 12)); k.layout.per = 3; k.layout.segs = 2; k.layout.groupRows = 2; Room.fitToStudents(k); Store.commit(); await allActions("6인모둠"); }
  /* 6) 지워진 학생을 가리키는 규칙·잘못된 고정 자리 */
  { const k = fresh("깨진 규칙", mk(8, 8)); k.rules.separate.push({ id: "x", a: "없는학생", b: k.students[0].id, level: 3 }); k.rules.fixed.push({ id: "f", sid: k.students[1].id, key: "99-99" }, { id: "f2", sid: k.students[2].id, key: "0-0" }, { id: "f3", sid: k.students[3].id, key: "0-0" }); k.rules.zones.push({ id: "z", sid: k.students[4].id, keys: ["88-88"] }); Store.commit(); await allActions("깨진규칙"); await renderAll("깨진규칙"); }

  /* 7) 해킹: 이름·학급·역할·팀·버스·기록 이름에 스크립트 넣기 */
  const P1 = '<img src=x onerror="window.__pwned=1">', P2 = '"><svg onload=window.__pwned=1>', P3 = "</textarea><script>window.__pwned=1</script>";
  { const evil = mk(6, 6, (i) => [P1, P2, P3, "=HYPERLINK(\"http://evil\",\"클릭\")", "+1+1", "@SUM(1)"][i % 6] + i);
    const k = fresh(P1 + "반", evil); k.roles.items[0].name = P2; k.roles.items[0].emoji = P1; k.buses.list[0].name = P1;
    k.rules.separate.push({ id: "s", a: evil[0].id, b: evil[1].id, level: 1 });
    Store.commit(); await allActions("XSS"); await renderAll("XSS");
    await run("XSS 확인창", async () => { UI.confirm = origConfirm; const p = UI.confirm(P1 + "삭제?"); await sl(20); check("XSS 확인창 열림"); document.querySelector(".modal [data-close]").click(); await p; UI.confirm = async () => true; });
    await run("XSS 입력창", async () => { UI.prompt = origPrompt; const p = UI.prompt(P1, P2, { label: P1 }); await sl(20); check("XSS 입력창 열림"); document.querySelector(".modal [data-close]").click(); await p; UI.prompt = async () => promptAnswer; });
    await run("XSS 팀 이름", async () => { const set = k.teams.sets[0]; if (set) { set.name = P1; set.teams[0].name = P2; Store.commit(); UI.go("teams"); await sl(5); UI.pages.teams.actions.print(); await sl(120); } });
    await run("XSS 인쇄 영역", async () => { const pr = document.getElementById("print-root"); pr.innerHTML = ""; });
    // CSV 수식 주입: 내려받은 CSV에서 =, +, -, @ 로 시작하는 칸
    const csvs = dl.filter(([n]) => /\.csv$/.test(n)).map(([, t]) => t).join("\n");
    const inj = csvs.split(/\r?\n/).flatMap((l) => l.split(",")).filter((cell) => /^["]?[=+\-@]/.test(cell) && !/^"?'/.test(cell));
    if (inj.length) R.xss.push("CSV 수식 주입 가능: " + inj.slice(0, 3).join(" | "));
  }
  /* 8) 악성·고장 난 백업 파일 불러오기 */
  const bad = ["{", "null", "[]", '{"classes":"x"}', '{"classes":[{"students":"x","rules":5,"layout":null}]}', '{"classes":[{"name":"p","students":[{"id":"a","name":"' + P1 + '","gender":"F"}],"__proto__":{"pwn":1}}]}', '{"type":"jjakkung-class","class":{"students":[{"id":"q","name":"x"}]}}'];
  for (const b of bad) await run("불러오기 " + b.slice(0, 30), async () => { try { Store.importJSON(b); } catch (e) { /* 오류 메시지로 거부되면 정상 */ } await renderAll("불러오기후"); });
  if ({}.pwn) R.xss.push("프로토타입 오염 발생");

  /* 9) 암호화 왕복·변조 감지 */
  await run("암호화", async () => {
    await Store.enableEncryption("Test1234!"); const raw = localStorage.getItem("jjakkung:v1");
    if (!raw.startsWith('{"jjenc"')) R.fails.push("암호화 후에도 평문 저장");
    const env = JSON.parse(raw); env.ct = env.ct.slice(0, -4) + (env.ct.slice(-4) === "AAAA" ? "BBBB" : "AAAA");
    let tamperOk = false; try { await Store.Crypt.open(Store.enc.key, env); } catch (e) { tamperOk = true; }
    if (!tamperOk) R.fails.push("변조된 암호문을 그대로 열어 버림");
    await Store.disableEncryption();
  });

  /* 10) 학생 화면·다크 모드 */
  Store.state.settings.studentView = true; Store.commit(); await renderAll("학생화면");
  const leak = document.getElementById("sidebar").innerText.match(/교사 설정|기록 · 백업|도움말/); if (leak) R.fails.push("학생 화면에 교사 메뉴 노출: " + leak[0]);
  Store.state.settings.studentView = false; Store.state.settings.theme = "dark"; UI.applyTheme(); Store.commit(); await renderAll("다크");
  Store.state.settings.theme = "light"; UI.applyTheme();

  /* 11) 속도·용량 */
  for (const n of [24, 32, 40, 50]) {
    const k = fresh("속도" + n, mk(n / 2, n / 2)); const map = SM.roomMap(k.layout), st = Room.stuList(k);
    let t = performance.now(); Engine.solve(map, st, Room.opts(k)); R.timing["자리배치 " + n + "명"] = Math.round(performance.now() - t) + "ms";
    if (n === 24 || n === 40) {
      t = performance.now(); await Engine.plan(map, st, Room.opts(k), [3, 4, 5, 6, 7, 9, 10, 11, 12], {}, null); R.timing["9개월 계획 " + n + "명"] = Math.round(performance.now() - t) + "ms";
      const rr = Engine.roundRobin(st, "all", {}); t = performance.now(); await Engine.rotation(map, st, rr.rounds, Room.opts(k), null, null); R.timing["짝순환 " + n + "명(" + rr.rounds.length + "회)"] = Math.round(performance.now() - t) + "ms";
      t = performance.now(); Engine.makeTeams(st, Engine.teamSizes(n, "size", 6, 0), { genderBalance: true, leaderSpread: true }); R.timing["팀 편성 " + n + "명"] = Math.round(performance.now() - t) + "ms";
      t = performance.now(); Engine.planRoles(st, k.roles.items, [3, 4, 5, 6, 7, 9, 10, 11, 12]); R.timing["역할 9개월 " + n + "명"] = Math.round(performance.now() - t) + "ms";
    }
  }
  { const k = fresh("용량", mk(20, 20)); UI.go("plan"); await UI.pages.plan.actions.generate(); c2 = k; k.rotation = null; UI.pages.plan.actions.ptab({ dataset: { t: "rotation" } }); k.rotation.mode = "all"; await UI.pages.plan.actions["rot-generate"]();
    for (let i = 0; i < 30; i++) k.room.history.push({ id: "h" + i, kind: "room", label: "기록" + i, at: Date.now(), layout: U.clone(k.layout), assign: U.clone(k.rotation.plan.rounds[i % k.rotation.plan.rounds.length].assign) });
    Store.saveNow(); R.notes.push("저장 용량: 학급 " + Store.state.classes.length + "개, 40명 학급(연간계획+짝순환 39회+기록 30회) 포함 " + Math.round(localStorage.getItem("jjakkung:v1").length / 1024) + "KB (브라우저 한도 약 5MB)"); }

  /* 12) 오류 신고 위젯: 시작할 때는 안 불러오고, 누를 때만 */
  R.notes.push("시작 시 외부 위젯 로드: " + (!!document.querySelector('script[src*="asset=widget.js"]') && !window.__bugClicked ? "있음(문제)" : "없음(정상)"));
  window.__bugClicked = 1; await UI.bugReport(); await sl(400);
  const host = [...document.body.children].find((e) => e.shadowRoot);
  R.notes.push("오류 신고 누른 뒤 위젯: " + (window.BugReporter ? "열림" : "못 엶(오프라인이면 브라우저로 열림)") + ", 떠 있는 버튼 " + (host && host.shadowRoot.querySelector(".fab") && getComputedStyle(host.shadowRoot.querySelector(".fab")).display !== "none" ? "보임(문제)" : "숨김"));
  R.notes.push("내려받기 " + dl.length + "개 파일 생성");
  return R;
})()`;

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { backgroundThrottling: false } });
  win.webContents.on("console-message", (...a) => {
    const d = a[0] && a[0].message !== undefined ? a[0] : { level: a[1], message: a[2] };
    if (d.level === 3 || d.level === "error") consoleErrors.push(String(d.message).slice(0, 200));
  });
  await win.loadFile(path.join(root, "app/index.html"));
  await new Promise((r) => setTimeout(r, 800));
  const t0 = Date.now();
  let R;
  try { R = await win.webContents.executeJavaScript(TEST); } catch (e) { console.log("하네스 예외:", e.message); app.exit(1); return; }
  console.log(JSON.stringify({ 소요: Math.round((Date.now() - t0) / 1000) + "초", 오류: R.fails, 보안: R.xss, 콘솔오류: [...new Set(consoleErrors)].slice(0, 15), 속도: R.timing, 참고: R.notes }, null, 1));
  app.exit(0);
});
