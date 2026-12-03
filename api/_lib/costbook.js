// 대표 전용 단가표 — 서버에만 있고 홈페이지에는 내려가지 않습니다 (관리자 → 단가표)
exports.WIRE_WORK_COST_PER_KG = 400;
exports.SCRAP_WORK_COST_PER_KG = 80;

exports.SQ_YIELD_TABLE = [
      { sq: "16 SQ", wt1m: "0.21kg", yieldPct: 65 },
      { sq: "25 SQ", wt1m: "0.30kg", yieldPct: 69 },
      { sq: "35 SQ", wt1m: "0.40kg", yieldPct: 72 },
      { sq: "50 SQ", wt1m: "0.55kg", yieldPct: 75 },
      { sq: "70 SQ", wt1m: "0.75kg", yieldPct: 77 },
      { sq: "95 SQ", wt1m: "0.98kg", yieldPct: 78 },
      { sq: "120 SQ", wt1m: "1.20kg", yieldPct: 79 },
      { sq: "150 SQ", wt1m: "1.48kg", yieldPct: 80 },
      { sq: "185 SQ", wt1m: "1.78kg", yieldPct: 81 },
      { sq: "240 SQ", wt1m: "2.25kg", yieldPct: 82 },
      { sq: "300 SQ", wt1m: "2.70kg", yieldPct: 83 },
      { sq: "325 SQ", wt1m: "2.90kg", yieldPct: 84 },
      { sq: "400 SQ", wt1m: "3.55kg", yieldPct: 85 },
      { sq: "500 SQ", wt1m: "4.40kg", yieldPct: 86 }
    ];

