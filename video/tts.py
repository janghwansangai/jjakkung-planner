"""문장별 더빙 음성 만들기 (Microsoft Edge 온라인 음성 · ko-KR-SunHiNeural 여성)
사용: video/.venv/bin/python video/tts.py build/lines.json build/tts
  lines.json: [{"id": "...", "say": "..."}]  →  tts/<해시>.mp3 + tts/index.json {id: {file, dur}}
같은 문장은 다시 만들지 않습니다(해시 캐시)."""
import asyncio, hashlib, json, os, subprocess, sys

import edge_tts

VOICE = os.environ.get("VC_VOICE", "ko-KR-SunHiNeural")
RATE = os.environ.get("VC_RATE", "+8%")
PITCH = os.environ.get("VC_PITCH", "+0Hz")


def dur(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True)
    return float(out.stdout.strip())


async def one(sem, text, path):
    async with sem:
        for attempt in range(4):
            try:
                tmp = path + ".part"
                await edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH).save(tmp)
                os.replace(tmp, path)
                return
            except Exception as e:  # 네트워크 일시 오류 → 다시 시도
                if attempt == 3:
                    raise
                await asyncio.sleep(1.5 * (attempt + 1))


async def main(lines_file, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    lines = json.load(open(lines_file, encoding="utf-8"))
    sem = asyncio.Semaphore(4)
    jobs, index = [], {}
    for ln in lines:
        key = hashlib.sha1(f"{VOICE}|{RATE}|{PITCH}|{ln['say']}".encode()).hexdigest()[:16]
        path = os.path.join(out_dir, key + ".mp3")
        index[ln["id"]] = {"file": path}
        if not os.path.exists(path):
            jobs.append(one(sem, ln["say"], path))
    if jobs:
        print(f"음성 {len(jobs)}개 만드는 중 ({VOICE}, {RATE})")
        await asyncio.gather(*jobs)
    for v in index.values():  # 끝의 긴 무음(약 0.8초)을 잘라 0.12초만 남김
        trimmed = v["file"][:-4] + ".wav"
        if not os.path.exists(trimmed):
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", v["file"], "-af", "areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12,areverse", "-ar", "48000", "-ac", "1", trimmed], check=True)
        v["file"] = trimmed
        v["dur"] = round(dur(trimmed), 3)
    json.dump(index, open(os.path.join(out_dir, "index.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"음성 준비 완료: {len(index)}문장, 합계 {sum(v['dur'] for v in index.values()):.1f}초")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1], sys.argv[2]))
