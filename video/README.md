# 소개 · 사용 방법 영상 만들기

실제 앱 화면을 자동으로 조작하며 녹화하고, Microsoft 여성 음성(ko-KR-SunHiNeural)으로 더빙, 한글 자막을 넣어 영상을 만듭니다.

## 처음 한 번 준비
```bash
python3 -m venv video/.venv && video/.venv/bin/pip install edge-tts
```
ffmpeg가 필요합니다 (`brew install ffmpeg`).

## 만들기
```bash
node video/make.js
```
결과물은 `video/out/`에 생깁니다.
- `짝꿍플래너_소개영상.mp4` — 1920×1080, 자막이 화면에 들어간 영상
- `짝꿍플래너_소개영상.srt` — 자막 파일 (유튜브에 따로 올리면 자막 켜고 끄기 가능)
- `유튜브_설명.txt` — 영상 설명 + 챕터 시간표 (그대로 붙여넣기)
- `썸네일.jpg`

녹화는 실제 시간으로 진행되어 영상 길이만큼(약 10분) 걸립니다. 더빙 음성은 한 번 만들면 다시 만들지 않습니다.

## 고치기
- **대본·화면 동작**: `video/script.js` — `say`(읽을 문장), `sub`(자막이 다를 때), `do`(그동안 할 화면 동작)
- **일부만 시험**: `node video/make.js --only=4,5` → `video/build/test.mp4` (고르지 않은 장은 녹화하지 않고 빠르게 실행)
- **목소리 빠르기**: `VC_RATE=+5% node video/make.js` (기본 +8%)
- **덧씌우기 모양**(커서·자막·강조·장 카드): `video/overlay.js`

영상 속 날짜는 새 학년 첫날(2027년 3월 2일)로 맞춰 녹화합니다.
