/* 녹화 전용 (앱 스크립트보다 먼저 실행): 영상 속 날짜를 2027년 3월 2일(새 학년 첫날)로, 전체 화면 요청은 무시 */
(() => {
  const R = Date; let off = new R(2027, 2, 2, 8, 50).getTime() - R.now();
  class D extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off); } static now() { return R.now() + off; } }
  window.Date = D;
  window.__vcSetDate = (y, m, d) => { off = new R(y, m - 1, d, 8, 50).getTime() - R.now(); };
  // 게임의 '전체 화면' 요청이 녹화 창 크기를 바꾸지 않도록 (게임 화면은 이미 창을 가득 채움)
  Element.prototype.requestFullscreen = function () { return Promise.resolve(); };
})();
