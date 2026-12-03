/* 도움말 — 내려받기 · 만든 사람 · 따라 해 보기(실제 예시) · 화면별 설명(번호 붙은 화면 캡처) · 자주 묻는 질문 */
(function () {
  const { icon, esc } = U;
  const TOOLS = "https://hwansang.kr/tools";
  const WEB = "https://jjakkung-planner.pages.dev";
  const REPO = "janghwansangai/jjakkung-planner";
  const RELEASES = `https://github.com/${REPO}/releases/latest`;
  const VIDEO = "https://youtu.be/wdWTegsKQH8"; // 소개·사용 방법 영상 (유튜브, 새 탭으로 열기 — 화면에 넣지 않음)
  const VIDEO_CH = [["0:38", "학생 명단"], ["1:21", "교실 설계"], ["1:48", "자리 배치"], ["2:14", "자리 뽑기 게임"], ["2:42", "저장·인쇄"], ["3:15", "자리 바꾸기"], ["3:36", "연간 계획"], ["4:10", "짝 순환"], ["4:42", "버스 자리"], ["5:04", "모둠·팀"], ["5:22", "1인 1역"], ["5:45", "교사 설정"], ["6:18", "학생 화면"], ["6:36", "기록·백업"]];
  const vAt = (t) => { const [m, sec] = t.split(":").map(Number); return `${VIDEO}?t=${m * 60 + sec}`; };
  const C = (n) => "①②③④⑤⑥⑦⑧⑨⑩"[n - 1] || n;
  const shots = () => window.HELP_SHOTS || {};

  const DL = [
    ["mac-arm64", "🍎", "Mac (Apple Silicon)", "M1·M2·M3·M4 맥", /mac-arm64\.dmg$/],
    ["mac-x64", "🍎", "Mac (Intel)", "2020년 이전 인텔 맥", /mac-x64\.dmg$/],
    ["win-setup", "🪟", "Windows 설치형", "자동 업데이트 · 추천", /Setup.*\.exe$/],
    ["win-portable", "🪟", "Windows 포터블", "설치 없이 바로 실행 · USB", /Portable.*\.exe$/],
  ];

  /* 따라 해 보기: 실제 상황 예시 */
  const GUIDES = [
    ["first", "🏫", "3월 2일, 6학년 2반 26명 첫 자리 정하기", "약 10분", [
      ["students", "엑셀 명렬표에서 <b>번호·이름·성별</b> 칸을 드래그해 복사(Ctrl+C) → <b>학생 명단</b> 화면에서 <b>Ctrl+V</b> → 미리보기에서 26명을 확인하고 <b>가져오기</b>. 자리 26개가 자동으로 켜져요."],
      ["students", "칠판 글씨가 잘 안 보이는 <b>박도윤</b>은 같은 줄의 <b>자리 배려</b> 칸에서 <b>앞 2줄</b>을 골라요. (학생에게는 안 보여요)"],
      ["design", "<b>교실 자리 → 교실 설계</b>에서 ‘한 번에’ <b>짝끼리 남녀</b>를 누르면 남녀 짝 자리가 한 번에 정해져요."],
      ["arrange", "<b>자리 배치</b> 탭으로 돌아와 <b>🎯 자리 뽑기 게임</b>을 누르고 전자칠판에 띄워요. 학생들과 함께 ‘다시 뽑기’를 몇 번 한 뒤 <b>이 자리로 확정</b>."],
      ["arrange", "<b>기록으로 저장</b>을 눌러 두면 다음 달에 오늘 짝을 피해요. <b>인쇄</b>에서 ‘두 가지 모두’를 고르면 칠판용(학생 시점)과 교탁용(교사 시점)이 함께 나와요."],
    ]],
    ["month", "🔄", "한 달 뒤, 지난 짝과 겹치지 않게 자리 바꾸기", "약 2분", [
      ["arrange", "<b>교실 자리</b>에서 자리표 아래 <b>다시 배치하기</b>를 눌러요."],
      ["arrange", "오른쪽 <b>배치 점검</b>에 ‘이전 짝 중복 0’이 나오면 성공! 조금 바꾸고 싶은 두 학생은 자리를 차례로 눌러 맞바꿔요."],
      ["arrange", "다시 <b>기록으로 저장</b>. 기록이 쌓일수록 1년 내내 같은 짝·같은 자리를 피해요."],
    ]],
    ["year", "📅", "1년 동안 모든 친구와 한 번씩 짝 되기", "약 5분", [
      ["rotation", "<b>연간 계획 → 짝 순환</b> 탭에서 짝 방식 <b>남녀 짝</b>을 골라요. (남 13·여 13명이면 13번 바뀌어요)"],
      ["rotation", "시작일 <b>3월 2일</b>, 끝나는 날 <b>12월 31일</b>, 여름방학 기간을 넣고, ‘그 밖의 쉬는 날’에 <b>추석 연휴 날짜</b>를 적어요."],
      ["rotation", "<b>짝 순환 계획 만들기</b> → ‘약 15일마다’처럼 바꾸는 날이 자동으로 계산돼요. 일정표에서 날짜를 확인해요."],
      ["plan", "위쪽 <b>학생용 출력물</b>로 안내문과 학생별 ‘짝 순서 카드’를 인쇄해 나눠 줘요."],
      ["rotation", "자리 바꾸는 날마다 일정표의 🪑 버튼(<b>교실 자리로 불러오기</b>)을 누르면 끝!"],
    ]],
    ["trip", "🚌", "체험학습: 버스 2대 + 6인 1조 모둠", "약 5분", [
      ["bus", "<b>버스 자리</b>에서 <b>버스 추가</b>로 2호차를 만들고, 버스마다 줄 수와 인솔 교사석을 맞춰요."],
      ["bus", "<b>남은 학생만 → 버스별로 나눠 넣기</b>를 누르면 남녀가 고르게 나뉘어요. 특정 학생은 끌어서 옮겨요."],
      ["busseat", "<b>2. 좌석 배치</b> 탭에서 짝 성별 ‘같은 성별’ → <b>좌석 배치하기</b> → <b>인쇄</b>."],
      ["teams", "<b>모둠·팀</b>에서 <b>6인 1조</b> → <b>랜덤 편성</b>. 학생을 끌어서 조정하고 ★로 팀장을 정한 뒤 인쇄해요."],
    ]],
    ["care", "🛡️", "자주 다투는 두 학생 떼어 놓기 + 도우미 짝", "약 3분", [
      ["teacher", "<b>교사 설정 → 떨어뜨리기</b>에서 두 학생을 고르고 <b>근처 금지</b>(앞뒤 자리까지 피함) → 규칙 추가."],
      ["teacher", "도움이 필요한 학생은 <b>함께 앉히기</b>로 도우미 친구와 짝을 지어요."],
      ["arrange", "<b>교실 자리 → 다시 배치하기</b>. 규칙이 지켜졌는지는 배치 점검에서 확인해요."],
      ["home", "수업 중 TV에 띄울 땐 사이드바 <b>학생 화면</b>을 눌러요. 교사 설정의 흔적이 모두 사라져요. 돌아올 때는 화면 위 큰 제목을 빠르게 <b>세 번</b>!"],
    ]],
    ["roles", "🧹", "1인 1역을 달마다 공평하게 돌리기", "약 2분", [
      ["roles", "<b>역할 배정 → 역할 설정</b>에서 역할 이름·인원을 고치고 <b>학생 수에 맞추기</b>를 눌러요."],
      ["roles", "<b>월별 순환</b>으로 <b>역할 배정하기</b> → 달마다 해 보지 않은 역할이 먼저 돌아가요."],
      ["roles", "<b>배정 결과</b>에서 달을 고르고 게시용으로 인쇄해요. 학생을 끌어서 역할을 바꿀 수도 있어요."],
    ]],
  ];

  const FAQ = [
    ["학생 자료가 인터넷으로 나가나요?", "아니요. 학생 명단과 자리 자료는 이 컴퓨터(웹은 이 브라우저)에만 저장되고, 인공지능도 쓰지 않아요. 인터넷은 <b>업데이트 확인</b>(최신 버전 번호만)과 <b>오류 신고</b>(직접 보낼 때, 직접 쓴 내용만)에만 쓰여요."],
    ["웹 버전과 설치형은 뭐가 달라요?", `기능은 똑같아요. <b>웹</b>(${WEB.replace("https://", "")})은 설치 없이 바로 쓰고 자료는 그 브라우저에 저장돼요. <b>설치형</b>은 문서 폴더에 자동 백업 파일까지 남겨 더 안전해요. 두 버전 사이에는 ‘전체 백업 내보내기 → 불러오기’로 옮겨요.`],
    ["조건이 너무 많아 다 못 지키면 어떻게 되나요?", "멈추지 않고 ‘가장 덜 어긴’ 배치를 만든 뒤, 교사 화면의 <b>배치 점검</b>에 지키지 못한 조건을 이름과 함께 알려 드려요. 어떤 조건을 먼저 지킬지는 <b>교사 설정 → 조건 우선순위</b>에서 정해요."],
    ["학생 화면에서 교사 화면으로 어떻게 돌아가나요?", "화면 위 큰 제목(홈에서는 보라색 배너 제목)을 빠르게 세 번 누르거나, 키보드 Alt+Shift+T. PIN 잠금을 켰다면 PIN을 입력해요."],
    ["처음 실행할 때 경고가 떠요.", "유료 코드 서명이 없어서 그래요. 맥은 앱을 <b>오른쪽 클릭 → 열기 → 열기</b>, 윈도우는 SmartScreen 창에서 <b>추가 정보 → 실행</b>을 누르세요."],
    ["새 버전은 어떻게 받나요?", "설치형은 켤 때 새 버전을 확인해요. 윈도우 설치형은 내려받은 뒤 다시 시작하면 설치되고, 맥과 윈도우 포터블은 내려받기 페이지를 열어 드려요. 웹 버전은 늘 최신이에요."],
  ];

  /* 번호 붙은 화면 캡처 */
  function figure(id, big) {
    const s = shots()[id]; if (!s) return "";
    return `<figure class="shot ${big ? "big" : ""}" ${big ? "" : `data-act="shot-zoom" data-id="${id}" title="눌러서 크게 보기"`}>
      <div class="shot-img" style="aspect-ratio:1280/${Math.round(1280 * s.ratio)}"><img src="help/img/${id}.jpg" alt="${esc(s.title)} 화면" loading="lazy" decoding="async">
        ${s.pins.map((p, i) => `<span class="pin" style="left:${p.x}%;top:${p.y}%">${i + 1}</span>`).join("")}</div>
      ${big ? "" : `<figcaption>${icon("zoom")}눌러서 크게 보기</figcaption>`}</figure>`;
  }
  const pinList = (id) => `<ol class="pin-list">${(shots()[id] || { pins: [] }).pins.map((p, i) => `<li><span class="pin-n">${i + 1}</span>${esc(p.text)}</li>`).join("")}</ol>`;

  const P = {
    render() {
      const desk = window.desktopAPI, S = shots();
      const order = ["home", "students", "design", "arrange", "game", "plan", "rotation", "bus", "busseat", "teams", "roles", "teacher", "data"].filter((k) => S[k]);
      return `
      <div class="page-head">
        <div><h1>도움말</h1><p>그림을 보며 따라 하면 누구나 쉽게 쓸 수 있어요.</p></div>
        <div class="actions">
          ${desk && desk.checkUpdate ? `<button class="btn" data-act="update">${icon("refresh")}업데이트 확인</button>` : ""}
          <button class="btn" data-act="bug-report">🐞 오류 신고 · 개선 요청</button>
        </div>
      </div>

      <div class="card help-video">
        <a class="hv-thumb" href="${VIDEO}" target="_blank" rel="noopener" aria-label="소개·사용 방법 영상 보기 (유튜브, 새 탭)"><img src="help/img/video.jpg" alt="짝꿍 플래너 소개 영상" width="640" height="360" decoding="async"><span class="hv-play" aria-hidden="true"></span><span class="hv-len">7:37</span></a>
        <div class="hv-body">
          <div class="hv-title">🎬 소개 · 사용 방법 영상</div>
          <div class="small muted">실제 화면으로 처음부터 따라 해 보세요. 학생 명단 넣기부터 자리 배치, 모둠·역할, 백업까지 7분이면 끝나요.</div>
          <div class="hv-row">
            <a class="btn btn-primary btn-sm" href="${VIDEO}" target="_blank" rel="noopener">▶ 유튜브에서 보기</a>
            <span class="help" style="margin:0">새 탭으로 열려요</span>
          </div>
          <div class="hv-ch"><span class="label">바로 보기</span>${VIDEO_CH.map(([t, n]) => `<a class="chip-btn" href="${vAt(t)}" target="_blank" rel="noopener"><b>${t}</b> ${n}</a>`).join("")}</div>
        </div>
      </div>

      <div class="help-top">
        <div class="card help-author">
          <div class="ha-logo">${U.logo()}</div>
          <div class="grow">
            <div class="ha-name">짝꿍 플래너 <span class="badge primary">v${window.APP_VERSION || "1.0.0"}</span></div>
            <div class="ha-by">만든 사람 <b>다있쌤 로디</b></div>
            <div class="small muted">자리 · 모둠 · 역할 배정을 공평하고 재미있게. 수업과 학급 운영을 돕는 다른 유틸리티도 만나 보세요.</div>
            <a class="btn btn-primary btn-sm" style="margin-top:10px" href="${TOOLS}" target="_blank" rel="noopener">${icon("download")}유틸리티 다운로드 · hwansang.kr/tools</a>
          </div>
        </div>
        <div class="card help-dl">
          <div class="card-head"><h3>${icon("download")}짝꿍 플래너 내려받기</h3><span class="sub" id="dl-ver">무료</span></div>
          <div class="card-body">
            <div class="dl-grid">${DL.map(([k, e, t, d]) => `<a class="dl-btn" data-dl="${k}" href="${RELEASES}" target="_blank" rel="noopener"><span class="dl-e">${e}</span><span><b>${t}</b><small>${d}</small></span>${icon("download")}</a>`).join("")}</div>
            <div class="row between small" style="margin-top:10px">
              <span>🌐 설치 없이 웹에서: <a href="${WEB}" target="_blank" rel="noopener">${WEB.replace("https://", "")}</a></span>
              <a href="${RELEASES}" target="_blank" rel="noopener">모든 버전 보기 →</a>
            </div>
            <p class="help" style="margin:6px 0 0">처음 실행 시 경고가 뜨면 — 맥: 오른쪽 클릭 → 열기 / 윈도우: 추가 정보 → 실행</p>
          </div>
        </div>
      </div>

      <div class="help-toc">
        <span class="label">따라 해 보기</span>${GUIDES.map(([id, e, t]) => `<button class="chip-btn" data-act="help-jump" data-id="g-${id}">${e} ${t.replace(/^[^,]*, /, "")}</button>`).join("")}
      </div>
      <div class="help-toc">
        <span class="label">화면별 설명</span>${order.map((k) => `<button class="chip-btn" data-act="help-jump" data-id="s-${k}">${esc(S[k].title)}</button>`).join("")}<button class="chip-btn" data-act="help-jump" data-id="faq">❓ 자주 묻는 질문</button>
      </div>

      <h2 class="help-h2">🧭 따라 해 보기 — 실제 예시</h2>
      <div class="stack" style="gap:16px">${GUIDES.map(([id, e, t, time, steps]) => `<div class="card guide" id="help-g-${id}">
        <div class="card-head"><h3><span class="hs-emo">${e}</span>${t}</h3><span class="badge">${time}</span></div>
        <div class="card-body guide-body">
          <ol class="guide-steps">${steps.map(([shot, txt], i) => `<li><span class="gs-n">${i + 1}</span><div>${txt} ${S[shot] ? `<button class="gs-see" data-act="shot-zoom" data-id="${shot}">${icon("zoom")}${esc(S[shot].title)} 화면 보기</button>` : ""}</div></li>`).join("")}</ol>
          ${figure(steps[0][0])}
        </div></div>`).join("")}</div>

      <h2 class="help-h2">🖼️ 화면별 설명</h2>
      <div class="stack" style="gap:16px">${order.map((k) => `<div class="card help-sec" id="help-s-${k}">
        <div class="card-head"><h3>${esc(S[k].title)}</h3></div>
        <div class="card-body"><p class="small" style="margin:0 0 12px;color:var(--text-2)">${esc(S[k].desc)}</p>
          <div class="shot-row">${figure(k)}${pinList(k)}</div></div></div>`).join("")}</div>

      <div class="card" id="help-faq" style="margin-top:16px"><div class="card-head"><h3>❓ 자주 묻는 질문</h3></div>
        <div class="card-body stack" style="gap:8px">${FAQ.map(([q, a]) => `<details class="faq"><summary>${q}</summary><p>${a}</p></details>`).join("")}</div></div>
      <div class="card help-foot" style="margin-top:16px"><div class="card-body row between">
        <div class="small"><b>짝꿍 플래너</b> · 만든 사람 다있쌤 로디 · <a href="${TOOLS}" target="_blank" rel="noopener">hwansang.kr/tools</a> · <a href="https://github.com/${REPO}" target="_blank" rel="noopener">GitHub</a><br><span class="muted">글꼴: Pretendard (SIL Open Font License)</span></div>
        <button class="btn btn-sm" data-act="bug-report">🐞 오류 신고</button>
      </div></div>`;
    },
    after() { loadDownloads(); },
    actions: {
      "help-jump"(el) { const t = document.getElementById("help-" + el.dataset.id); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); },
      "shot-zoom"(el) {
        const id = el.dataset.id, s = shots()[id]; if (!s) return;
        UI.modal({ title: s.title, size: "wide", body: `<p class="small muted" style="margin-top:0">${esc(s.desc)}</p><div class="shot-row zoom">${figure(id, true)}${pinList(id)}</div>` });
      },
      update() { if (window.desktopAPI && window.desktopAPI.checkUpdate) { window.desktopAPI.checkUpdate(); UI.toast("업데이트를 확인하는 중이에요", "info"); } },
    },
  };

  /* GitHub 최신 릴리스에서 실제 파일 주소를 받아 버튼에 연결 (실패하면 릴리스 페이지로) */
  let dlCache = null;
  async function loadDownloads() {
    try {
      if (!dlCache) {
        const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: "application/vnd.github+json" } });
        if (!r.ok) return;
        dlCache = await r.json();
      }
      const v = document.getElementById("dl-ver"); if (v) v.textContent = `최신 ${String(dlCache.tag_name || "").replace(/^v/, "v")} · 무료`;
      DL.forEach(([k, , , , re]) => {
        const a = dlCache.assets && dlCache.assets.find((x) => re.test(x.name)), el = document.querySelector(`[data-dl="${k}"]`);
        if (a && el) { el.href = a.browser_download_url; el.title = `${a.name} · ${Math.round(a.size / 1048576)}MB`; }
      });
    } catch (e) { /* 오프라인이면 릴리스 페이지 링크 그대로 */ }
  }

  UI.register("help", P);
})();
