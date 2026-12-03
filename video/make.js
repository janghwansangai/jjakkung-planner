/* 소개 영상 만들기 (한 번에)
   node video/make.js            → video/out/짝꿍플래너_소개영상.mp4 (+ .srt 자막, 유튜브 설명·챕터, 썸네일)
   node video/make.js --only=3,4 → 그 장만 빠르게 시험 녹화 (video/build/test.mp4)
   --mix를 붙이면 녹화는 건너뛰고 음성 합치기부터 다시
   준비물: ffmpeg, video/.venv (python3 -m venv video/.venv && video/.venv/bin/pip install edge-tts) */
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const dir = __dirname, root = path.join(dir, ".."), build = path.join(dir, "build"), out = path.join(dir, "out");
const ONLY = (process.argv.find((a) => a.startsWith("--only=")) || "").split("=")[1];
fs.mkdirSync(build, { recursive: true }); fs.mkdirSync(out, { recursive: true });
const run = (cmd, args, opt = {}) => { const r = spawnSync(cmd, args, { stdio: "inherit", cwd: root, ...opt }); if (r.status !== 0) { console.error(`✖ ${cmd} 실패`); process.exit(1); } };
const NAME = "짝꿍플래너_소개영상";

// 1) 대본 → 문장 목록
const items = require("./script.js");
let n = 0; const lines = items.filter((x) => !x.chapter).map((x) => ({ id: "L" + String(++n).padStart(2, "0"), say: x.say }));
fs.writeFileSync(path.join(build, "lines.json"), JSON.stringify(lines, null, 1));
console.log(`[1] 대본 ${lines.length}문장`);

// 2) 더빙 음성
console.log("[2] 더빙 음성 (Microsoft SunHi 여성)");
run(path.join(dir, ".venv/bin/python"), [path.join(dir, "tts.py"), path.join(build, "lines.json"), path.join(build, "tts")]);
const tts = JSON.parse(fs.readFileSync(path.join(build, "tts/index.json"), "utf-8"));

// 3) 화면 녹화
console.log("[3] 화면 녹화 (실제 시간으로 진행돼요)");
const screen = path.join(build, ONLY ? "test-screen.mp4" : "screen.mp4"), tlFile = path.join(build, ONLY ? "test-timeline.json" : "timeline.json");
if (!process.argv.includes("--mix")) run(path.join(root, "node_modules/.bin/electron"), [path.join(dir, "record.js"), path.join(build, "tts/index.json"), screen, tlFile, `--snaps=${path.join(build, "snaps")}`, ...(ONLY ? [`--only=${ONLY}`] : [])]);
const tl = JSON.parse(fs.readFileSync(tlFile, "utf-8"));

// 4) 음성 합치기 (각 문장을 녹화 때 실제로 시작한 시각에 배치) + 음량 맞추기
console.log("[4] 음성 합치기");
const voice = path.join(build, ONLY ? "test-voice.m4a" : "voice.m4a");
const ins = [], fl = [];
tl.lines.forEach((l, i) => { ins.push("-i", tts[l.id].file); fl.push(`[${i}:a]adelay=delays=${Math.round(l.start * 1000)}:all=1[a${i}]`); });
const mix = `${fl.join(";")};${tl.lines.map((_, i) => `[a${i}]`).join("")}amix=inputs=${tl.lines.length}:normalize=0:dropout_transition=0,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,apad[v]`;
fs.writeFileSync(path.join(build, "mix.txt"), mix);
run("ffmpeg", ["-v", "error", "-y", ...ins, "-/filter_complex", path.join(build, "mix.txt"), "-map", "[v]", "-t", tl.total.toFixed(2), "-c:a", "aac", "-b:a", "192k", voice]);

// 5) 영상 + 음성
const final = ONLY ? path.join(build, "test.mp4") : path.join(out, NAME + ".mp4");
console.log("[5] 영상 완성 →", path.relative(root, final));
run("ffmpeg", ["-v", "error", "-y", "-i", screen, "-i", voice, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "copy", "-shortest", "-movflags", "+faststart", final]);

