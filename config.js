// =====================================================================
//  설정 파일 — 이 파일만 고치면 됩니다.
// =====================================================================
window.APP_CONFIG = {

  // 큰 화면 맨 위에 나오는 제목
  title: "2학년 3반 송년 오락실",

  // 파이어베이스 웹 앱 설정을 아래에 붙여 넣으세요.
  // (파이어베이스 콘솔 > 프로젝트 설정 > 내 앱 > SDK 설정 및 구성 > 구성)
  // 비워 두면 '연습 모드'로 동작합니다. 연습 모드는 같은 컴퓨터의 브라우저 탭끼리만 연결돼요.
  firebase: {
    apiKey: "AIzaSyADANi2qgrrI6EhTBVIWsVgYqz9KnZhFCQ",
    authDomain: "songnyun-oragsil.firebaseapp.com",
    databaseURL: "https://songnyun-oragsil-default-rtdb.asia-southeast1.firebasedatabase.app",   // 꼭 있어야 해요. 예: https://프로젝트-default-rtdb.asia-southeast1.firebasedatabase.app
    projectId: "songnyun-oragsil",
    storageBucket: "songnyun-oragsil.firebasestorage.app",
    messagingSenderId: "764573753178",
    appId: "1:764573753178:web:7a94d345e382d6dde6dd63"
  },

  // 스피드 퀴즈 한 판의 문제 수와 문제당 제한 시간(초)
  quizCount: 5,
  quizSeconds: 15,
  // 주관식(넌센스) 문제의 제한 시간(초) — 타자 치는 시간이 필요해서 더 길어요
  quizInputSeconds: 25
};
