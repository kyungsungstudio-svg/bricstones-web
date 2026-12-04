// 브릭스톤 내부 평가 기준 — 서버에서만 쓰입니다. 비율·공식은 브라우저로 보내지 않습니다.
// 근거: 「브릭스톤 평가·신뢰 기준서」, 「산업기기 감가·성능 DB」 기준표 (2026-12)
// f = 1년차 하락, t = 6년차 목표 잔존율, fl = 최저 잔존율, ton = 대당 평균 무게, ctr = 사용 기록 장치 종류
// chk = [점검 항목, 불량 시 감가]
const K = (k, g, n, f, t, fl, ton, ctr, chk) => ({ k, g, n, f, t, fl, ton, ctr, chk });
const KINDS = [
  K("gen_d", "공용", "디젤 발전기 (비상용)", .2, .2, .15, 5, "run", [["부하시험(로드뱅크) 통과", .2], ["운전시간 기록", .1], ["누유 없음", .08], ["정비 기록", .08], ["제어반·AVR 정상", .1]]),
  K("gen_g", "공용", "가스엔진 발전기", .2, .2, .12, 6, "run", [["부하시험 통과", .2], ["오버홀 이력", .15], ["누유 없음", .08]]),
  K("ch_c", "공용", "원심 칠러 (터보냉동기)", .2, .2, .1, 8, "run", [["압축기 정상 기동", .25], ["냉매 누설 없음", .1], ["냉각 능력 정상", .15], ["현행 냉매(구형 R-22 아님)", .15]]),
  K("ch_s", "공용", "스크류 칠러", .2, .2, .1, 4, "run", [["압축기 정상 기동", .25], ["냉매 누설 없음", .1], ["냉각 능력 정상", .15], ["현행 냉매", .15]]),
  K("ch_r", "공용", "왕복동 칠러", .2, .2, .08, 3, "run", [["압축기 정상 기동", .25], ["냉매 누설 없음", .1], ["현행 냉매", .15]]),
  K("evap", "공용", "증발식 응축기 (에바콘)", .2, .4, .2, 4, "", [["팬·모터 정상", .15], ["코일 누설·부식 없음", .2], ["수조·케이싱 부식 없음", .15]]),
  K("tower", "공용", "냉각탑", .2, .4, .2, 2, "", [["충진재 상태", .15], ["팬·모터 정상", .15], ["수조·프레임 부식 없음", .15]]),
  K("ahu", "공용", "공조기 (AHU)", .2, .2, .08, 2, "", [["팬·모터 정상", .2], ["케이싱 부식 없음", .15]]),
  K("comp", "공용", "스크류 공기압축기", .2, .2, .1, 1.5, "load", [["운전·부하 시간 기록", .1], ["토출압력 정상", .15], ["누유·소음 없음", .1], ["오버홀 이력", .08]]),
  K("dryer", "공용", "에어드라이어", .2, .2, .08, .5, "", [["이슬점 정상", .15], ["냉매 누설 없음", .1]]),
  K("boil_w", "공용", "보일러 (온수)", .2, .4, .2, 5, "", [["법정 검사증 유효", .25], ["관 부식·누수 없음", .2], ["버너·제어 정상", .1]]),
  K("boil_s", "공용", "보일러 (증기)", .2, .4, .2, 6, "", [["법정 검사증 유효", .25], ["관 부식·누수 없음", .2], ["버너·제어 정상", .1], ["수처리 기록", .05]]),
  K("pump", "공용", "펌프 (베이스형)", .2, .4, .2, .5, "", [["누수·씰 상태", .15], ["진동·소음 정상", .15]]),
  K("water", "공용", "수처리 설비 (RO·연수기)", .2, .2, .08, 2, "", [["막 상태", .2], ["제어 정상", .1]]),
  K("tr_oil", "공용", "유입 변압기", .2, .4, .2, 2, "", [["절연유 PCB 검사 적합", .4], ["절연저항 정상", .15], ["누유 없음", .1]]),
  K("tr_mold", "공용", "몰드 변압기", .2, .4, .2, 2, "", [["절연저항 정상", .15], ["온도계·팬 정상", .1]]),
  K("panel", "공용", "수배전반·차단기", .2, .4, .2, 1, "", [["차단기 동작 정상", .2], ["도면·명판 있음", .08], ["임의 개조 없음", .1]]),
  K("tank_s", "공용", "저장탱크 (스테인리스)", .15, .4, .3, 3, "", [["두께 측정(부식 없음)", .15], ["용접부 누설 없음", .15], ["내부 세척", .1], ["검사 이력", .1]]),
  K("tank_c", "공용", "저장탱크 (철)", .2, .4, .2, 4, "", [["두께 측정(부식 없음)", .2], ["용접부 누설 없음", .15], ["내부 세척", .1]]),
  K("pv", "공용", "압력용기·리시버탱크", .2, .4, .2, 1, "", [["검사 이력", .2], ["부식 없음", .15]]),
  K("crane", "공용", "천장크레인·호이스트", .2, .4, .2, 8, "", [["안전검사 유효", .2], ["와이어·훅 상태", .1], ["주행·횡행 정상", .15]]),
  K("fork", "공용", "지게차", .2, .2, .15, 4, "run", [["운전시간 기록", .1], ["마스트·체인 상태", .15], ["엔진·배터리 상태", .15]]),
  K("dust", "공용", "집진기", .2, .4, .2, 2, "", [["팬·모터 정상", .2], ["케이싱 부식 없음", .15], ["필터 상태", .05]]),
  K("cnc_l", "생산", "CNC 선반", .25, .2, .12, 6, "spindle", [["주축 런아웃 정상", .2], ["컨트롤러 정상", .15], ["주축 소음·진동 정상", .15]]),
  K("mct", "생산", "머시닝센터", .25, .2, .12, 8, "spindle", [["주축 런아웃 정상", .2], ["컨트롤러 정상", .15], ["주축 소음·진동 정상", .15], ["공구교환장치 정상", .1]]),
  K("lathe", "생산", "범용 선반·밀링", .25, .4, .2, 3, "", [["정밀도 정상", .2], ["주축 정상", .15]]),
  K("grind", "생산", "연삭기", .25, .2, .12, 4, "cnc", [["정밀도 정상", .2], ["유압 정상", .1]]),
  K("edm", "생산", "방전가공기", .25, .2, .1, 3, "cnc", [["정밀도 정상", .2], ["전원장치 정상", .15]]),
  K("laser", "생산", "레이저 절단기", .25, .2, .12, 10, "cnc", [["발진기 상태", .3], ["가공 품질", .15]]),
  K("brake", "생산", "절곡기 (프레스 브레이크)", .2, .2, .12, 10, "cnc", [["램 평행도", .2], ["유압 정상", .1], ["컨트롤러 정상", .1]]),
  K("press_m", "생산", "기계식 프레스", .2, .4, .2, 15, "", [["클러치·브레이크 정상", .2], ["안전장치 인증", .1], ["프레임 균열 없음", .3]]),
  K("press_h", "생산", "유압 프레스", .2, .2, .12, 12, "", [["유압 누유 없음", .15], ["실린더 정상", .15], ["안전장치 인증", .1]]),
  K("inj", "생산", "사출기", .2, .2, .12, 10, "shot", [["유압 누유 없음", .1], ["스크류·실린더 마모 정상", .15], ["컨트롤러 정상", .15]]),
  K("robot", "생산", "산업용 로봇", .25, .2, .1, 1, "cnc", [["감속기 백래시 정상", .2], ["컨트롤러 정상", .15]]),
  K("mixer", "생산", "혼합·반응기 (스테인리스)", .2, .2, .2, 2, "", [["내부 부식 없음", .15], ["교반기 정상", .15], ["위생 상태", .1]]),
  K("pack", "생산", "포장기", .25, .2, .08, 2, "", [["정상 가동", .2], ["부품 결손 없음", .15]]),
  K("etc", "생산", "기타 생산설비", .2, .2, .1, 5, "", [["정상 가동", .2], ["정비 기록", .08]]),
];
const CTR_LABEL = { run: "운전시간계", load: "운전·부하 시간", spindle: "전원·주축 시간, 공구 교환, 백래시 보정값", cnc: "컨트롤러 전원·가동 시간, 백래시 보정값", shot: "샷 카운터·운전 시간", "": "" };
const GRADES = { "매우 좋음": 1.10, "좋음": 1.00, "보통": 0.90, "나쁨": 0.55, "고철": 0 };
const ORDER = ["고철", "나쁨", "보통", "좋음", "매우 좋음"];
const MAKER = { "1등급": 1.15, "2등급": 1.0, "3등급": 0.7, "4등급": 0.3 };
const REMOVE = { "쉬움": 0.03, "보통": 0.08, "어려움": 0.15 };
const OLV = 0.75, FLV = 0.55, YEAR = () => new Date().getFullYear();

