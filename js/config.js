// ─────────────────────────────────────────────────────────
// 브릭스톤 홈페이지 기본 정보 — 대표님이 직접 고치는 곳
// 값이 null 이면 화면에 "준비 중"으로 표시됩니다.
// ─────────────────────────────────────────────────────────
window.SITE = {
  phone: "010-5441-4594",
  email: "estimate@bricstones.com",
  kakaoChannel: null,            // 예: "https://pf.kakao.com/_xxxxx/chat"

  // 회신 채널: 솔라피(문자·카톡) 연결 전에는 false 로 두면 견적 창에 이메일만 보입니다
  // 광고 전환 추적 — 광고 계정에서 받은 값을 넣으면 켜집니다 (null 이면 꺼짐)
  // 메인 화면 영상(mp4 주소). 비어 있으면 사진+효과로 표시. _m = 휴대폰 세로용
  heroVideos: { plant: "/media/plant.mp4", plant_m: "/media/plant_m.mp4", fab: "/media/move.mp4", fab_m: "/media/move_m.mp4", press: "/media/press.mp4", press_m: "/media/press_m.mp4" },
  tracking: {
    ga4: "G-D43XK60ZQ3", // 구글 애널리틱스 (성별·나이·지역 보고서)
    gtag: "AW-18602170872", // 구글 애즈 브릭스톤 계정 287-048-2276
    gadsId: null,    // 구글 애즈 ID 예: "AW-123456789"
    gadsConv: "AW-18602170872/pBERCO7NhcIdEPizmqZF", // 전환: 브릭스톤 견적접수
    naverWa: "1fe551d0e034560" // 네이버 애널리틱스 사이트 ID (연령·성별 보고서)
  },
  aiChat: false,                 // AI 상담창 — true 로 바꾸면 다시 보입니다
  youtube: "https://www.youtube.com/@bricstones",
  // 바닥글 위 SNS 버튼 — 주소를 넣으면 버튼이 나타납니다 (null 이면 숨김)
  social: {
    youtube: "https://www.youtube.com/@bricstones",
    instagram: null,   // 예: "https://www.instagram.com/아이디"
    x: null,           // 예: "https://x.com/아이디"
    blog: null         // 예: "https://blog.naver.com/아이디"
  },
  messaging: { kakao: false, sms: false },

  // 기기 등록 보상 — 금액을 정하면 적어 주세요. null 이면 금액 없이 "보상 지급"으로만 표시됩니다.
  reward: {
    perUnit: 10000,      // 확인된 기계 1대당 주유권·상품권 금액(원)
    max: 50000,          // 한 업체(한 번 접수)당 최대 금액(원)
    perListing: "기계 1대당 주유권·상품권 1만원(최대 5만원)",
    onDeal: "추가 대금", // 판매(거래) 성사 시
    introFee: "성사 금액의 10%"  // 다른 분 기계를 소개(중개)한 경우, 거래 성사 시에만 (금액에 따라 조정)
  },

  // 신뢰 숫자 (실제 값으로 바꿔 주세요)
  stats: [
    { label: "매입·처리한 기계", value: null, unit: "대" },
    { label: "정리한 생산 라인", value: null, unit: "개 라인" },
    { label: "업력", value: null, unit: "년" }
  ],

  // 면허·허가·보험 — 등록번호(no)나 사진(img)을 넣은 항목만 화면에 보입니다. 승인 전에는 비워 두세요.
  licenses: [
    { name: "사업자등록", no: null, img: null },
    { name: "구조물해체·비계공사업", no: null, img: null },
    { name: "폐기물 수집·운반 허가", no: null, img: null },
    { name: "영업배상책임보험", no: null, img: null }
  ],

  // 대표 소개
  ceo: {
    name: null,                  // 예: "김경성"
    photo: null,                 // 예: "img/ceo.jpg"
    message: "철거는 비용이 아니라 정산입니다. 현장에서 나오는 기계 한 대부터 골치 아픈 불용품까지 한 번에 처리합니다."
  },

  // 실적 지도: 작업한 지역 (x, y 는 지도 위 위치 %)
  regions: [
    // { name: "시화공단", x: 30, y: 33 },
  ],

  // 사업자 정보 (바닥글)
  company: { name: "브릭스톤 BRICSTONES (상호: 빌리브 씨드)", ceo: "김경성", bizNo: "372-53-00124", address: "경기도 구리시 한다리길 57, 타운하우스 더힐 1101-204호" }
};
