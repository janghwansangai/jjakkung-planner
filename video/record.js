/* 소개 영상 화면 녹화기 (Electron 오프스크린 렌더링 → ffmpeg)
   실행: npx electron video/record.js <tts/index.json> <out.mp4> <timeline.json> [--only=3,4] [--snaps=dir]
   script.js의 문장을 차례로 진행하며, 문장 길이(더빙 음성 길이)에 맞춰 화면 동작을 실행합니다. */
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs"), os = require("os"), { spawn } = require("child_process");
const { performance } = require("perf_hooks");

const root = path.join(__dirname, "..");
const ARGS = process.argv.slice(process.argv.findIndex((a) => a.endsWith("record.js")) + 1);
const [ttsIndexFile, outFile, timelineFile] = ARGS.filter((a) => !a.startsWith("--"));
const flag = (k) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.split("=")[1] : null; };
const ONLY = flag("only") ? flag("only").split(",").map(Number) : null; // 장 번호만 녹화(시험용)
const SNAPS = flag("snaps");
const W = 1920, H = 1080, FPS = 30, Z = 1.25; // 화면 1536×864(CSS) → 1.25배로 1920×1080 녹화

app.commandLine.appendSwitch("force-device-scale-factor", "1");
app.disableHardwareAcceleration();
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "jj-video-")));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.whenReady().then(async () => {
  const tts = JSON.parse(fs.readFileSync(ttsIndexFile, "utf-8"));
  const items = require("./script.js");
  let n = 0; for (const it of items) if (!it.chapter) it.id = "L" + String(++n).padStart(2, "0");
  const win = new BrowserWindow({ width: W, height: H, useContentSize: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, contextIsolation: false, sandbox: false, preload: path.join(__dirname, "preload-date.js") } });
  const wc = win.webContents;
  wc.setFrameRate(FPS);
  let latest = null, size = null;
  let odd = 0;
  wc.on("paint", (_e, _d, img) => { const sz = img.getSize(); size = sz; if (sz.width !== W || sz.height !== H) { if (odd++ < 3) console.log("\n  ⚠ 프레임 크기", sz); return; } latest = img.toBitmap(); });
  wc.on("console-message", (e) => { if (e.level === "error") console.log("\n  [화면 오류]", String(e.message).slice(0, 300)); });
  await win.loadFile(path.join(root, "app/index.html"));
  wc.setZoomFactor(Z);
  await sleep(900);
  const js = (code) => wc.executeJavaScript(code);
  await js(fs.readFileSync(path.join(__dirname, "overlay.js"), "utf-8"));
  await js(`(() => { Store.state.settings.theme = "light"; UI.applyTheme(); Store.cls.name = "6학년 2반"; Store.commit(); UI.go("home"); window.scrollTo(0, 0); return 1; })()`);
  await sleep(500);
  if (!size || size.width !== W || size.height !== H) console.log("⚠ 화면 크기", size);

  /* ---------- ffmpeg로 프레임 보내기 (실제 시간에 맞춰 같은 프레임을 반복) ---------- */
  const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgra", "-s", `${W}x${H}`, "-r", String(FPS), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-pix_fmt", "yuv420p", "-movflags", "+faststart", outFile], { stdio: ["pipe", "inherit", "inherit"] });
  let t0 = performance.now(), written = 0, backlog = 0, pausedAt = null;
  const pause = () => { if (pausedAt == null) pausedAt = performance.now(); };
  const resume = () => { if (pausedAt != null) { t0 += performance.now() - pausedAt; pausedAt = null; } };
  const now = () => (performance.now() - t0) / 1000;
  const pump = setInterval(() => {
    if (!latest || pausedAt != null) return;
    const due = Math.floor(((performance.now() - t0) / 1000) * FPS);
    while (written < due) { if (!ff.stdin.write(latest)) backlog++; written++; }
  }, 8);

  /* ---------- 대본에서 쓰는 도우미 ---------- */
  const J = JSON.stringify;
  const send = (type, x, y, extra = {}) => wc.sendInputEvent({ type, x: Math.round(x * Z), y: Math.round(y * Z), ...extra });
  const h = {
    js, wait: sleep,
    async waitFor(cond, ms = 15000) { const end = Date.now() + ms; while (Date.now() < end) { if (await js(`!!(${cond})`)) return true; await sleep(120); } console.log("  ⚠ 기다림 시간 초과:", cond); return false; },
    async locate(sel) { const r = await js(`VC.locate(${J(sel)})`); if (!r) { console.log("  ⚠ 요소 없음:", sel); return false; } if (r.scrolled) await sleep(650); return true; },
    async point(sel, fx = 0.5, fy = 0.5) { if (!(await h.locate(sel))) return null; return js(`VC.point(${J(sel)}, ${fx}, ${fy})`); },
    async moveTo(x, y, ms = 650) { await js(`VC.move(${x}, ${y}, ${ms})`); send("mouseMove", x, y); await sleep(ms + 40); },
    async move(sel, o = {}) { const p = await h.point(sel, o.fx ?? 0.5, o.fy ?? 0.5); if (!p) return null; await h.moveTo(p.x, p.y, o.ms ?? 650); return p; },
    async clickAt(x, y) { await js(`VC.ripple()`); send("mouseMove", x, y); send("mouseDown", x, y, { button: "left", clickCount: 1 }); await sleep(60); send("mouseUp", x, y, { button: "left", clickCount: 1 }); },
    async click(sel, o = {}) { const p = await h.move(sel, o); if (!p) return false; await h.clickAt(p.x, p.y); await sleep(o.after ?? 450); return true; },
    async go(id) { return h.click(`#sidebar [data-act="go"][data-id="${id}"]`, { after: 600 }); },
    async drag(from, to, o = {}) {
      const a = await h.move(from, { ms: 600 }); if (!a) return; const b = await js(`VC.point(${J(to)}, ${o.fx ?? 0.5}, ${o.fy ?? 0.5})`); if (!b) return;
      send("mouseDown", a.x, a.y, { button: "left", clickCount: 1 }); await sleep(180);
      const n = 24; for (let i = 1; i <= n; i++) { const t = i / n, e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; const x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e; await js(`VC.move(${x}, ${y}, 40)`); send("mouseMove", x, y, { button: "left" }); await sleep(38); }
      await sleep(150); send("mouseUp", b.x, b.y, { button: "left", clickCount: 1 }); await sleep(o.after ?? 500);
    },
    async type(sel, text, o = {}) { await h.click(sel, { after: 200 }); if (o.clear) await js(`(() => { const e = document.querySelector(${J(sel)}); e.value = ""; e.dispatchEvent(new Event("input", { bubbles: true })); })()`); for (const ch of text) { wc.insertText(ch); await sleep(1000 / (o.cps || 14)); } await js(`(() => { const e = document.querySelector(${J(sel)}); e && e.dispatchEvent(new Event("change", { bubbles: true })); })()`); await sleep(o.after ?? 300); },
    async setValue(sel, value, o = {}) { const p = await h.move(sel, o); if (!p) return; await js(`VC.ripple()`); await sleep(200); await js(`(() => { const e = document.querySelector(${J(sel)}); e.value = ${J(value)}; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); })()`); await sleep(o.after ?? 450); },
    async spot(sel, label, pad) { if (!(await h.locate(sel))) return false; await js(`VC.spot(${J(sel)}, ${J(label || "")}, ${pad ?? 8})`); return true; },
    unspot: () => js(`VC.unspot()`),
    async keys(list, ms = 1500) { await js(`VC.keys(${J(list)})`); await sleep(ms); await js(`VC.keys(null)`); },
    async card(html, ms = 0) { await js(`VC.card(${J(html)})`); if (ms) await sleep(ms); },
    sub: (t) => js(`VC.sub(${J(t || "")})`),
    cursor: (on) => js(`VC.cursor(${on})`),
    async scrollTop(y = 0) { await js(`window.scrollTo({ top: ${y}, behavior: "smooth" })`); await sleep(600); },
    async printPreview(pages = 1, perPage = 2600) {
      await h.waitFor(`window.__vcPrint`); await js(`VC.printShow(window.__vcPrint); window.__vcPrint = ""`); await sleep(perPage);
      for (let i = 1; i < pages; i++) { await js(`VC.printScroll(${i})`); await sleep(perPage); }
    },
    printHide: () => js(`VC.printHide()`),
    snap(name) { if (!SNAPS || !latest || latest.length !== W * H * 4) return; const { nativeImage } = require("electron"); fs.mkdirSync(SNAPS, { recursive: true }); fs.writeFileSync(path.join(SNAPS, name + ".jpg"), nativeImage.createFromBitmap(latest, { width: W, height: H }).toJPEG(78)); },
  };

  /* ---------- 진행 ---------- */
  const timeline = { lines: [], chapters: [] };
  let ch = -1;
  for (const it of items) {
    if (it.chapter) ch++;
    // 시험 녹화(--only): 고르지 않은 장은 녹화를 멈추고 동작만 빠르게 실행해 다음 장의 준비 상태를 만듦
    if (ONLY && !ONLY.includes(ch)) {
      pause(); await h.sub(""); await h.card(null);
      await sleep(it.chapter ? 0 : 450); // 화면이 따라올 시간
      try { if (it.chapter) { if (it.chapter.prep) await it.chapter.prep(h); } else { if (it.pre) await it.pre(h); if (it.do) await it.do(h); } } catch (e) { console.log("  ⚠ (건너뛴 장)", e.message); }
      continue;
    }
    resume();
    if (it.chapter) {
      timeline.chapters.push({ t: now(), title: it.chapter.title, num: it.chapter.num });
      await h.sub(""); await h.unspot();
      if (!it.chapter.noCard) {
        await h.card(`<div class="num">${it.chapter.num}</div><h1>${it.chapter.title}</h1><p>${it.chapter.desc || ""}</p>`, 2300);
        if (it.chapter.prep) await it.chapter.prep(h); // 카드 뒤에서 화면 준비
        await h.card(null); await sleep(450);
      } else if (it.chapter.prep) await it.chapter.prep(h);
      continue;
    }
    if (it.pre) await it.pre(h);
    const id = it.id;
    const d = it.say ? tts[id].dur : 0;
    const start = now();
    await h.sub(it.sub || it.say);
    const work = it.do ? it.do(h).catch((e) => console.log("  ⚠", id, e.message)) : null;
    await Promise.all([work, sleep(d * 1000)]);
    timeline.lines.push({ id, start: +start.toFixed(3), dur: d, end: +now().toFixed(3), sub: it.sub || it.say });
    try { h.snap(id); } catch (e) { console.log("  ⚠ 스냅", e.message); }
    await sleep(it.gap ?? 320);
    process.stdout.write(`\r  ${id} ${now().toFixed(1)}s  `);
  }
  resume();
  await sleep(3000);
  timeline.total = now();
  clearInterval(pump);
  ff.stdin.end();
  await new Promise((r) => ff.on("close", r));
  fs.writeFileSync(timelineFile, JSON.stringify(timeline, null, 1));
  console.log(`\n녹화 완료: ${timeline.total.toFixed(1)}초, 프레임 ${written}, 밀림 ${backlog}`);
  app.exit(0);
});
