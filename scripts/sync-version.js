/* package.json 버전을 웹앱(오류 신고 위젯 data-version · APP_VERSION)에 똑같이 맞춤 — 빌드 전에 자동 실행 */
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const v = require(path.join(root, "package.json")).version;
const html = path.join(root, "app/index.html");
let s = fs.readFileSync(html, "utf8");
s = s.replace(/(data-app="seat-select" data-version=")[^"]*(")/, `$1${v}$2`);
fs.writeFileSync(html, s);
fs.writeFileSync(path.join(root, "app/js/version.js"), `/* 자동 생성: scripts/sync-version.js */\nwindow.APP_VERSION = "${v}";\n`);
console.log("version synced:", v);
