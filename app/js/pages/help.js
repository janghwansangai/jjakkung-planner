/* 도움말 — 사용 방법 · 자주 묻는 질문 · 만든 사람 · 오류 신고 · 업데이트 */
(function () {
  const { icon } = U;
  const TOOLS = "https://hwansang.kr/tools";
  const SECTIONS = [
    ["start", "🚀", "처음 시작하기", [
      "<b>학생 명단</b>에서 엑셀의 번호·이름·성별 칸을 복사(Ctrl+C)한 뒤 화면에서 <b>Ctrl+V</b>(맥 ⌘+V) → 미리보기 확인 → 가져오기",
      "자리는 <b>학생 수만큼 자동</b>으로 켜져요(24명 → 24자리). 배열을 바꾸려면 <b>교실 자리 → 교실 설계</b>",
      "<b>교실 자리</b>에서 조건을 고르고 <b>자리 배치하기</b> (또는 🎯 자리 뽑기 게임)",
      "마음에 들면 <b>기록으로 저장</b> → 다음 배치 때 이전 짝·같은 자리를 자동으로 피해요",
    ]],
    ["roster", "👩‍🎓", "학생 명단", [
      "엑셀·한글 표를 그대로 붙여넣기: 열 순서가 달라도, 머리글(번호·이름·성별·리더)이 있어도 알아서 인식",
      "성별(남/여), 리더 ★, 자리 배려(앞 1~3줄·가운데), 메모는 칸에서 바로 바꿀 수 있어요",
      "삭제: 행의 휴지통 · 체크박스로 골라 <b>선택한 N명 삭제</b> · 위쪽 <b>명단 전체 삭제</b> (지우기 전 자동 백업)",
      "전학·장기결석 학생은 삭제 대신 <b>참여</b>를 끄면 기록이 남아요",
    ]],
    ["room", "🪑", "교실 설계 · 자리 배치", [
      "교실 설계 위쪽 도구 막대: <b>줄 · 분단 · 짝 크기 · 모둠 묶기</b>, 빠른 설정(2인 짝/4인·6인 모둠/시험 대형)",
      "<b>칠하기</b>: 남학생·여학생·자유석·자리 없음을 고른 뒤 좌석을 클릭하거나 끌어서 칠해요. ‘한 번에’로 패턴 적용",
      "자리표 아래 <b>다시 배치하기</b> · <b>자리 뽑기 게임</b> · <b>편집(1:1 교체)</b>",
      "결과에서 두 자리를 차례로 누르거나 끌면 맞바뀌어요. <b>되돌리기</b> 가능",
      "<b>학생 시점/교사 시점</b>(180° 회전), <b>크게 보기</b>(전자칠판 전체 화면, 다시 배치하기 버튼 포함)",
    ]],
    ["game", "🎯", "자리 뽑기 게임", [
      "이름 공이 핀볼 판을 튕기며 떨어져 자기 자리로 쏙! 전체 화면으로 열려요",
      "<b>다시 뽑기</b>는 몇 번이든, 스페이스바로도 시작·다시 뽑기",
      "자리는 모든 조건(고정·앞자리 배려·떨어뜨리기·이전 짝)을 지켜 미리 정해지고, 공이 그 자리로 떨어지게 연출돼요",
      "<b>이 자리로 확정</b>을 누르면 교실 자리에 저장돼요",
    ]],
    ["plan", "📅", "연간 계획 · 짝 순환", [
      "<b>월별 계획</b>: 달을 고르고 ‘공평 계획 만들기’ → 매달 다른 짝, 같은 자리 반복 없음, 앞·뒤·좌·우 골고루",
      "달 카드의 ✏️로 그 달을 직접 편집(편집한 달은 잠금), 🔒로 잠그고 나머지만 다시 만들기",
      "<b>짝 순환</b>: 모든 친구 / 남녀 짝 / 같은 성별끼리 중 고르면 모두가 한 번씩 짝이 되는 순서를 만들어요",
      "시작일·끝나는 날·방학·쉬는 날을 넣으면 <b>자리 바꾸는 날을 등교일로 똑같이 나눠</b> 계산해요 (설·추석 연휴는 직접 입력)",
      "<b>학생용 출력물</b>: 학생이 이해하기 쉬운 안내문, 게시용 자리표, 학생별 자리·짝 카드",
    ]],
    ["etc", "🚌", "버스 · 모둠 · 역할", [
      "<b>버스</b>: 버스마다 줄 수·배열·인솔석을 정하고, ‘남은 학생 모두’ 또는 ‘버스별로 나눠 넣기’ → 좌석 배치",
      "<b>모둠·팀</b>: ‘6인 1조’ 같은 기준으로 랜덤 편성 후 끌어서 조정, 팀장 ★ 지정, 여러 편성 저장",
      "<b>역할</b>: 1인 1역 목록을 고치고 ‘학생 수에 맞추기’ → 월별 순환(해 보지 않은 역할 우선) 또는 한 번 랜덤",
    ]],
    ["teacher", "🛡️", "교사 설정 (학생에게 안 보여요)", [
      "<b>떨어뜨리기</b>(짝·모둠·근처 금지), <b>함께 앉히기</b>(도우미 짝), <b>자리 고정</b>, <b>구역 안에서 임의 배정</b>, <b>앞자리 배려</b>",
      "<b>조건 우선순위</b>: 조건끼리 부딪히면 위의 조건을 먼저 지켜요. ▲▼로 순서를 바꿀 수 있어요",
      "<b>학생 화면</b>: 사이드바 ‘학생 화면’을 누르면 교사 기능의 흔적이 모두 사라져요",
      "교사 화면으로 돌아오기: <b>화면 위 큰 제목(홈은 보라색 배너 제목)을 빠르게 세 번</b> 또는 <b>Alt+Shift+T</b>",
      "<b>PIN 잠금</b>(기본 꺼짐): 교사 설정 → 잠금·학생 화면에서 켜면 교사 설정을 열 때 PIN을 물어요",
    ]],
    ["data", "💾", "저장 · 백업 · 인쇄", [
      "모든 변경은 <b>자동 저장</b>, 10분마다 <b>자동 백업</b>(기록·백업에서 언제든 복원)",
      "<b>자료 잠금(암호화)</b>: 공용 컴퓨터라면 켜 두세요. 비밀번호를 잊으면 복구할 수 없어요",
      "파일 이름은 <b>학급_내용_날짜-시각</b> (예: 우리반_자리표_3월_270302-0840.pdf)",
      "인쇄 창에서 ‘PDF로 저장’을 고르면 PDF 파일로 만들 수 있어요",
    ]],
  ];
  const FAQ = [
    ["학생 자료가 인터넷으로 나가나요?", "아니요. 학생 명단과 자리 자료는 이 컴퓨터(웹은 이 브라우저)에만 저장되고, 인공지능도 쓰지 않아요. 인터넷은 <b>업데이트 확인</b>(GitHub에서 최신 버전 번호만 확인)과 <b>오류 신고</b>(직접 보낼 때, 직접 쓴 내용만)에만 쓰여요."],
    ["조건이 너무 많아 다 못 지키면 어떻게 되나요?", "오류로 멈추지 않고 ‘가장 덜 어긴’ 배치를 만든 뒤, 교사 화면의 <b>배치 점검</b>에 지키지 못한 조건을 이름과 함께 알려 드려요. 배치 전에도 <b>조건 점검</b>으로 미리 알려 줘요."],
    ["학생 화면에서 교사 화면으로 어떻게 돌아가나요?", "화면 위 큰 제목(홈에서는 보라색 배너 제목)을 빠르게 세 번 누르거나, 키보드 Alt+Shift+T를 누르세요. PIN 잠금을 켰다면 PIN을 입력해요."],
    ["다른 컴퓨터로 자료를 옮기고 싶어요.", "기록·백업 → <b>전체 백업 내보내기</b>로 파일을 저장한 뒤, 다른 컴퓨터의 짝꿍 플래너에서 <b>백업 파일 불러오기</b>를 하세요. 맥·윈도우·웹 모두 같은 파일을 써요."],
    ["처음 실행할 때 경고가 떠요.", "유료 코드 서명이 없어서 그래요. 맥은 앱을 오른쪽 클릭 → 열기, 윈도우는 ‘추가 정보 → 실행’을 누르세요."],
    ["새 버전은 어떻게 받나요?", "데스크톱 앱은 켤 때 자동으로 새 버전을 확인해요. 윈도우 설치형은 내려받아 다시 시작하면 설치되고, 맥과 윈도우 포터블은 내려받기 페이지를 열어 드려요. 웹 버전은 늘 최신이에요."],
  ];

  const P = {
    render() {
      const desk = window.desktopAPI;
      return `
      <div class="page-head">
        <div><h1>도움말</h1><p>짝꿍 플래너 사용 방법을 한눈에 정리했어요.</p></div>
        <div class="actions">
          ${desk && desk.checkUpdate ? `<button class="btn" data-act="update">${icon("refresh")}업데이트 확인</button>` : ""}
          <button class="btn" data-act="bug-report">🐞 오류 신고 · 개선 요청</button>
        </div>
      </div>
      <div class="card help-author">
        <div class="ha-logo">${U.logo()}</div>
        <div class="grow">
          <div class="ha-name">짝꿍 플래너 <span class="badge primary">v${window.APP_VERSION || "1.0.0"}</span></div>
          <div class="ha-by">만든 사람 <b>다있쌤 로디</b> · 자리 · 모둠 · 역할 배정</div>
          <div class="small muted">선생님들의 수업과 학급 운영을 돕는 다른 유틸리티도 만나 보세요.</div>
        </div>
        <a class="btn btn-primary" href="${TOOLS}" target="_blank" rel="noopener">${icon("download")}유틸리티 다운로드 · hwansang.kr/tools</a>
      </div>
      <div class="help-toc">${SECTIONS.map(([id, e, t]) => `<button class="chip-btn" data-act="help-jump" data-id="${id}">${e} ${t}</button>`).join("")}<button class="chip-btn" data-act="help-jump" data-id="faq">❓ 자주 묻는 질문</button></div>
      <div class="help-grid">
        ${SECTIONS.map(([id, e, t, items]) => `<div class="card help-sec" id="help-${id}"><div class="card-head"><h3><span class="hs-emo">${e}</span>${t}</h3></div>
          <div class="card-body"><ol class="help-steps">${items.map((x) => `<li>${x}</li>`).join("")}</ol></div></div>`).join("")}
      </div>
      <div class="card" id="help-faq" style="margin-top:16px"><div class="card-head"><h3>❓ 자주 묻는 질문</h3></div>
        <div class="card-body stack" style="gap:8px">${FAQ.map(([q, a]) => `<details class="faq"><summary>${q}</summary><p>${a}</p></details>`).join("")}</div></div>
      <div class="card help-foot" style="margin-top:16px"><div class="card-body row between">
        <div class="small"><b>짝꿍 플래너</b> · 만든 사람 다있쌤 로디 · <a href="${TOOLS}" target="_blank" rel="noopener">hwansang.kr/tools</a><br><span class="muted">글꼴: Pretendard (SIL Open Font License)</span></div>
        <button class="btn btn-sm" data-act="bug-report">🐞 오류 신고</button>
      </div></div>`;
    },
    actions: {
      "help-jump"(el) { const t = document.getElementById("help-" + el.dataset.id); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); },
      update() { if (window.desktopAPI && window.desktopAPI.checkUpdate) { window.desktopAPI.checkUpdate(); UI.toast("업데이트를 확인하는 중이에요", "info"); } },
    },
  };
  UI.register("help", P);
})();
