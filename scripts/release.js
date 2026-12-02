/* 한 번에 배포: npm run release   (점검만: npm run release:check)
   1) 점검 — 버전 맞추기, 커밋·푸시 여부, 같은 버전이 이미 공개됐는지
   2) GitHub에 '초안' 릴리스를 먼저 만듦
      → 빌드 도구가 맥 파일 두 개를 올리며 릴리스를 동시에 만들다 충돌하던 문제 방지
      → 올리는 동안에는 사용자·자동 업데이트에 보이지 않음
   3) 맥·윈도우 빌드 후 초안에 올리기
   4) 파일 9개가 모두(크기까지) 올라갔는지 확인한 뒤에만 '최신'으로 공개
   5) 웹(Cloudflare Pages) 배포 후 실제 주소의 버전 확인
   옵션: --dry-run (점검만), --no-web (웹 배포 건너뛰기)
   중간에 실패해도 초안으로 남아 사용자에게는 보이지 않습니다. 원인을 고친 뒤 다시 실행하면 그 초안에 이어서 올립니다.
   새 버전 안내 문구는 프로젝트 폴더의 release-notes.md(선택)에 적어 두면 릴리스 설명에 들어갑니다. */
const fs = require("fs"), path = require("path"), { execFileSync, spawnSync } = require("child_process");

const root = path.join(__dirname, "..");
process.chdir(root);
const args = process.argv.slice(2), DRY = args.includes("--dry-run"), NO_WEB = args.includes("--no-web");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf-8"));
const v = pkg.version, tag = "v" + v;
const pub = [].concat(pkg.build.publish)[0];
const repo = `${pub.owner}/${pub.repo}`;
const WEB = { dir: "app", project: "jjakkung-planner", url: "https://jjakkung-planner.pages.dev" };
const FILES = {
  macArm: `JjakkungPlanner-${v}-mac-arm64.dmg`, macX64: `JjakkungPlanner-${v}-mac-x64.dmg`,
  setup: `JjakkungPlanner-Setup-${v}.exe`, portable: `JjakkungPlanner-Portable-${v}.exe`,
};
const EXPECT = [FILES.macArm, FILES.macArm + ".blockmap", FILES.macX64, FILES.macX64 + ".blockmap", FILES.setup, FILES.setup + ".blockmap", FILES.portable, "latest-mac.yml", "latest.yml"];

