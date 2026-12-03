/* 짝꿍 플래너 소개 · 사용 방법 영상 대본
   - say: 더빙(음성)으로 읽을 문장  · sub: 자막(없으면 say와 같음, 숫자·영문 표기를 다르게 할 때만)
   - do(h): 그 문장을 읽는 동안 화면에서 할 동작 (record.js의 도우미 h 사용)
   - chapter: 장 시작 카드 (YouTube 챕터로도 쓰임) */
const SAMPLE = "김민준 남,이서연 여,박도윤 남,최하은 여,정시우 남,강지유 여,조하준 남,윤서윤 여,장주원 남,임지민 여,한예준 남,오수아 여,서지호 남,신채원 여,권건우 남,황다은 여,안우진 남,송예린 여,류현우 남,전하린 여,홍선우 남,고은서 여,문시윤 남,양윤아 여,손준서 남,배소율 여"
  .split(",").map((x, i) => { const [n, g] = x.split(" "); return [String(i + 1), n, g, [0, 3, 6, 9, 13, 16, 21].includes(i) ? "O" : ""]; });
const TSV = SAMPLE.map((r) => r.join("\t")).join("\n");
const WEB = "jjakkung-planner.pages.dev";

// 이름으로 학생 id 찾기
const sid = (h, name) => h.js(`Store.cls.students.find((s) => s.name === ${JSON.stringify(name)}).id`);
// 자리표에서 학생이 앉은 i번째 자리에 표시를 달아 둠
const markSeat = (h, i) => h.js(`(() => { const s = [...document.querySelectorAll(".room .room-grid .seat")].filter((x) => x.textContent.trim()); s.forEach((x) => x.removeAttribute("data-vc")); if (!s[${i}]) return 0; s[${i}].setAttribute("data-vc", "1"); return 1; })()`);
// 기록 이름을 입력하고 저장
const saveHistory = async (h, label) => {
  await h.click('#page [data-act="save-history"]', { after: 500 });
  if (await h.waitFor(`document.querySelector(".modal input")`, 3000)) { await h.type(".modal input", label, { clear: true, cps: 10 }); await h.click(".modal [data-ok]", { after: 400 }); }
};

