// 홈페이지 AI 상담창: POST { messages:[{role:"user"|"bot", text}] } → { ok, reply }
// 제미나이 키가 없거나 실패하면 아래 키워드 답변(FAQ)으로 답합니다. 대화는 저장하지 않습니다.
const ai = require("./_lib/ai");

const FAQ = [
  [/품목|어떤 기계|무슨 기계|매입하|취급/, "CNC·공작기계, 프레스, 사출·압출기, 냉동기, 반도체 설비, 화학·탱크류, 식품설비, 자동차부품 라인, 철강·코일·부자재·스크랩까지 매입합니다. 라인 전체도, 기계 한 대도 됩니다."],
  [/견적|얼마|가격|시세|단가|매입가/, "'30초 견적'에 라인명·기계명·수량·연식·처리능력과 시·도, 시·군·구를 적고 명판 사진 1장과 기계 사진 3장 이상을 올려 주세요. 사진과 명판을 보고 가견적을 드립니다."],
  [/보상|상품권|주유권|혜택|무료/, "등록은 무료입니다. 본인 기계로 확인되면 1대당 주유권·상품권 1만원(최대 5만원)을 드리고, 판매되면 추가 대금을 드립니다."],
  [/소개|중개|나까마|수수료|소개비/, "다른 분 기계를 소개해 주시면 거래가 성사될 때 소개비를 드립니다(성사 금액의 10% 기준, 금액에 따라 조정). 같은 기계는 먼저 접수한 분 기준입니다. 견적 창에서 '소개'를 골라 주세요."],
  [/철거|정리|폐업|이전|공장/, "공장·라인 철거와 정리도 합니다. 쓸 수 있는 기계는 매입해서 철거 비용에서 정산해 드립니다. 현장 사진과 위치를 '30초 견적'에 남겨 주세요."],
  [/전선|고철|스크랩|폐기|불용/, "폐전선·고철·불용품도 매입합니다. 규격(예: 325SQ)과 대략의 양, 사진을 남겨 주시면 시세로 계산해 드립니다."],
  [/지역|어디|출장|방문|지방/, "전국 출장 매입합니다. 수도권 산업단지는 더 빠르게 방문할 수 있습니다."],
  [/구해|필요|찾|구매|대체/, "필요한 중고설비도 구해 드립니다. 견적 창의 '필요한 설비' 칸에 기계명·수량·사양을 적어 주세요."],
  [/CNC|프레스|사출|압출|냉동|반도체|탱크|식품|라인|대\b|\d+\s*대/i, "좋습니다. 명판 사진과 기계 사진, 위치(시·도, 시·군·구)를 '사진으로 견적 넣기'에 올려 주시면 확인해서 가견적을 드립니다."],
];
const faq = (t) => { for (const [re, a] of FAQ) if (re.test(t)) return a; return null; };
const FALLBACK = "기계명·수량·지역을 조금 더 알려 주시겠어요? 빠른 확인은 '사진으로 견적 넣기'에 사진과 명판을 올려 주시면 담당자가 연락드립니다.";
const hits = new Map(); // 간단한 남용 방지: IP당 1분 12회

module.exports = async (req, res) => {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ ok: false }); }
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0] || "x";
  const now = Date.now(); const list = (hits.get(ip) || []).filter((t) => now - t < 60000);
  if (list.length >= 12) return res.status(429).json({ ok: false, reply: "잠시 후 다시 물어봐 주세요." });
  list.push(now); hits.set(ip, list); if (hits.size > 5000) hits.clear();

  let body = req.body; if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  const msgs = Array.isArray(body && body.messages) ? body.messages : [];
  const last = String((msgs[msgs.length - 1] || {}).text || "");
  const reply = (await ai.answer(msgs)) || faq(last);
  return res.status(200).json({ ok: !!reply, reply: reply || FALLBACK });
};
module.exports.faq = faq;