const step = (n, msg) => console.log(`\n[${n}] ${msg}`);
const fail = (msg) => { console.error(`\n✖ ${msg}`); process.exit(1); };
const out = (cmd, a) => execFileSync(cmd, a, { encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const gh = (a) => { const s = out("gh", ["api", ...a]); return s ? JSON.parse(s) : null; };
const run = (cmd, a, env = {}) => {
  const r = spawnSync(cmd, a, { stdio: "inherit", env: { ...process.env, ...env } });
  if (r.status !== 0) fail(`${path.basename(cmd)} ${a.join(" ")} 실패 (종료 코드 ${r.status}). 릴리스는 초안으로 남아 있어요. 고친 뒤 다시 실행하면 이어서 올립니다.`);
};
const findRelease = () => (gh([`repos/${repo}/releases?per_page=100`]) || []).find((r) => r.tag_name === tag) || null;

(async () => {
  /* 1) 점검 */
  step(1, `점검 — ${tag}`);
  if (process.platform !== "darwin") fail("맥 설치 파일(dmg)은 맥에서만 만들 수 있어요. 맥에서 실행해 주세요.");
  require("./sync-version.js");
  try { out("gh", ["auth", "status"]); } catch (e) { fail("GitHub 로그인이 필요해요: gh auth login"); }
  const dirty = out("git", ["status", "--porcelain", "--", "app", "desktop", "package.json", "package-lock.json"]);
  if (dirty) fail("커밋하지 않은 변경이 있어요. 먼저 커밋하고 GitHub에 올려(push) 주세요.\n" + dirty);
  const head = out("git", ["rev-parse", "HEAD"]);
  const remote = out("git", ["ls-remote", "origin", "refs/heads/main"]).split(/\s+/)[0] || "";
  if (head !== remote) fail("지금 코드가 GitHub의 main과 달라요(올리지 않은 커밋이 있거나 다른 브랜치). 먼저 main에서 git push 해 주세요.");
  let rel = findRelease();
  if (rel && !rel.draft) fail(`${tag}는 이미 공개됐어요. package.json의 version을 올리고 커밋·푸시한 뒤 다시 실행해 주세요.`);
  console.log(`  버전 ${v} · 커밋 ${head.slice(0, 7)} · 릴리스 ${rel ? "초안 있음(이어서 올림)" : "새로 만듦"} · 웹 ${NO_WEB ? "건너뜀" : "배포함"}`);
  if (DRY) { console.log("\n✔ 점검 통과 (--dry-run이라 여기서 끝냅니다)"); return; }

  /* 2) 초안 릴리스 */
  step(2, "GitHub에 초안 릴리스 준비 (올리는 동안 사용자에게 안 보임)");
  if (!rel) {
    const notesFile = path.join(root, "release-notes.md");
    const news = fs.existsSync(notesFile) ? fs.readFileSync(notesFile, "utf-8").trim() + "\n\n" : "";
    const body = [
      `## 짝꿍 플래너 ${v}`, "", news + "### 내려받기", "| 컴퓨터 | 파일 |", "|---|---|",
      `| Mac (Apple Silicon M1~M4) | \`${FILES.macArm}\` |`, `| Mac (Intel) | \`${FILES.macX64}\` |`,
      `| Windows 설치형 (자동 업데이트) | \`${FILES.setup}\` |`, `| Windows 포터블 | \`${FILES.portable}\` |`, "",
      "이미 쓰고 있다면 앱을 켤 때 새 버전 알림이 떠요. 자료는 그대로 남아 있어요.",
      "처음 실행 경고 — Mac: 오른쪽 클릭 → 열기 / Windows: 추가 정보 → 실행",
      `🌐 설치 없이 웹에서: ${WEB.url}`, "", "만든 사람 **다있쌤 로디** · 다른 유틸리티 👉 https://hwansang.kr/tools",
    ].join("\n");
    rel = gh(["-X", "POST", `repos/${repo}/releases`, "-f", `tag_name=${tag}`, "-f", `target_commitish=${head}`, "-f", `name=짝꿍 플래너 ${v}`, "-f", `body=${body}`, "-F", "draft=true"]);
  }
  console.log(`  초안 준비됨 (id ${rel.id})`);

  /* 3) 빌드 + 업로드 */
  step(3, "맥·윈도우 빌드 후 초안에 올리기 (몇 분 걸려요)");
  const token = process.env.GH_TOKEN || out("gh", ["auth", "token"]);
  fs.rmSync(path.join(root, "dist"), { recursive: true, force: true });
  const eb = path.join(root, "node_modules", ".bin", "electron-builder");
  run(eb, ["--mac", "-c.productName=JjakkungPlanner", "--publish", "always"], { GH_TOKEN: token });
  run(eb, ["--win", "--publish", "always"], { GH_TOKEN: token });

  /* 4) 확인 후 공개 */
  step(4, "올라간 파일 확인");
  const assets = gh([`repos/${repo}/releases/${rel.id}/assets?per_page=100`]) || [];
  const problems = [];
  for (const n of EXPECT) {
    const a = assets.find((x) => x.name === n), f = path.join(root, "dist", n);
    if (!a) problems.push(n + " (없음)");
    else if (fs.existsSync(f) && fs.statSync(f).size !== a.size) problems.push(n + " (크기 다름)");
  }
  if (problems.length) fail("올라가지 않은 파일이 있어 공개하지 않았어요(초안 유지):\n  " + problems.join("\n  ") + "\n다시 npm run release 하면 이어서 올립니다.");
  console.log(`  ${EXPECT.length}개 파일 모두 확인`);

  step(5, "최신 버전으로 공개");
  gh(["-X", "PATCH", `repos/${repo}/releases/${rel.id}`, "-F", "draft=false", "-f", "make_latest=true"]);
  const latest = gh([`repos/${repo}/releases/latest`]);
  if (!latest || latest.tag_name !== tag) fail(`공개는 했지만 '최신'이 ${latest && latest.tag_name}로 보여요. GitHub 릴리스 화면에서 확인해 주세요.`);
  console.log(`  공개됨: https://github.com/${repo}/releases/tag/${tag}`);

  /* 5) 웹 */
  if (NO_WEB) console.log("\n(--no-web) 웹 배포는 건너뜁니다.");
  else {
    step(6, "웹 배포 (Cloudflare Pages)");
    run("npx", ["--yes", "wrangler@3", "pages", "deploy", WEB.dir, "--project-name", WEB.project, "--branch", "main", "--commit-dirty=true"]);
    let live = "";
    for (let i = 0; i < 5 && !live.includes(`"${v}"`); i++) {
      try { live = await (await fetch(`${WEB.url}/js/version.js?t=${Date.now()}`)).text(); } catch (e) { live = ""; }
      if (!live.includes(`"${v}"`)) await new Promise((r) => setTimeout(r, 3000));
    }
    if (!live.includes(`"${v}"`)) fail(`웹 배포는 끝났지만 ${WEB.url} 에서 아직 ${v}가 보이지 않아요. 잠시 뒤 확인해 주세요.`);
    console.log(`  ${WEB.url} → ${v} 확인`);
  }
  console.log(`\n✔ ${tag} 배포 완료`);
})().catch((e) => fail(e.message || String(e)));