exports.CATEGORIES = [
      {
        code: "BS-MCH",
        catId: "CAT-01",
        name: "공작·생산 중고기계",
        unitLabel: "대수 (대)",
        formula: "설비 기준가 = 신품가 × (1 - 감가율) × 수출·수급 지수",
        badge: "IDX 114.20 (+1.8%)",
        summary: "CNC 선반, 머시닝센터, 프레스, 사출·압출기, 컴프레셔, 냉동기, 식품 설비(혼합·충전·포장·살균·스테인리스 탱크) 등 연식·시운전·수출 수요 기반 평가",
        quotes: [
          { item: "A+급 설비 (5년 이내·시운전 가능)", basis: "신품가 45~60% 기준", price: 38000000, unit: "원/대", chg: "+2.1%", up: true },
          { item: "A급 설비 (5~10년·정상 가동)", basis: "신품가 30~45% 기준", price: 18500000, unit: "원/대", chg: "+1.2%", up: true },
          { item: "B급 설비 (수리·오버홀 대상)", basis: "신품가 15~28% 기준", price: 7200000, unit: "원/대", chg: "-0.4%", up: false },
          { item: "C급 해체용 (부품·중량 기준)", basis: "해체·상차 원가 반영", price: 1450000, unit: "원/대", chg: "+0.8%", up: true }
        ]
      },
      {
        code: "BS-MTR",
        catId: "CAT-02",
        name: "구동·동력 모터류",
        unitLabel: "중량 (kg) / 대수",
        formula: "모터 기준가 = (LME 전기동 시세 연동) + 희토류·절연·베어링 상태",
        badge: "IDX 121.65 (+2.9%)",
        summary: "서보모터, 감속모터, IE3 인덕션 모터, 동권선 폐모터 실시간 시세 및 재사용 평가",
        quotes: [
          { item: "서보·정밀 감속모터 (정상 가동)", basis: "네오디뮴·엔코더 양호", price: 240000, unit: "원/대", chg: "+3.4%", up: true },
          { item: "고효율 인덕션 모터 (IE3 정상)", basis: "중형 표준 환산", price: 145000, unit: "원/대", chg: "+1.5%", up: true },
          { item: "폐모터 — 동권선 100% 정품", basis: "LME 전기동 시세 추종", price: 1650, unit: "원/kg", chg: "+2.6%", up: true },
          { item: "폐모터 — 대형·감속기 혼합", basis: "주물·동 비중 반영", price: 1120, unit: "원/kg", chg: "+0.9%", up: true }
        ]
      },
      {
        code: "BS-ELEC",
        catId: "CAT-03",
        name: "전기·배전반 기기",
        unitLabel: "개/대 (ea)",
        formula: "배전반 핵심기기 = 용량(kW/AF) · 메이커 · 소손 여부 · 은/동 함량",
        badge: "IDX 118.40 (+2.2%)",
        summary: "인버터, 기중차단기(ACB), 배선용차단기(MCCB), 마그네트(MC), 변압기, 구리 부스바",
        quotes: [
          { item: "산업용 인버터 (메이저 정상품)", basis: "용량·상태 기준 평균", price: 480000, unit: "원/대", chg: "+2.8%", up: true },
          { item: "기중차단기 ACB (인출형 정상)", basis: "1000AF~ 기준 평균", price: 520000, unit: "원/대", chg: "+1.9%", up: true },
          { item: "배선용차단기 MCCB (중대형)", basis: "은접점·재사용 기준", price: 55000, unit: "원/개", chg: "+1.1%", up: true },
          { item: "구리 부스바 / 폐차단기", basis: "동·은 시세 연동", price: 14800, unit: "원/kg", chg: "+2.4%", up: true }
        ]
      },
      {
        code: "BS-PCB",
        catId: "CAT-04",
        name: "제어·전자 PCB·자동화",
        unitLabel: "중량 (kg)",
        formula: "PCB 기준가 = 제어모듈 재사용가 또는 금·팔라듐·동 함량 등급 단가",
        badge: "IDX 109.80 (+1.4%)",
        summary: "PLC 모듈, 서보드라이브, HMI 터치판넬, 통신·금도금 다층 PCB 및 산업용 기판",
        quotes: [
          { item: "A급 통신·서버·금도금 기판", basis: "귀금속·다층 함량 기준", price: 18500, unit: "원/kg", chg: "+2.0%", up: true },
          { item: "B급 산업용 제어·파워 보드", basis: "산업기계 제어기판", price: 6800, unit: "원/kg", chg: "+1.1%", up: true },
          { item: "C급 일반 혼합 기판", basis: "표준 파쇄 등급", price: 1900, unit: "원/kg", chg: "-0.3%", up: false }
        ]
      },
      {
        code: "BS-MAT",
        catId: "CAT-05",
        name: "산업·건축 중고자재",
        unitLabel: "중량 (kg)",
        formula: "중고자재 기준가 = 규격·직진도·재사용성 기준 (신재 대비 35~55%)",
        badge: "IDX 105.10 (+0.7%)",
        summary: "H빔, 각관, 잔넬, SUS 배관·판재, 복공판, 시스템 가설재, 중량랙 현장 직공급",
        quotes: [
          { item: "재사용 H빔·구조용 강재", basis: "규격·상태 양호 기준", price: 680, unit: "원/kg", chg: "+0.9%", up: true },
          { item: "SUS 304 자재·파이프·판재", basis: "재사용·고재 병행", price: 1750, unit: "원/kg", chg: "+1.3%", up: true },
          { item: "복공판·가설·랙 자재", basis: "현장 재투입 기준", price: 540, unit: "원/kg", chg: "+0.4%", up: true }
        ]
      },
      {
        code: "BS-SCRAP",
        catId: "CAT-06",
        name: "비철·스크랩·폐전선",
        unitLabel: "중량 (kg)",
        formula: "폐전선(상동×수율 − 400원 원가) · 고철(매각단가 − 80원 원가)",
        badge: "IDX 126.90 (+3.5%)",
        summary: "325SQ 피복 2.9kg=수율 84% 기준 전선 단가표, 알루미늄·신주·스텐·고철 즉시 정산",
        quotes: [
          { item: "폐전선 (325SQ 84% · 상동 16,500)", basis: "전선 작업원가 400원/kg 별도", price: 13860, unit: "원/kg", chg: "+3.6%", up: true },
          { item: "신주(황동)·비철 스크랩", basis: "LME 비철 시세 연동", price: 7900, unit: "원/kg", chg: "+2.7%", up: true },
          { item: "알루미늄 고재", basis: "LME 알루미늄 연동", price: 2450, unit: "원/kg", chg: "+1.6%", up: true },
          { item: "일반 고철 (상차 기준)", basis: "고철 원가 80원/kg 기준", price: 380, unit: "원/kg", chg: "+1.1%", up: true }
        ]
      }
    ];