// 6) 자막(.srt) · 유튜브 설명(챕터) · 썸네일
const ts = (s, ms = true) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60), f = Math.round((s % 1) * 1000);
  const p = (x, k = 2) => String(x).padStart(k, "0"); return ms ? `${p(h)}:${p(m)}:${p(sec)},${p(f === 1000 ? 999 : f, 3)}` : `${h ? h + ":" : ""}${h ? p(m) : m}:${p(sec)}`; };
const srt = tl.lines.map((l, i) => { const next = tl.lines[i + 1]; const end = Math.min(l.end, next ? next.start - 0.05 : l.end); return `${i + 1}\n${ts(l.start)} --> ${ts(end)}\n${l.sub}\n`; }).join("\n");
fs.writeFileSync(final.replace(/\.mp4$/, ".srt"), "﻿" + srt);
if (!ONLY) {
  const chapters = tl.chapters.map((c, i) => `${ts(i === 0 ? 0 : c.t, false)} ${c.num ? c.num + ". " : ""}${c.title}`).join("\n");
  const WEB = "https://jjakkung-planner.pages.dev", DL = "https://github.com/janghwansangai/jjakkung-planner/releases/latest";
  const desc = `📌 선생님들의 자리 배치 고민을 덜어 줄 무료 프로그램, '짝꿍 플래너'를 소개하고 사용 방법을 알려 드려요.
교실 자리, 1년 짝 계획, 모든 친구와 한 번씩 짝 되기, 체험학습 버스 자리, 모둠 편성, 1인 1역까지 버튼 한 번으로 공평하게 정해 줍니다.

━━━━━━━━━━━━━━━━
⬇️ 무료로 바로 쓰기 · 내려받기
━━━━━━━━━━━━━━━━
🌐 웹에서 바로 (설치 없이, 크롬·엣지·사파리)
${WEB}

💻 Mac · Windows 프로그램 내려받기
${DL}
→ 페이지 아래쪽 'Assets'에서 내 컴퓨터에 맞는 파일을 고르세요.
 • Mac (M1·M2·M3·M4 맥): …-mac-arm64.dmg
 • Mac (2020년 이전 인텔 맥): …-mac-x64.dmg
 • Windows 설치형 (자동 업데이트, 추천): JjakkungPlanner-Setup-….exe
 • Windows 포터블 (설치 없이, USB에 넣어 사용): JjakkungPlanner-Portable-….exe

💡 가장 쉬운 방법: 웹 버전을 열고 왼쪽 메뉴 '도움말'에서 내 컴퓨터용 내려받기 버튼을 누르면 항상 최신 버전을 받을 수 있어요.

⚠️ 처음 실행할 때 경고가 뜨면 (유료 코드 서명 인증서가 없어서 생기는 안내예요)
 • Mac: 앱 아이콘을 오른쪽 클릭 → 열기 → 열기
 • Windows: 'Windows의 PC 보호' 창에서 추가 정보 → 실행
설치형 Windows는 새 버전이 나오면 자동으로 업데이트되고, Mac·포터블은 켤 때 새 버전을 알려 줘요.

━━━━━━━━━━━━━━━━
✨ 주요 기능
━━━━━━━━━━━━━━━━
✅ 엑셀 명렬표를 복사해 Ctrl+V 한 번이면 명단 입력 끝, 학생 수에 맞춰 자리도 자동
✅ 남녀 짝 · 리더 분산 · 앞자리 배려(시력·키) · 지난 짝과 자리 피하기를 함께 지키는 자동 배치
✅ 🎯 핀볼 자리 뽑기 게임 — 전자칠판에 띄우면 학생들이 정말 좋아해요
✅ 연간 계획 — 3월~12월 자리를 한 번에, 매달 다른 짝으로 공평하게
✅ 짝 순환 — 1년 동안 모든 친구와 한 번씩 짝, 자리 바꾸는 날은 등교일로 자동 계산
✅ 체험학습 버스 자리, 6인 1조 같은 모둠 편성, 1인 1역 월별 순환
✅ 교사 설정(학생에게는 보이지 않아요) — 떨어뜨리기, 함께 앉히기, 자리 고정, 조건 우선순위
✅ 학생용 안내문 · 자리표 · 학생별 카드 인쇄, PDF 저장

🔒 개인정보 걱정 없이
 • 인공지능을 쓰지 않고, 인터넷이 없어도 동작해요.
 • 학생 명단은 선생님 컴퓨터(브라우저)에만 저장되고, 서버로 보내지 않아요.
 • 여러 사람이 쓰는 컴퓨터라면 '자료 잠금'을 켜서 비밀번호로 암호화해 두세요.

━━━━━━━━━━━━━━━━
⏱ 챕터
━━━━━━━━━━━━━━━━
${chapters}

━━━━━━━━━━━━━━━━
👩‍🏫 만든 사람: 다있쌤 로디
🧰 다른 수업 유틸리티: https://hwansang.kr/tools
🐞 오류 신고 · 개선 요청: 프로그램 왼쪽 아래 🐞 버튼
💬 궁금한 점이나 바라는 기능은 댓글로 남겨 주세요!

#짝꿍플래너 #자리배치 #학급운영 #자리바꾸기 #짝바꾸기 #교실자리 #자리뽑기 #1인1역 #모둠편성 #교사 #초등교사 #무료프로그램
`;
  const extra = `■ 제목 (하나 골라 쓰세요, 100자 이내)
1) 자리 바꾸기 고민 끝! 무료 자리 배치 프로그램 '짝꿍 플래너' 소개 · 사용 방법
2) 짝꿍 플래너 | 교실 자리 · 1년 짝 계획 · 모둠 · 1인 1역을 공평하게 (무료)
3) 엑셀 명단 붙여넣고 버튼 한 번! 공평한 자리 배치 프로그램 짝꿍 플래너

■ 태그 (유튜브 스튜디오 → 자세히 보기 → 태그에 붙여넣기)
${["짝꿍 플래너", "짝꿍플래너", "자리 배치 프로그램", "자리 바꾸기", "교실 자리 배치", "짝 바꾸기", "자리 뽑기", "핀볼 자리 뽑기", "자리 배치 프로그램 무료", "1인 1역", "모둠 편성", "체험학습 버스 자리", "학급 운영", "교사 프로그램", "초등 교사", "연간 자리 계획", "짝 순환"].join(", ")}

■ 고정 댓글 (영상 올린 뒤 댓글로 달고 '고정')
📌 짝꿍 플래너 무료로 쓰기
🌐 웹에서 바로: ${WEB}
💻 Mac · Windows 내려받기: ${DL}
(웹 버전 왼쪽 메뉴 '도움말'에서도 내 컴퓨터용 파일을 바로 받을 수 있어요)

■ 기타 설정 추천
 • 자막: 영상 화면에 이미 들어가 있어서 따로 올리지 않아도 돼요. (.srt를 올리면 시청자가 자막을 켰을 때 두 줄로 겹쳐 보여요.
   영어 등 자동 번역 자막을 제공하고 싶을 때만 '짝꿍플래너_소개영상.srt'를 한국어 자막으로 추가하세요.)
 • 썸네일: '썸네일.jpg'
 • 카테고리: 교육 · 시청자층: 아동용 아님
`;
  const check = [[desc.length <= 5000, `설명 ${desc.length}자 (5000자 이내)`], [!/[<>]/.test(desc + extra), "꺾쇠(< >) 없음"],
    [(desc.match(/#\S+/g) || []).length <= 15, `해시태그 ${(desc.match(/#\S+/g) || []).length}개 (15개 이하)`],
    [extra.split("■ 태그")[1].split("\n")[1].length <= 500, `태그 ${extra.split("■ 태그")[1].split("\n")[1].length}자 (500자 이내)`],
    [extra.split("■ 태그")[0].split("\n").filter((l) => /^\d\)/.test(l)).every((l) => l.length - 3 <= 100), "제목 3개 모두 100자 이내"]];
  check.forEach(([ok, t]) => console.log(`  ${ok ? "✓" : "✖"} 유튜브 규칙: ${t}`));
  fs.writeFileSync(path.join(out, "유튜브_제목·태그·고정댓글.txt"), extra);
  fs.writeFileSync(path.join(out, "유튜브_설명.txt"), desc);
  run("ffmpeg", ["-v", "error", "-y", "-ss", "0.9", "-i", final, "-frames:v", "1", "-q:v", "2", path.join(out, "썸네일.jpg")]);
}
console.log(`\n✔ 완성: ${path.relative(root, final)} (${(tl.total / 60).toFixed(1)}분)`);
