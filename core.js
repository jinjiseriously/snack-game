(function () {
  // 저장소를 쓸 수 없는 환경(일부 미리보기 화면)에서도 멈추지 않게
  function memStore() { var m = {}; return { getItem: function (k) { return k in m ? m[k] : null; }, setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; } }; }
  function pick(name) { try { var s = window[name]; s.setItem("__t", "1"); s.removeItem("__t"); return s; } catch (e) { return null; } }
  window.LS = pick("localStorage") || memStore();
  window.SS = pick("sessionStorage") || window.LS;
})();
// 공용 코드: 데이터 연결(파이어베이스 또는 연습 모드)과 게임 정보
(function () {
  var CFG = window.APP_CONFIG || {};
  var fb = CFG.firebase || {};
  var hasFirebase = !!(window.firebase && fb.apiKey && fb.databaseURL);
  var offset = 0;
  var api = {};

  if (hasFirebase) {
    firebase.initializeApp(fb);
    var db = firebase.database();
    db.ref(".info/serverTimeOffset").on("value", function (s) { offset = s.val() || 0; });
    api.mode = "firebase";
    api.set = function (p, v) { return db.ref(p).set(clean(v)); };
    api.update = function (p, o) { return db.ref(p).update(clean(o)); };
    api.remove = function (p) { return db.ref(p).remove(); };
    api.get = function (p) { return db.ref(p).get().then(function (s) { return s.val(); }); };
    api.on = function (p, cb) {
      var r = db.ref(p);
      var h = r.on("value", function (s) { cb(s.val()); });
      return function () { r.off("value", h); };
    };
    api.onConnected = function (cb) {
      db.ref(".info/connected").on("value", function (s) { cb(!!s.val()); });
    };
  } else {
    // 연습 모드: 같은 브라우저의 탭끼리 localStorage 로 연결
    var KEY = "snackgame_local_db";
    var data = load();
    var listeners = [];
    function load() { try { return JSON.parse(LS.getItem(KEY)) || {}; } catch (e) { return {}; } }
    function save() { try { LS.setItem(KEY, JSON.stringify(data)); } catch (e) {} }
    function parts(p) { return p.split("/").filter(Boolean); }
    function getAt(p) {
      var o = data, ks = parts(p);
      for (var i = 0; i < ks.length; i++) {
        if (o == null || typeof o !== "object") return null;
        o = o[ks[i]];
      }
      return o === undefined ? null : o;
    }
    function setAt(p, v) {
      var ks = parts(p);
      if (!ks.length) { data = v || {}; return; }
      var chain = [data], o = data;
      for (var i = 0; i < ks.length - 1; i++) {
        if (typeof o[ks[i]] !== "object" || o[ks[i]] === null) o[ks[i]] = {};
        o = o[ks[i]]; chain.push(o);
      }
      var last = ks[ks.length - 1];
      if (v === null || v === undefined) {
        delete o[last];
        for (var j = chain.length - 1; j > 0; j--) {
          if (Object.keys(chain[j]).length === 0) delete chain[j - 1][ks[j - 1]]; else break;
        }
      } else {
        o[last] = clean(v);
      }
    }
    function notifyOne(l) {
      var v = getAt(l.p), s = JSON.stringify(v);
      if (s !== l.last) { l.last = s; l.cb(v == null ? null : JSON.parse(s)); }
    }
    function notify() { setTimeout(function () { listeners.slice().forEach(notifyOne); }, 0); }
    window.addEventListener("storage", function (e) { if (e.key === KEY) { data = load(); notify(); } });
    api.mode = "local";
    // 여러 탭이 동시에 쓰면 서로 덮어쓸 수 있어서, 바뀐 내용을 다른 탭에도 알려 다시 적용하게 함
    var chan = null; try { chan = window.BroadcastChannel ? new BroadcastChannel("snackgame_local") : null; } catch (e) {}
    function apply(ops, share) {
      data = load();
      ops.forEach(function (op) { setAt(op[0], op[1]); });
      save(); notify();
      if (share && chan) chan.postMessage(ops);
      return Promise.resolve();
    }
    if (chan) chan.onmessage = function (e) { apply(e.data, false); };
    api.set = function (p, v) { return apply([[p, v === undefined ? null : v]], true); };
    api.update = function (p, o) { return apply(Object.keys(o).map(function (k) { return [p + "/" + k, o[k] === undefined ? null : o[k]]; }), true); };
    api.remove = function (p) { return apply([[p, null]], true); };
    api.get = function (p) { var v = getAt(p); return Promise.resolve(v == null ? null : JSON.parse(JSON.stringify(v))); };
    api.on = function (p, cb) {
      var l = { p: p, cb: cb, last: undefined };
      listeners.push(l);
      setTimeout(function () { notifyOne(l); }, 0);
      return function () { listeners = listeners.filter(function (x) { return x !== l; }); };
    };
    api.onConnected = function (cb) { cb(true); };
  }

  function clean(v) { return v === undefined ? null : JSON.parse(JSON.stringify(v)); }
  api.now = function () { return Date.now() + offset; };

  window.NET = api;

  window.GAMES = {
    tap: { name: "연타왕", desc: "10초 동안 버튼을 최대한 많이 두드려요", better: "high", dur: 10000,
      fmt: function (s) { return s + "회"; } },
    react: { name: "반응속도", desc: "화면이 초록색으로 바뀌는 순간 탭! 3번 평균", better: "low", dur: 30000,
      fmt: function (s) { return (s / 1000).toFixed(3) + "초"; } },
    timing: { name: "5초 멈추기", desc: "속으로 세다가 딱 5초에 멈춰요. 2번 중 잘한 기록", better: "low", dur: 40000,
      fmt: function (s) { return "\u00b1" + (s / 1000).toFixed(2) + "초"; } },
    quiz: { name: "스피드 퀴즈", desc: "빨리 맞힐수록 점수가 커요", better: "high",
      fmt: function (s) { return s + "점"; } },
    mole: { name: "두더지 잡기", desc: "20초 동안 튀어나오는 두더지를 탭. 빈 구멍은 -1", better: "high", dur: 20000,
      fmt: function (s) { return s + "마리"; } },
    gugu: { name: "구구단 스피드", desc: "30초 동안 곱셈 문제를 최대한 많이", better: "high", dur: 30000,
      fmt: function (s) { return s + "문제"; } },
    safe: { name: "금고 열기", desc: "1~99 비밀번호를 업다운 힌트로 빨리 찾기", better: "low", dur: 45000,
      fmt: function (s) { return s >= 99999 ? "못 엶" : (s / 1000).toFixed(1) + "초"; } },
    run: { name: "100m 달리기", desc: "왼발 오른발을 번갈아 눌러 결승선까지", better: "low", dur: 25000,
      fmt: function (s) { return s < 30000 ? (s / 1000).toFixed(2) + "초" : "미완주 " + Math.round(100 - (s - 30000) / 100) + "m"; } },
    archery: { name: "양궁", desc: "흔들리는 조준점이 한가운데 올 때 쏘기. 3발 합계", better: "high", dur: 25000,
      fmt: function (s) { return s + "점"; } },
    rps: { name: "지시 가위바위보", desc: "컴퓨터 손을 보고 '이겨라'·'져라' 지시대로 빨리. 30초", better: "high", dur: 30000,
      fmt: function (s) { return s + "개"; } },
    order: { name: "숫자 순서대로", desc: "뒤섞인 1~16을 1부터 순서대로 빨리 누르기", better: "low", dur: 40000,
      fmt: function (s) { return s < 60000 ? (s / 1000).toFixed(2) + "초" : "미완료 " + Math.round(16 - (s - 60000) / 1000) + "/16"; } },
    stroop: { name: "색깔 함정", desc: "글자 뜻 말고 글자 색깔을 골라요. 30초", better: "high", dur: 30000,
      fmt: function (s) { return s + "개"; } },
    memory: { name: "기억력", desc: "불이 켜지는 순서를 외워 똑같이. 몇 단계까지?", better: "high", dur: 60000,
      fmt: function (s) { return s + "단계"; } },
    chosung: { name: "초성 퀴즈", desc: "초성을 보고 단어 맞히기. 45초 동안 몇 개?", better: "high", dur: 45000,
      fmt: function (s) { return s + "개"; } },
    ox: { name: "OX 퀴즈", desc: "맞으면 O, 틀리면 X. 30초 동안 몇 개?", better: "high", dur: 30000,
      fmt: function (s) { return s + "개"; } },
    nunchi: { name: "눈치 게임", desc: "버튼을 누르면 번호 획득. 동시에 누르면 탈락, 늦게 받을수록 고득점", better: "high", dur: 30000,
      fmt: function (s) { return s > 0 ? s + "번" : "탈락"; } },
    race: { name: "행운 레이스", desc: "전원 출전, 운으로만 순위가 정해져요", better: "low",
      fmt: function (s) { return s + "등"; } }
  };

  window.TEAMS = [
    { name: "빨강팀", color: "#FF5A5F" },
    { name: "파랑팀", color: "#4DA3FF" },
    { name: "노랑팀", color: "#FFD23F" },
    { name: "초록팀", color: "#3DDC97" },
    { name: "보라팀", color: "#B38BFF" },
    { name: "주황팀", color: "#FF9F1C" }
  ];

  window.CHOICE_STYLE = [
    { label: "A", color: "#FF5A5F" },
    { label: "B", color: "#4DA3FF" },
    { label: "C", color: "#FFD23F" },
    { label: "D", color: "#3DDC97" }
  ];

  window.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  window.shuffle = function (a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };
  // 주관식 정답 비교용: 띄어쓰기, 문장부호 없애고 소문자로
  window.normAns = function (s) { return String(s || "").toLowerCase().replace(/[\s.,!?~'"`·\-_()\[\]]/g, ""); };
  // 초성 힌트: 천도복숭아 -> ㅊㄷㅂㅅㅇ
  window.choseong = function (s) {
    var L = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
    return String(s).split("").map(function (ch) { var c = ch.charCodeAt(0) - 0xAC00; return c >= 0 && c < 11172 ? L[Math.floor(c / 588)] : ch; }).join("");
  };
  window.uid = function (n) {
    var c = "abcdefghjkmnpqrstuvwxyz23456789", s = "";
    for (var i = 0; i < (n || 10); i++) s += c[Math.floor(Math.random() * c.length)];
    return s;
  };
})();