module.exports = [
  /* ---------------- 0. 시작 ---------------- */
  { chapter: { num: "", title: "시작", noCard: true, prep: async (h) => {
    await h.cursor(false);
    await h.card(`<div class="logo">${await h.js("VC.logo()")}</div><h1>짝꿍 플래너</h1><p>자리 · 모둠 · 역할 배정을 공평하고 재미있게</p><div class="small">소개 · 사용 방법 안내</div>`, 1200);
  } } },
  { say: "안녕하세요! 오늘은 선생님들의 자리 배치 고민을 덜어 줄 무료 프로그램, 짝꿍 플래너를 소개해 드릴게요." },
  { say: "짝꿍 플래너는 교실 자리, 1년 짝 계획, 체험학습 버스 자리, 모둠 편성, 1인 1역까지 공평하게 정해 주는 프로그램이에요.",
    do: async (h) => { await h.wait(900); await h.card(null); await h.wait(500); await h.cursor(true); await h.spot("#sidebar .nav", "왼쪽 메뉴에서 기능 고르기"); } },
  { say: "인공지능을 쓰지 않고 정해진 계산 규칙으로 배치해서 인터넷이 없어도 되고, 학생 명단은 선생님 컴퓨터에만 저장돼요.",
    do: async (h) => { await h.unspot(); await h.move("#page .hero", { fx: 0.3, fy: 0.5 }); } },
  { say: "웹 브라우저에서 바로 쓸 수 있고, 맥과 윈도우용 프로그램도 무료로 내려받을 수 있어요." },
  { say: "그럼 3월 2일, 6학년 2반 스물여섯 명의 첫 자리를 정하는 상황으로 함께 따라가 볼까요?",
    sub: "그럼 3월 2일, 6학년 2반 26명의 첫 자리를 정하는 상황으로 함께 따라가 볼까요?" },

  /* ---------------- 1. 학생 명단 ---------------- */
  { chapter: { num: "01", title: "학생 명단 넣기", desc: "엑셀에서 복사해 한 번에" } },
  { say: "먼저 왼쪽 메뉴에서 학생 명단을 눌러요.", do: async (h) => { await h.go("students"); } },
  { say: "엑셀 명렬표에서 번호, 이름, 성별, 리더 칸을 드래그해서 복사해요.",
    do: async (h) => {
      await h.js(`VC.excel(${JSON.stringify(SAMPLE)})`); await h.wait(600);
      const a = await h.js("VC.excelCell(0, 0)"); await h.moveTo(a.x, a.y, 600); await h.js("VC.ripple()");
      for (let n = 0; n <= 26; n += 2) { const p = await h.js(`VC.excelSel(${n})`); await h.js(`VC.move(${p.x}, ${p.y}, 70)`); await h.wait(70); }
      await h.js("VC.excelSel(26)"); await h.wait(300); await h.keys(["Ctrl", "C"], 1300); await h.js("VC.excelSel(26, true)");
    } },
  { say: "짝꿍 플래너로 돌아와 학생 명단 화면에서 컨트롤 브이를 누르면,", sub: "짝꿍 플래너로 돌아와 학생 명단 화면에서 Ctrl+V를 누르면,",
    do: async (h) => {
      await h.js("VC.excel(null)"); await h.wait(500); await h.moveTo(760, 420, 500);
      await h.keys(["Ctrl", "V"], 900);
      await h.js(`(() => { const dt = new DataTransfer(); dt.setData("text/plain", ${JSON.stringify(TSV)}); document.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true })); return 1; })()`);
    } },
  { say: "붙여넣은 명단을 미리 보여 줘요. 스물여섯 명이 맞는지 확인하고 가져오기를 누르면 끝이에요.",
    sub: "붙여넣은 명단을 미리 보여 줘요. 26명이 맞는지 확인하고 ‘가져오기’를 누르면 끝이에요.",
    do: async (h) => { await h.wait(300); await h.spot("#paste-preview", "인식된 학생 26명 · 남 13 · 여 13"); await h.wait(3200); await h.unspot(); await h.click(".modal [data-ok]"); } },
  { say: "학생 수에 맞춰 교실 자리 스물여섯 개도 자동으로 만들어져요.", sub: "학생 수에 맞춰 교실 자리 26개도 자동으로 만들어져요.",
    do: async (h) => { await h.move("#page table", { fx: 0.5, fy: 0.12 }); } },
  { say: "별 표시는 리더 학생이에요. 리더는 모둠마다 고르게 나눠 앉혀요.",
    do: async (h) => { await h.move('#page tbody tr:first-child [data-act="leader"]'); await h.spot('#page tbody tr:first-child [data-act="leader"]', "★ 리더", 6); } },
  { say: "칠판 글씨가 잘 안 보이는 박도윤 학생은 자리 배려 칸에서 앞 두 줄을 골라요.", sub: "칠판 글씨가 잘 안 보이는 박도윤 학생은 ‘자리 배려’ 칸에서 ‘앞 2줄’을 골라요.",
    do: async (h) => { await h.unspot(); await h.setValue('#page tbody tr:nth-child(3) select[data-on="front"]', "2"); await h.spot('#page tbody tr:nth-child(3) select[data-on="front"]', "앞 2줄 · 시력", 6); } },
  { say: "이런 배려 정보는 학생에게 보여 주는 화면에서는 보이지 않으니 안심하세요.", do: async (h) => { await h.wait(1500); await h.unspot(); } },

  /* ---------------- 2. 교실 설계 ---------------- */
  { chapter: { num: "02", title: "교실 설계", desc: "학생 수에 맞춘 자리 · 남녀 짝" } },
  { say: "다음은 교실 모양이에요. 교실 자리 메뉴에서 교실 설계 탭을 눌러요.",
    do: async (h) => { await h.go("room"); await h.click('#page [data-act="tab"][data-t="design"]'); } },
  { say: "위쪽 도구 막대에서 줄과 분단, 짝 크기를 정하고, 2인 짝이나 모둠 대형도 한 번에 고를 수 있어요.",
    do: async (h) => { await h.spot("#page .design-bar", ""); await h.move('#page .design-bar [data-act="preset"]'); } },
  { say: "남녀 짝으로 앉히려면 짝끼리 남녀를 눌러요. 파란 자리는 남학생, 분홍 자리는 여학생 자리예요.", sub: "남녀 짝으로 앉히려면 ‘짝끼리 남녀’를 눌러요. 파란 자리는 남학생, 분홍 자리는 여학생 자리예요.",
    do: async (h) => { await h.unspot(); await h.click('#page [data-act="pattern"][data-p="pair"]', { after: 700 }); await h.spot("#page .room.edit .room-grid", ""); } },
  { say: "자리를 직접 클릭하거나 드래그해서 칠할 수도 있어요.",
    do: async (h) => { await h.unspot(); await h.spot("#page .brush", "칠할 색 고르기 → 자리 클릭·드래그", 6); } },

  /* ---------------- 3. 자리 배치 ---------------- */
  { chapter: { num: "03", title: "자리 배치", desc: "조건에 맞춰 자동으로" } },
  { say: "이제 자리 배치 탭에서 배치하기를 눌러 볼게요.",
    do: async (h) => { await h.click('#page [data-act="tab"][data-t="arrange"]', { after: 600 }); await h.click('#page [data-act="generate"]', { after: 900 }); } },
  { say: "남녀 짝, 리더 분산, 앞자리 배려까지 여러 조건을 함께 지키는 배치를 순식간에 찾아 줘요.",
    do: async (h) => { await h.spot("#page .room .room-grid", ""); } },
  { say: "배치 점검에서는 지키지 못한 조건이 있는지 바로 확인할 수 있어요.",
    do: async (h) => { await h.unspot(); await h.spot("#page .result-summary", "배치 점검"); } },
  { say: "두 학생의 자리를 차례로 누르면 일대일로 맞바뀌어요.", sub: "두 학생의 자리를 차례로 누르면 1:1로 맞바뀌어요.",
    do: async (h) => { await h.unspot(); await markSeat(h, 3); await h.click('[data-vc="1"]', { after: 500 }); await markSeat(h, 14); await h.click('[data-vc="1"]', { after: 600 }); } },
  { say: "다른 배치를 원하면 자리표 아래 다시 배치하기를 누르면 돼요.", sub: "다른 배치를 원하면 자리표 아래 ‘다시 배치하기’를 누르면 돼요.",
    do: async (h) => { await h.click('#page .room-actions [data-act="generate"]', { after: 800 }); } },

  /* ---------------- 4. 자리 뽑기 게임 ---------------- */
  { chapter: { num: "04", title: "자리 뽑기 게임", desc: "학생들이 가장 좋아하는 기능" } },
  { say: "학생들과 함께 자리를 정하고 싶다면 자리 뽑기 게임을 켜 보세요.",
    do: async (h) => { await h.click('#page .room-actions [data-act="game"]', { after: 400 }); await h.waitFor("document.querySelector('#g-start2')", 4000); } },
  { say: "시작하기를 누르면 이름이 적힌 공이 핀볼 판을 통통 튕기다가 자기 자리로 쏙 들어가요.",
    do: async (h) => { await h.js(`(() => { const b = document.querySelectorAll("#g-speed button")[1]; b && b.click(); return 1; })()`); await h.click("#g-start2", { after: 300 }); await h.moveTo(1400, 760, 800); } },
  { say: "전자칠판에 전체 화면으로 띄우면 아이들이 정말 좋아해요.",
    do: async (h) => { await h.wait(1200); await h.spot("#g-full", "전체 화면", 6); await h.wait(1800); await h.unspot(); } },
  { say: "마음에 들 때까지 몇 번이든 다시 뽑을 수 있어요.",
    do: async (h) => { await h.spot("#g-start", "↻ 다시 뽑기", 6); await h.wait(1800); await h.unspot(); await h.moveTo(1400, 760, 600); } },
  { say: "모든 공이 자리를 찾으면 이 자리로 확정을 눌러요. 결과가 자리표에 그대로 들어가요.", sub: "모든 공이 자리를 찾으면 ‘이 자리로 확정’을 눌러요. 결과가 자리표에 그대로 들어가요.",
    do: async (h) => { await h.waitFor("document.querySelector('#g-apply') && !document.querySelector('#g-apply').hidden", 60000); await h.wait(600); await h.click("#g-apply", { after: 900 }); } },

  /* ---------------- 5. 저장 · 크게 보기 · 인쇄 ---------------- */
  { chapter: { num: "05", title: "저장 · 크게 보기 · 인쇄", desc: "다음 달을 위한 기록과 출력" } },
  { say: "정한 자리는 기록으로 저장해 두세요. 다음에 자리를 바꿀 때 오늘의 짝과 자리를 피해서 배치해요.", sub: "정한 자리는 ‘기록으로 저장’해 두세요. 다음에 자리를 바꿀 때 오늘의 짝과 자리를 피해서 배치해요.",
    do: async (h) => { await saveHistory(h, "3월 자리"); } },
  { say: "크게 보기를 누르면 전자칠판에 자리표를 크게 띄울 수 있어요. 여기서도 바로 다시 배치하거나 게임을 할 수 있어요.", sub: "‘크게 보기’를 누르면 전자칠판에 자리표를 크게 띄울 수 있어요. 여기서도 바로 다시 배치하거나 게임을 할 수 있어요.",
    do: async (h) => { await h.click('#page [data-act="present-on"]', { after: 900 }); await h.moveTo(1300, 300, 900); await h.wait(2600); await h.click('[data-act="present-off"]', { after: 600 }); } },
  { say: "인쇄를 누르면 칠판 쪽에서 본 학생 시점과, 교탁에서 본 교사 시점을 함께 뽑을 수 있어요.",
    do: async (h) => { await h.click('#page .room-actions [data-act="print"], #page [data-act="print"]', { after: 600 }); await h.click('.modal [data-v="both"]', { after: 200 }); await h.cursor(false); await h.printPreview(2, 2400); } },
  { say: "PDF로 저장할 때는 파일 이름에 반 이름과 날짜가 들어가서 나중에 찾기도 쉬워요.", sub: "PDF로 저장할 때는 파일 이름에 반 이름과 날짜가 들어가서 나중에 찾기도 쉬워요. (예: 6학년2반_자리표_3월_…)",
    do: async (h) => { await h.wait(2400); await h.printHide(); await h.wait(300); await h.cursor(true); } },

  /* ---------------- 6. 한 달 뒤 ---------------- */
  { chapter: { num: "06", title: "한 달 뒤, 자리 바꾸기", desc: "지난 짝과 겹치지 않게", prep: async (h) => { await h.js("__vcSetDate(2027, 4, 1)"); } } },
  { say: "한 달이 지나 자리를 바꿀 때는 다시 배치하기만 누르면 돼요.", sub: "한 달이 지나 자리를 바꿀 때는 ‘다시 배치하기’만 누르면 돼요.",
    do: async (h) => { await h.click('#page .room-actions [data-act="generate"]', { after: 900 }); } },
  { say: "배치 점검에 이전 짝 중복 0, 같은 자리 0이 나오면 지난달과 겹치지 않는 새 자리예요.", sub: "배치 점검에 ‘이전 짝 중복 0 · 같은 자리 0’이 나오면 지난달과 겹치지 않는 새 자리예요.",
    do: async (h) => { await h.spot("#page .result-summary", "이전 짝 중복 0 · 같은 자리 0"); } },
  { say: "다시 기록으로 저장해 두면, 기록이 쌓일수록 1년 내내 같은 짝과 같은 자리를 자연스럽게 피해 가요.",
    do: async (h) => { await h.wait(800); await h.unspot(); await saveHistory(h, "4월 자리"); } },

  /* ---------------- 7. 연간 계획 ---------------- */
  { chapter: { num: "07", title: "연간 계획", desc: "3월~12월 자리를 한 번에, 공평하게" } },
  { say: "아예 1년 치 자리를 미리 정해 두고 싶다면 연간 계획을 열어요.", do: async (h) => { await h.go("plan"); } },
  { say: "자리를 바꿀 달을 고르고 공평 계획 만들기를 누르면,", sub: "자리를 바꿀 달을 고르고 ‘공평 계획 만들기’를 누르면,",
    do: async (h) => { await h.spot("#page .month-picker", "바꿀 달 고르기"); await h.wait(1600); await h.unspot(); await h.click('#page .split [data-act="generate"], #page [data-act="generate"]', { after: 300 }); } },
  { say: "매달 다른 짝을 만나고 앞과 뒤, 가운데에 골고루 앉도록 계획을 짜 줘요. 공평성 점검에서 짝 중복이 0회인지 바로 확인할 수 있어요.",
    sub: "매달 다른 짝을 만나고 앞과 뒤, 가운데에 골고루 앉도록 계획을 짜 줘요. ‘공평성 점검’에서 짝 중복이 0회인지 바로 확인할 수 있어요.",
    do: async (h) => { await h.waitFor("document.querySelector('#page .kpis')", 20000); await h.wait(300); await h.spot("#page .kpis", "공평성 점검"); } },
  { say: "마음에 들지 않는 달은 직접 고친 뒤 잠가 두면, 계획을 다시 만들어도 그대로 지켜져요.",
    do: async (h) => { await h.unspot(); await h.spot('#page .month-card:first-child [data-act="lock"]', "이 달 잠그기", 6); await h.move('#page .month-card:first-child [data-act="edit-month"]'); } },
  { say: "학생용 출력물을 누르면 아이들이 이해하기 쉬운 안내문과 자리표, 학생별 카드를 인쇄할 수 있어요.", sub: "‘학생용 출력물’을 누르면 아이들이 이해하기 쉬운 안내문과 자리표, 학생별 카드를 인쇄할 수 있어요.",
    do: async (h) => { await h.unspot(); await h.scrollTop(0); await h.click('#page [data-act="kids-print"]', { after: 3400 }); await h.js(`(() => { const b = document.querySelector(".modal [data-close]"); b ? b.click() : document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); return 1; })()`); } },

  /* ---------------- 8. 짝 순환 ---------------- */
  { chapter: { num: "08", title: "짝 순환", desc: "1년 동안 모든 친구와 한 번씩 짝" } },
  { say: "1년 동안 모든 친구와 한 번씩 짝이 되게 하고 싶다면 짝 순환 탭을 이용해요.",
    do: async (h) => { await h.scrollTop(0); await h.click('#page [data-act="ptab"][data-t="rotation"]', { after: 600 }); } },
  { say: "짝 방식에서 남녀 짝을 고르면, 남학생 열세 명과 여학생 열세 명이 서로 한 번씩 모두 짝이 돼요.", sub: "짝 방식에서 ‘남녀 짝’을 고르면, 남학생 13명과 여학생 13명이 서로 한 번씩 모두 짝이 돼요.",
    do: async (h) => { await h.click('#page [data-act="rot-mode"][data-v="mixed"]', { after: 500 }); await h.spot("#page .split .seg.block", ""); await h.wait(1500); await h.unspot(); } },
  { say: "시작일과 끝나는 날, 여름방학을 확인하고, 추석 연휴처럼 쉬는 날을 적어 넣어요.",
    do: async (h) => { await h.spot('#page input[data-on="rot-start"]', "시작일 · 끝나는 날", 6); await h.wait(1300); await h.unspot(); await h.type('#page textarea[data-on="rot-hol"]', "2027-09-14, 2027-09-15, 2027-09-16", { cps: 18 }); } },
  { say: "짝 순환 계획 만들기를 누르면, 등교일을 계산해서 자리 바꾸는 날을 자동으로 정해 줘요.", sub: "‘짝 순환 계획 만들기’를 누르면, 등교일을 계산해서 자리 바꾸는 날을 자동으로 정해 줘요.",
    do: async (h) => { await h.click('#page [data-act="rot-generate"]', { after: 300 }); await h.waitFor("document.querySelector('#page table.sched')", 20000); await h.wait(300); await h.spot("#page .kpis", "모든 짝을 한 번씩 만나는지 확인"); await h.wait(1800); await h.unspot(); await h.spot("#page table.sched", ""); } },
  { say: "자리 바꾸는 날이 되면 일정표의 의자 버튼을 눌러 교실 자리로 바로 불러오면 끝이에요.",
    do: async (h) => { await h.unspot(); await h.spot('#page [data-act="rot-load"]', "교실 자리로 불러오기", 6); } },

  /* ---------------- 9. 버스 자리 ---------------- */
  { chapter: { num: "09", title: "체험학습 버스 자리", desc: "버스별 인원 나누기와 좌석" } },
  { say: "체험학습 날에는 버스 자리 메뉴를 열어요. 버스 추가를 눌러 2호차를 만들고,", sub: "체험학습 날에는 ‘버스 자리’ 메뉴를 열어요. ‘버스 추가’를 눌러 2호차를 만들고,",
    do: async (h) => { await h.unspot(); await h.go("bus"); await h.click('#page [data-act="add-bus"]', { after: 600 }); } },
  { say: "남은 학생만 버스별로 나눠 넣기를 누르면 남녀가 고르게 나뉘어요. 특정 학생은 끌어서 옮기면 돼요.", sub: "‘남은 학생만 버스별로 나눠 넣기’를 누르면 남녀가 고르게 나뉘어요. 특정 학생은 끌어서 옮기면 돼요.",
    do: async (h) => { await h.click('#page [data-act="fill-rest"][data-m="balanced"]', { after: 700 }); await h.spot("#page .list-item[data-bus]", ""); await h.wait(1600); await h.unspot(); } },
  { say: "좌석 배치 탭에서 짝 성별을 고르고 좌석 배치하기를 누르면 버스 좌석표가 완성돼요.", sub: "‘좌석 배치’ 탭에서 짝 성별을 고르고 ‘좌석 배치하기’를 누르면 버스 좌석표가 완성돼요.",
    do: async (h) => { await h.scrollTop(0); await h.click('#page .tabs [data-act="tab"][data-t="seats"], #page [data-act="tab"][data-t="seats"]', { after: 600 }); await h.click('#page [data-act="pair-rule"][data-v="same"]', { after: 400 }); await h.click('#page [data-act="seat-all"]', { after: 700 }); await h.spot("#page .bus", ""); } },

  /* ---------------- 10. 모둠 · 팀 ---------------- */
  { chapter: { num: "10", title: "모둠 · 팀 편성", desc: "6인 1조도 남녀·리더 고르게" } },
  { say: "모둠 활동은 모둠·팀 메뉴에서 해요. 여섯 명씩 한 조를 고르고 랜덤 편성을 누르면,", sub: "모둠 활동은 ‘모둠·팀’ 메뉴에서 해요. 6명씩 한 조를 고르고 ‘랜덤 편성’을 누르면,",
    do: async (h) => { await h.unspot(); await h.go("teams"); await h.click('#page [data-act="quick-size"][data-n="6"]', { after: 400 }); await h.click('#page [data-act="random"]', { after: 700 }); } },
  { say: "남녀와 리더가 팀마다 고르게 섞인 모둠이 만들어져요.", do: async (h) => { await h.spot("#page .board-cols", ""); } },
  { say: "학생 이름을 끌어서 다른 팀으로 옮기고, 별을 눌러 팀장을 정할 수도 있어요.",
    do: async (h) => { await h.unspot(); await h.drag("#page .board-cols .team:nth-child(1) .chip:last-child", "#page .board-cols .team:nth-child(2) .team-body", { fy: 0.85 }); await h.click("#page .board-cols .team:nth-child(2) .chip:first-child .lead-btn", { after: 500 }); } },

  /* ---------------- 11. 1인 1역 ---------------- */
  { chapter: { num: "11", title: "1인 1역 배정", desc: "달마다 공평하게 돌아가며" } },
  { say: "1인 1역도 공평하게 돌릴 수 있어요. 역할 배정 메뉴의 역할 설정에서 역할 이름과 인원을 정하고,", sub: "1인 1역도 공평하게 돌릴 수 있어요. ‘역할 배정’ 메뉴의 ‘역할 설정’에서 역할 이름과 인원을 정하고,",
    do: async (h) => { await h.go("roles"); await h.click('#page [data-act="tab"][data-t="edit"]', { after: 600 }); } },
  { say: "학생 수에 맞추기를 누른 다음, 월별 순환으로 역할 배정하기를 누르면,", sub: "‘학생 수에 맞추기’를 누른 다음, ‘월별 순환’으로 ‘역할 배정하기’를 누르면,",
    do: async (h) => { await h.click('#page [data-act="fit"]', { after: 500 }); await h.click('#page [data-act="mode"][data-v="monthly"]', { after: 400 }); await h.click('#page [data-act="assign"]', { after: 900 }); } },
  { say: "달마다 아직 해 보지 않은 역할이 먼저 돌아가요. 배정 결과에서 달을 골라 게시용으로 인쇄하면 돼요.",
    do: async (h) => { await h.click('#page .tabs [data-act="tab"][data-t="result"], #page [data-act="tab"][data-t="result"]', { after: 600 }); await h.click('#page [data-act="view"][data-m="4"]', { after: 600 }); await h.spot("#page .role-card", ""); } },

  /* ---------------- 12. 교사 설정 ---------------- */
  { chapter: { num: "12", title: "교사 설정", desc: "학생에게는 보이지 않는 배치 규칙" } },
  { say: "이번에는 선생님만 볼 수 있는 교사 설정이에요.", do: async (h) => { await h.unspot(); await h.go("teacher"); } },
  { say: "자주 다투는 두 학생은 떨어뜨리기에서 고르고 근처 금지로 정하면, 짝은 물론 앞뒤 자리까지 피해요.", sub: "자주 다투는 두 학생은 ‘떨어뜨리기’에서 고르고 ‘근처 금지’로 정하면, 짝은 물론 앞뒤 자리까지 피해요.",
    do: async (h) => {
      await h.click('#page [data-act="sep-level"][data-l="3"]', { after: 400 });
      await h.setValue("#sep-a", await sid(h, "정시우")); await h.setValue("#sep-b", await sid(h, "조하준"));
      await h.click('#page [data-act="add-sep"]', { after: 500 });
    } },
  { say: "도움이 필요한 학생은 함께 앉히기로 도우미 친구와 짝을 지어 줄 수 있어요.", sub: "도움이 필요한 학생은 ‘함께 앉히기’로 도우미 친구와 짝을 지어 줄 수 있어요.",
    do: async (h) => { await h.setValue("#tog-a", await sid(h, "한예준")); await h.setValue("#tog-b", await sid(h, "오수아")); await h.click('#page [data-act="add-tog"]', { after: 500 }); } },
  { say: "조건끼리 부딪힐 때는 우선순위대로 지켜요. 화살표로 순서를 바꿀 수 있고, 자리 고정과 앞자리 배려도 여기서 정해요.",
    do: async (h) => { await h.spot("#page .prio", "조건 우선순위"); } },
  { say: "교실 자리에서 다시 배치하면, 배치 점검에서 규칙이 잘 지켜졌는지 확인할 수 있어요.",
    do: async (h) => { await h.unspot(); await h.go("room"); await h.click('#page .room-actions [data-act="generate"]', { after: 900 }); await h.spot("#page .result-summary", "규칙 위반 0"); } },

  /* ---------------- 13. 학생 화면 ---------------- */
  { chapter: { num: "13", title: "학생 화면", desc: "교사 기능은 감쪽같이 숨김" } },
  { say: "수업 중에 TV로 띄울 때는 왼쪽 아래 학생 화면을 눌러요.", sub: "수업 중에 TV로 띄울 때는 왼쪽 아래 ‘학생 화면’을 눌러요.",
    do: async (h) => { await h.unspot(); await h.click('#sidebar [data-act="to-student"]', { after: 700 }); if (await h.waitFor(`document.querySelector(".modal [data-ok]")`, 2000)) await h.click(".modal [data-ok]", { after: 700 }); } },
  { say: "교사 설정과 배려 정보가 모두 사라져서, 학생들은 이런 기능이 있는지도 알 수 없어요.",
    do: async (h) => { await h.spot("#sidebar", "학생에게 필요한 메뉴만"); await h.wait(2200); await h.unspot(); await h.move("#page .room .room-grid"); } },
  { say: "선생님 화면으로 돌아올 때는 화면 위쪽 큰 제목을 빠르게 세 번 누르면 돼요.",
    do: async (h) => { const p = await h.move("#page .page-head h1", { fx: 0.3 }); if (p) { for (let i = 0; i < 3; i++) { await h.clickAt(p.x, p.y); await h.wait(170); } } await h.wait(600); } },

  /* ---------------- 14. 기록 · 백업 ---------------- */
  { chapter: { num: "14", title: "기록 · 백업 · 자료 잠금", desc: "자동 저장과 암호화" } },
  { say: "모든 자료는 자동으로 저장되고, 기록·백업 화면에서 언제든 예전 상태로 되돌릴 수 있어요.", sub: "모든 자료는 자동으로 저장되고, ‘기록·백업’ 화면에서 언제든 예전 상태로 되돌릴 수 있어요.",
    do: async (h) => { await h.go("data"); await h.spot('#page [data-act="restore"]', "이 시점으로 되돌리기", 6); } },
  { say: "여러 사람이 함께 쓰는 컴퓨터라면 자료 잠금을 켜 두세요. 비밀번호로 학생 자료를 암호화해서 보관해요.", sub: "여러 사람이 함께 쓰는 컴퓨터라면 ‘자료 잠금’을 켜 두세요. 비밀번호로 학생 자료를 암호화해서 보관해요.",
    do: async (h) => { await h.unspot(); await h.spot('#page [data-act="enc-on"]', "자료 잠금 (암호화)", 6); } },
  { say: "전체 백업 파일로 저장하면 다른 컴퓨터로도 쉽게 옮길 수 있어요.",
    do: async (h) => { await h.unspot(); await h.spot('#page .page-head [data-act="export-all"]', "전체 백업 내보내기", 6); } },

  /* ---------------- 15. 마무리 ---------------- */
  { chapter: { num: "15", title: "도움말과 마무리", desc: "내려받기 · 오류 신고" } },
  { say: "사용하다 궁금한 점은 도움말에서 그림 설명과 따라 하기 예시로 확인할 수 있어요.",
    do: async (h) => { await h.unspot(); await h.go("help"); await h.wait(500); await h.spot("#page .chip-btn", ""); await h.wait(300); await h.js(`(() => { const b = document.querySelector("#page .chip-btn"); return b ? 1 : 0; })()`); await h.unspot(); await h.spot('#page a[href*="releases/download"]', "Mac · Windows 내려받기", 6); } },
  { say: "불편한 점이나 바라는 기능은 오류 신고 버튼으로 바로 보내 주세요.", sub: "불편한 점이나 바라는 기능은 ‘오류 신고’ 버튼으로 바로 보내 주세요.",
    do: async (h) => { await h.unspot(); await h.spot('#sidebar [data-act="bug-report"]', "🐞 오류 신고 · 개선 요청", 6); } },
  { say: "짝꿍 플래너는 웹에서 바로 쓰거나, 맥과 윈도우 버전을 무료로 내려받을 수 있어요. 주소는 화면과 영상 설명에 적어 둘게요.",
    sub: `웹에서 바로: ${WEB} · Mac·Windows 무료 다운로드는 도움말에서`,
    do: async (h) => { await h.unspot(); await h.cursor(false); await h.card(`<div class="logo">${await h.js("VC.logo()")}</div><h1>짝꿍 플래너</h1><p>무료 · 웹 · Mac · Windows</p><div class="small"><span class="pill">🌐 ${WEB}</span><br><span class="pill">⬇️ Mac · Windows — 도움말 → 내려받기</span></div>`); } },
  { say: "만든 사람은 다있쌤 로디예요. 다른 수업 도구도 화면에 보이는 주소에서 만나 보세요.", sub: "만든 사람: 다있쌤 로디 · 다른 유틸리티: hwansang.kr/tools",
    do: async (h) => { await h.card(`<div class="logo">${await h.js("VC.logo()")}</div><h1>짝꿍 플래너</h1><p>만든 사람 · 다있쌤 로디</p><div class="small"><span class="pill">🌐 ${WEB}</span><span class="pill">🧰 hwansang.kr/tools</span></div>`); } },
  { say: "짝꿍 플래너와 함께 공평하고 즐거운 자리 바꾸기 하세요. 감사합니다!" },
];
