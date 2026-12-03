// 카카오톡 채널 챗봇(카카오 i 오픈빌더) 스킬 서버.
// 오픈빌더 > 스킬 URL: https://www.bricstones.com/api/kakao?key=<KAKAO_SKILL_KEY>
// 카카오는 5초 안에 응답해야 해서 4초 안에 못 받으면 안내 문구로 답합니다.
const ai = require("./_lib/ai");
const SITE = "https://www.bricstones.com";

const out = (text, withButton = true) => ({
  version: "2.0",
  template: {
    outputs: [{ simpleText: { text: text.slice(0, 990) } }],
    quickReplies: withButton ? [
      { label: "사진으로 견적", action: "webLink", webLinkUrl: SITE + "/?quote=1" },
      { label: "매입 품목", action: "message", messageText: "어떤 기계를 매입하나요?" },
      { label: "등록 보상", action: "message", messageText: "기계 등록하면 보상이 있나요?" },
    ] : undefined,
  },
});

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(200).json(out("브릭스톤 상담 챗봇입니다."));
  const key = process.env.KAKAO_SKILL_KEY;
  if (key && req.query.key !== key) return res.status(403).json({ ok: false });
  let body = req.body; if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  const utter = String(body && body.userRequest && body.userRequest.utterance || "").trim();
  if (!utter) return res.status(200).json(out("궁금하신 기계나 현장을 말씀해 주세요."));
  const reply = (await ai.answer([{ role: "user", text: utter }], { timeoutMs: 4000, short: true })) || require("./chat").faq?.(utter);
  return res.status(200).json(out(reply || "확인 후 담당자가 답변드리겠습니다. 빠른 견적은 아래 '사진으로 견적'을 눌러 기계 정보와 사진을 남겨 주세요."));
};