const kind = (k) => KINDS.find((x) => x.k === k) || KINDS[KINDS.length - 1];
const n = (v) => { const x = Number(String(v == null ? "" : v).replace(/,/g, "")); return Number.isFinite(x) && x > 0 ? x : 0; };

function residual(kd, age) {
  const d = 1 - Math.pow(kd.t / (1 - kd.f), 1 / 5);
  const r = age < 1 ? 1 : (1 - kd.f) * Math.pow(1 - d, age - 1);
  return Math.max(kd.fl, r);
}

// 사용 기록 점검 → 제출/미제출/조작 의심
function recordStatus(kd, it, age) {
  if (!kd.ctr) return { status: "장치 없음", notes: [] };
  if (it.record === "장치 없음") return { status: "장치 없음", notes: ["기록 장치 없음으로 표시됨: 실측값으로 판단"] };
  const power = n(it.power_h), act = n(it.active_h);
  const notes = [];
  if (!power && !act) return { status: "미제출", notes: ["사용 기록 사진이 없어 상태 등급을 '나쁨' 이하로 제한"] };
  if (power && act && act > power * 1.02) notes.push("실가동 시간이 전원 시간보다 큼");
  const h = act || power;
  if (age >= 3 && h / age < 200) notes.push(`연식 대비 사용 시간이 너무 적음 (연 ${Math.round(h / age)}시간)`);
  if (notes.length) return { status: "조작 의심", notes: notes.concat(["상태 등급을 '나쁨' 이하로 제한"]) };
  return { status: "제출", notes: [] };
}

