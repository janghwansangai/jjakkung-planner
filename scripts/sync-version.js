/* package.json 버전을 웹앱(APP_VERSION — 도움말·오류 신고 버전 표시)에 똑같이 맞춤 — 빌드 전에 자동 실행 */
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const v = require(path.join(root, "package.json")).version;
fs.writeFileSync(path.join(root, "app/js/version.js"), `/* 자동 생성: scripts/sync-version.js */\nwindow.APP_VERSION = "${v}";\n`);
console.log("version synced:", v);
