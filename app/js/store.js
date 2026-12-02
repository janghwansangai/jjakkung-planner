/* 상태 관리 · 자동 저장 · 백업 (웹: localStorage + IndexedDB / 데스크톱: + 파일 백업) */
(function () {
  const KEY = "jjakkung:v1";
  const DEFAULT_MONTHS = [3, 4, 5, 6, 7, 9, 10, 11, 12];
  const DEFAULT_ROLES = [
    ["🧽", "칠판 정리", 2, "쉬는 시간마다 칠판 지우기"],
    ["🥛", "우유 당번", 2, "우유 가져오고 정리하기"],
    ["♻️", "분리수거", 2, "분리수거함 정리하기"],
    ["🪴", "화분 물주기", 1, "교실 화분 물주기"],
    ["💡", "전등·창문", 2, "전등 끄기, 창문 닫기"],
    ["📚", "학급문고", 2, "책장 정리하기"],
    ["📄", "학습지 배부", 2, "학습지·알림장 나눠주기"],
    ["🍱", "급식 도우미", 3, "배식대 정리 돕기"],
    ["👟", "신발장 정리", 1, "신발장 정돈하기"],
    ["💻", "컴퓨터 담당", 1, "TV·컴퓨터 켜고 끄기"],
    ["🧹", "바닥 청소", 4, "청소 시간 바닥 쓸기"],
    ["📮", "우체부", 1, "교무실 심부름"],
  ];
  const SAMPLE = "김민준 남,이서연 여,박도윤 남,최하은 여,정시우 남,강지유 여,조하준 남,윤서윤 여,장주원 남,임지민 여,한예준 남,오수아 여,서지호 남,신채원 여,권건우 남,황다은 여,안우진 남,송예린 여,류현우 남,전하린 여,홍선우 남,고은서 여,문시윤 남,양윤아 여,손준서 남,배소율 여"
    .split(",").map((s) => s.split(" "));

  const defaultLayout = () => ({ rows: 5, segs: 3, per: 2, groupRows: 0, cells: {}, view: "student" });

  function newClass(name = "우리 반") {
    return {
      id: U.uid("c"), name, createdAt: Date.now(),
      students: [],
      layout: defaultLayout(),
      room: {
        opts: { followSeatGender: true, pairRule: "any", leaderSpread: true, avoidPrevPair: true, avoidSameSeat: true, rotateZones: true, historyDepth: 0, reveal: true, emptyBack: true },
        cur: null, history: [],
      },
      rules: { separate: [], together: [], fixed: [], zones: [] },
      plan: null,
      buses: { list: [newBus("1호차")], pairRule: "same", useRules: true },
      teams: { sets: [], currentId: null, opts: { mode: "size", size: 6, count: 4, genderBalance: true, leaderSpread: true, useRules: true, avoidPrev: true } },
      roles: {
        items: DEFAULT_ROLES.map(([emoji, name, count, desc]) => ({ id: U.uid("r"), emoji, name, count, desc })),
        mode: "monthly", months: DEFAULT_MONTHS.slice(), plan: {}, once: {}, view: 3, avoidRepeat: true,
      },
    };
  }
  function newBus(name, rows = 11) {
    return { id: U.uid("b"), name, rows, left: 2, right: 2, back: true, reserved: 2, studentIds: [], assign: {} };
  }
  function defaultState() {
    const c = newClass("우리 반");
    return { version: 1, currentClassId: c.id, classes: [c], settings: { theme: "light", pin: "", studentView: false, lastSnapAt: 0, autoLockMin: 10 } };
  }

  function normalize(s) {
    if (!s || !Array.isArray(s.classes) || !s.classes.length) return defaultState();
    s.settings = Object.assign({ theme: "light", pin: "", studentView: false, startStudent: false, lastSnapAt: 0, autoLockMin: 10 }, s.settings || {});
    const base = newClass();
    s.classes = s.classes.filter((c) => c && typeof c === "object" && !Array.isArray(c));
    if (!s.classes.length) return defaultState();
    const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
    s.classes.forEach((c) => {
      for (const k of Object.keys(base)) {
        const want = base[k];
        if (c[k] === undefined || (Array.isArray(want) && !Array.isArray(c[k])) || (isObj(want) && !isObj(c[k])) || (typeof want === "string" && typeof c[k] !== "string")) c[k] = U.clone(want);
      }
      if (!c.id) c.id = U.uid("c");
      c.students = c.students.filter((st) => isObj(st) && st.id && typeof st.name === "string");
      c.students.forEach((st) => { st.gender = st.gender === "F" ? "F" : "M"; if (st.no != null) st.no = String(st.no); });
      if (c.rotation !== null && !isObj(c.rotation)) c.rotation = null;
      if (c.plan !== null && !isObj(c.plan)) c.plan = null;
      ["separate", "together", "fixed", "zones"].forEach((k) => { if (c.rules && !Array.isArray(c.rules[k])) c.rules[k] = []; });
      ["history"].forEach((k) => { if (c.room && !Array.isArray(c.room[k])) c.room[k] = []; });
      c.layout = Object.assign(defaultLayout(), c.layout);
      if (c.layout.autoFit === undefined) c.layout.autoFit = !c.layout.touched;
      c.room.opts = Object.assign({}, base.room.opts, c.room.opts);
      c.room.history = c.room.history || [];
      c.rules = Object.assign({ separate: [], together: [], fixed: [], zones: [] }, c.rules);
      if (!Array.isArray(c.rules.priority)) c.rules.priority = ["gender", "prevPair", "sameSeat", "leader", "balance"];
      if (!Array.isArray(c.rules.hardPriority)) c.rules.hardPriority = ["front", "sep", "together"];
      if (c.rotation === undefined) c.rotation = null;
      c.teams.opts = Object.assign({}, base.teams.opts, c.teams.opts);
      c.roles = Object.assign({}, base.roles, c.roles);
      c.buses = Object.assign({}, base.buses, c.buses);
      c.students.forEach((st) => { if (st.active === undefined) st.active = true; });
    });
    if (!s.classes.find((c) => c.id === s.currentClassId)) s.currentClassId = s.classes[0].id;
    return s;
  }

  /* ---------- 플랫폼 (데스크톱 / 웹) ---------- */
  const desk = window.desktopAPI || null;
  const IDB = {
    db: null,
    open() {
      if (this.db) return Promise.resolve(this.db);
      return new Promise((res, rej) => {
        if (!window.indexedDB) return rej(new Error("no idb"));
        const rq = indexedDB.open("jjakkung-backup", 1);
        rq.onupgradeneeded = () => rq.result.createObjectStore("snaps", { keyPath: "id" });
        rq.onsuccess = () => { this.db = rq.result; res(this.db); };
        rq.onerror = () => rej(rq.error);
      });
    },
    async tx(mode, fn) {
      const db = await this.open();
      return new Promise((res, rej) => {
        const t = db.transaction("snaps", mode); const st = t.objectStore("snaps");
        const out = fn(st);
        t.oncomplete = () => res(out && out.result !== undefined ? out.result : out);
        t.onerror = () => rej(t.error);
      });
    },
  };
  const Platform = {
    isDesktop: !!desk,
    async saveSnapshot(reason, json) {
      const time = Date.now();
      if (desk) return desk.backupSave({ reason, json, time });
      const id = "s" + time;
      await IDB.tx("readwrite", (st) => st.put({ id, time, reason, size: json.length, data: json }));
      const list = await this.listSnapshots();
      const extra = list.slice(40);
      if (extra.length) await IDB.tx("readwrite", (st) => extra.forEach((x) => st.delete(x.id)));
    },
    async listSnapshots() {
      if (desk) return desk.backupList();
      try {
        const all = await IDB.tx("readonly", (st) => st.getAll());
        return (all || []).map(({ id, time, reason, size }) => ({ id, time, reason, size })).sort((a, b) => b.time - a.time);
      } catch (e) { return []; }
    },
    async readSnapshot(id) {
      if (desk) return desk.backupRead(id);
      const r = await IDB.tx("readonly", (st) => st.get(id));
      return r && r.data;
    },
    async writeSnapshot(id, data) {
      if (desk) return desk.backupWrite(id, data);
      const r = await IDB.tx("readonly", (st) => st.get(id));
      if (r) await IDB.tx("readwrite", (st) => st.put(Object.assign(r, { data, size: data.length })));
    },
    async deleteSnapshot(id) {
      if (desk) return desk.backupDelete(id);
      await IDB.tx("readwrite", (st) => st.delete(id));
    },
    _latest: null, _latestT: 0,
    writeLatest(json) { if (!desk) return; this._latest = json; clearTimeout(this._latestT); this._latestT = setTimeout(() => this.flushLatest(), 2500); },
    flushLatest() { if (!desk || this._latest == null) return Promise.resolve(); const j = this._latest; this._latest = null; clearTimeout(this._latestT); return desk.writeLatest(j); },
    openFolder() { if (desk) desk.openBackupFolder(); },
    backupDir() { return desk ? desk.backupDir() : null; },
  };

  /* ---------- 암호화 (Web Crypto: PBKDF2-SHA256 60만 회 → AES-GCM 256비트) ---------- */
  const te = new TextEncoder(), td = new TextDecoder();
  const Crypt = {
    ok: !!(window.crypto && window.crypto.subtle && window.isSecureContext !== false),
    ITER: 600000,
    b64(u8) { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); },
    unb64(s) { const b = atob(s); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; },
    rand(n) { return crypto.getRandomValues(new Uint8Array(n)); },
    async derive(password, salt, iter) {
      const base = await crypto.subtle.importKey("raw", te.encode(password), "PBKDF2", false, ["deriveKey"]);
      return crypto.subtle.deriveKey({ name: "PBKDF2", salt: this.unb64(salt), iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    },
    async seal(k, text, extra = {}) {
      const iv = this.rand(12);
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k.key, te.encode(text)));
      return JSON.stringify(Object.assign({ jjenc: 1, alg: "AES-GCM-256", kdf: "PBKDF2-SHA256", iter: k.iter, salt: k.salt, iv: this.b64(iv), ct: this.b64(ct) }, extra));
    },
    async open(key, env) { return td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: this.unb64(env.iv) }, key, this.unb64(env.ct))); },
    envelope(text) {
      if (typeof text !== "string" || text.indexOf('"jjenc"') < 0) return null;
      try { const o = JSON.parse(text); return o && o.jjenc && o.ct ? o : null; } catch (e) { return null; }
    },
  };

  /* ---------- Store ---------- */
  const listeners = new Set();
  const Store = {
    state: null,
    dirty: false,
    savedAt: 0,
    changedSinceSnap: false,
    DEFAULT_MONTHS, SAMPLE, newClass, newBus, defaultLayout, Platform,
    get cls() { return this.state.classes.find((c) => c.id === this.state.currentClassId); },
    enc: null,        // 잠금 해제 동안만 메모리에 있는 암호 키 { key, salt, iter }
    lockedEnv: null,  // 잠긴 상태로 읽은 암호문
    Crypt,
    load() {
      let raw = null;
      try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
      const env = Crypt.envelope(raw);
      if (env) { this.lockedEnv = env; this.state = null; return; }
      let s = null;
      try { s = JSON.parse(raw || "null"); } catch (e) { s = null; }
      this.state = normalize(s);
      this.savedAt = Date.now();
    },
    async loadDesktopFallback() {
      // localStorage가 비어 있으면 데스크톱 최신 파일에서 복구
      if (!desk || this.lockedEnv) return false;
      try {
        if (localStorage.getItem(KEY)) return false;
        const json = await desk.readLatest();
        if (!json) return false;
        const env = Crypt.envelope(json);
        if (env) { this.lockedEnv = env; this.state = null; return true; }
        this.state = normalize(JSON.parse(json)); this.saveNow(); return true;
      } catch (e) { /* ignore */ }
      return false;
    },
    /* 잠금 해제: 틀린 비밀번호면 예외 발생 */
    async unlock(password) {
      const env = this.lockedEnv;
      const key = await Crypt.derive(password, env.salt, env.iter);
      const text = await Crypt.open(key, env);
      this.state = normalize(JSON.parse(text));
      this.enc = { key, salt: env.salt, iter: env.iter };
      this.lockedEnv = null; this.savedAt = Date.now();
    },
    async verifyPassword(password) {
      if (!this.enc) return false;
      try { const k = await Crypt.derive(password, this.enc.salt, this.enc.iter); const env = JSON.parse(await Crypt.seal(this.enc, "ok")); return (await Crypt.open(k, env)) === "ok"; }
      catch (e) { return false; }
    },
    async serialize() {
      const json = JSON.stringify(this.state);
      return this.enc ? Crypt.seal(this.enc, json, { theme: this.state.settings.theme }) : json;
    },
    _write(text) {
      try { localStorage.setItem(KEY, text); } catch (e) { if (window.UI) UI.toast("브라우저 저장 공간이 부족합니다. 백업 파일로 내보내 주세요.", "err"); }
      Platform.writeLatest(text);
      this.dirty = false; this.savedAt = Date.now();
      this.emit("saved");
    },
    _seq: 0,
    saveNow() {
      if (!this.state) return Promise.resolve();
      if (!this.enc) { this._write(JSON.stringify(this.state)); return Promise.resolve(); }
      const my = ++this._seq;
      return this.serialize().then((t) => { if (my === this._seq) this._write(t); });
    },
    /* 암호화 켜기 · 비밀번호 바꾸기 (기존 백업도 새 키로 다시 암호화) */
    async enableEncryption(password) {
      const old = this.enc;
      const salt = Crypt.b64(Crypt.rand(16));
      this.enc = { key: await Crypt.derive(password, salt, Crypt.ITER), salt, iter: Crypt.ITER };
      await this.saveNow();
      await this.resealSnapshots(old);
    },
    async disableEncryption() {
      const old = this.enc; this.enc = null;
      await this.saveNow();
      await this.resealSnapshots(old);
    },
    async resealSnapshots(old) {
      const list = await Platform.listSnapshots();
      for (const s of list) {
        const text = await Platform.readSnapshot(s.id); if (!text) continue;
        const env = Crypt.envelope(text); let plain = null;
        if (!env) plain = text;
        else if (old && env.salt === old.salt) { try { plain = await Crypt.open(old.key, env); } catch (e) { plain = null; } }
        if (plain == null) continue;
        await Platform.writeSnapshot(s.id, this.enc ? await Crypt.seal(this.enc, plain) : plain);
      }
    },
    /* 백업·파일 내용 열기: 암호문이면 현재 키 → 안 되면 비밀번호를 물어 해독 (취소 시 null) */
    async openText(text, askPassword) {
      const env = Crypt.envelope(text); if (!env) return text;
      if (!Crypt.ok) throw new Error("이 환경에서는 암호화된 파일을 열 수 없어요 (https 주소에서 열어 주세요).");
      if (this.enc && env.salt === this.enc.salt) { try { return await Crypt.open(this.enc.key, env); } catch (e) { /* 다른 키 */ } }
      for (;;) {
        const pw = await askPassword(); if (pw == null || pw === "") return null;
        try { return await Crypt.open(await Crypt.derive(pw, env.salt, env.iter), env); }
        catch (e) { if (window.UI) UI.toast("비밀번호가 맞지 않아요", "err"); }
      }
    },
    /* 비밀번호 분실: 저장 자료를 지우고 새로 시작 (자동 백업은 남김) */
    async forgetAndReset() {
      this.enc = null; this.lockedEnv = null; this.state = defaultState();
      const json = JSON.stringify(this.state);
      try { localStorage.setItem(KEY, json); } catch (e) { /* ignore */ }
      if (desk) await desk.writeLatest(json);
    },
    commit(opts = {}) {
      this.dirty = true; this.changedSinceSnap = true;
      this.emit("dirty");
      this._save();
      if (opts.render !== false) this.emit("render");
    },
    _save: U.debounce(function () { Store.saveNow(); }, 500),
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    emit(ev) { listeners.forEach((fn) => fn(ev)); },
    async snapshot(reason = "자동 백업") {
      if (!this.state) return;
      try {
        await Platform.saveSnapshot(reason, await this.serialize());
        this.state.settings.lastSnapAt = Date.now();
        this.changedSinceSnap = false;
        this.saveNow();
      } catch (e) { console.warn("snapshot fail", e); }
    },
    replace(newState) {
      this.state = normalize(newState);
      this.saveNow();
      this.emit("render");
    },
    importJSON(text) {
      const s = JSON.parse(text);
      if (s && s.type === "jjakkung-class" && s.class) {
        // 한 학급만 가져오기
        const c = s.class; c.id = U.uid("c");
        const checked = normalize({ version: 1, currentClassId: c.id, classes: [c], settings: {} }).classes[0]; // 먼저 검증
        checked.id = c.id;
        this.state.classes.push(checked); this.state.currentClassId = checked.id;
        this.state = normalize(this.state);
        this.saveNow(); this.emit("render");
        return "class";
      }
      if (!s || !Array.isArray(s.classes)) throw new Error("올바른 백업 파일이 아닙니다.");
      this.replace(s);
      return "all";
    },
    student(id) { return this.cls.students.find((s) => s.id === id); },
    activeStudents() { return this.cls.students.filter((s) => s.active !== false); },
    sortedStudents(list) {
      return (list || this.activeStudents()).slice().sort((a, b) => (Number(a.no) || 999) - (Number(b.no) || 999) || a.name.localeCompare(b.name, "ko"));
    },
  };

  // 주기적 자동 스냅샷 (변경이 있으면 10분마다)
  setInterval(() => {
    if (!Store.state) return;
    if (Store.dirty) Store.saveNow();
    if (Store.changedSinceSnap && Date.now() - (Store.state.settings.lastSnapAt || 0) > 10 * 60 * 1000) Store.snapshot("자동 백업");
  }, 30 * 1000);
  // 웹: 닫기 직전 저장 (암호화 중이면 저장이 끝날 때까지 한 번 붙잡음). 데스크톱은 메인 프로세스가 처리
  window.addEventListener("beforeunload", (e) => {
    if (!Store.state || !Store.dirty || desk) return;
    if (!Store.enc) { Store.saveNow(); return; }
    Store.saveNow(); e.preventDefault(); e.returnValue = "";
  });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && Store.state && Store.dirty) Store.saveNow(); });

  window.Store = Store;
})();