function value(it, { scrapPrice = 300 } = {}) {
  const kd = kind(it.kind);
  const qty = Math.max(1, Math.round(n(it.qty)) || 1);
  const yr = n(it.year), age = yr ? Math.max(0, YEAR() - yr) : null;
  const ageUsed = age == null ? 10 : age;
  const rec = recordStatus(kd, it, ageUsed);
  let grade = GRADES[it.grade] != null ? it.grade : "좋음";
  const flags = [...rec.notes];
  if ((rec.status === "미제출" || rec.status === "조작 의심") && ORDER.indexOf(grade) > ORDER.indexOf("나쁨")) grade = "나쁨";
  if (age == null) flags.push("연식 미확인: 10년으로 계산");
  // 점검 항목: ok / unk(절반) / bad(전액), 합계 최대 70%
  let cut = 0;
  (kd.chk || []).forEach(([, c], i) => { const s = (it.checks || [])[i]; if (s === "bad") cut += c; else if (s !== "ok") cut += c / 2; });
  cut = Math.min(0.7, cut);
  const r = residual(kd, ageUsed);
  const newPrice = n(it.new_price);
  const tonEach = n(it.ton) || kd.ton;
  const scrap = (tonEach * qty * scrapPrice) / 10; // 만원
  let fmv = newPrice * r * GRADES[grade] * (MAKER[it.maker_grade] || 1) * (1 - cut) * (it.running === "정지" ? 0.75 : 1) * qty;
  if (grade === "고철") fmv = 0;
  const rm = REMOVE[it.removal] != null ? REMOVE[it.removal] : 0.08;
  const fl = (x) => Math.round(Math.max(x, scrap));
  const out = {
    age, residual: +r.toFixed(3), grade_used: grade, record: rec.status, check_cut: +cut.toFixed(3),
    fmv: fl(fmv), olv: fl(fmv * OLV), flv: fl(fmv * FLV), nolv: fl(fmv * OLV * (1 - rm)), scrap: Math.round(scrap),
    flags, has_price: newPrice > 0,
  };
  if (!out.has_price) flags.push("신품가 없음: 고철 하한만 계산");
  return out;
}

// 브라우저에 보내는 목록 — 이름·점검 항목·기록 장치 안내만, 비율 없음
const publicKinds = () => KINDS.map((x) => ({ k: x.k, g: x.g, n: x.n, ctr: CTR_LABEL[x.ctr] || "", checks: x.chk.map((c) => c[0]) }));

module.exports = { value, publicKinds, KINDS, GRADES: Object.keys(GRADES), MAKER: Object.keys(MAKER), REMOVE: Object.keys(REMOVE) };
