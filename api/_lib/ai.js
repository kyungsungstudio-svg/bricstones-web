// 제미나이로 짧은 상담 답변 만들기 — 홈페이지 상담창과 카카오톡 채널이 같이 씁니다.
// 토큰 절약: 가벼운 모델, 짧은 시스템 안내, 최근 대화 6개만, 답변 최대 약 300토큰.
const env = process.env;
const MODEL = () => env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const ready = () => !!env.GEMINI_API_KEY;

const GUIDE = `너는 "브릭스톤(BRICSTONES)" 상담원이다. 중고기계 매입과 공장 철거·정리를 하는 회사다.
말투: 존댓말, 짧게(3~5문장). 모르는 건 추측하지 말고 "담당자가 확인해 드립니다"라고 한다.
할 일:
- 중고기계·생산라인 매입(주력), 공장·설비 철거와 정리, 폐전선·고철 매입, 교체용 중고설비 구해 드리기.
- 품목: CNC·공작기계, 프레스, 사출·압출기, 냉동기, 반도체 설비, 화학·탱크류, 식품설비, 자동차부품 라인, 철강·코일·부자재·스크랩.
- 견적은 홈페이지 "30초 견적"에 라인명·기계명·수량·연식·처리능력, 시·도와 시·군·구, 명판 사진 1장과 사진 3장 이상을 올리면 가장 빠르다.
- 등록은 무료. 본인 기계로 확인되면 1대당 주유권·상품권 1만원(최대 5만원), 판매되면 추가 대금.
- 다른 분 기계를 소개하면 거래가 성사될 때만 소개비(성사 금액의 10% 기준, 금액에 따라 조정). 같은 기계는 먼저 접수한 분 기준.
금지: 가격·매입가 확답, 날짜 약속, 다른 매입업체·바이어 정보, 전화번호 안내 강요. 가격은 "사진과 명판을 보고 가견적을 드립니다"로 안내한다.
업무와 무관한 질문은 정중히 견적 상담으로 돌린다.`;

async function answer(history, { timeoutMs = 8000, short = false } = {}) {
  if (!ready()) return null;
  const turns = (history || []).slice(-6).map((m) => ({
    role: m.role === "bot" ? "model" : "user",
    parts: [{ text: String(m.text || "").slice(0, 600) }],
  })).filter((t) => t.parts[0].text);
  if (!turns.length || turns[turns.length - 1].role !== "user") return null;
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL()}:generateContent`, {
      method: "POST", signal: ctl.signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: GUIDE + (short ? "\n카카오톡이므로 3문장 이내." : "") }] },
        contents: turns,
        generationConfig: { maxOutputTokens: short ? 200 : 320, temperature: 0.4 },
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { console.error("gemini", r.status, j.error && j.error.message); return null; }
    const text = ((j.candidates || [])[0]?.content?.parts || []).map((p) => p.text || "").join("").trim();
    return text || null;
  } catch (e) { console.error("gemini", e.name === "AbortError" ? "timeout" : e.message); return null; }
  finally { clearTimeout(t); }
}

// 관리자 전용: 자유 프롬프트 (가격 참고 등)
async function ask(system, text, { maxTokens = 500, timeoutMs = 15000 } = {}) {
  if (!ready()) return null;
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL()}:generateContent`, {
      method: "POST", signal: ctl.signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: String(text).slice(0, 4000) }] }],
        generationConfig: { maxOutputTokens: maxTokens, temperature: 0.3 } }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { console.error("gemini", r.status, j.error && j.error.message); return null; }
    return ((j.candidates || [])[0]?.content?.parts || []).map((p) => p.text || "").join("").trim() || null;
  } catch (e) { console.error("gemini", e.message); return null; } finally { clearTimeout(t); }
}

// 현장 실사: 사진 1장을 읽어 JSON으로 돌려줍니다 (관리자 전용)
const READ_GUIDE = `너는 산업기기 실사 보조다. 사진에서 보이는 글자·숫자만 읽어 JSON 하나로만 답한다. 추측 금지, 안 보이면 null.
사진 종류를 판단한다: "명판"(제조사 명판·라벨), "시간"(컨트롤러·계기판의 운전/전원/주축/부하 시간·카운터 화면), "백래시"(화낙 등 파라미터 1851/1852 화면), "기타".
JSON 키: {"type":"명판|시간|백래시|기타","maker":문자열,"model":문자열,"serial":문자열,"year":숫자(제조년 4자리),"spec":"용량·출력·전압 등 핵심 사양 한 줄",
"power_h":숫자(전원·통전 시간, 시간 단위),"active_h":숫자(주축·실가동·부하·운전 시간, 시간 단위),"count":숫자(공구교환·기동·샷 횟수),
"backlash":{"x":숫자,"y":숫자,"z":숫자}(1851 값 그대로),"kind_hint":"기기 종류 추정(예: 머시닝센터, 스크류 공기압축기)","note":"읽은 근거 한 줄"}
시간이 "12345:30" 또는 "12345H 30M"이면 시간 단위 숫자 12345.5로, 분·초만 있으면 시간으로 환산한다. 제조년월(예: 2019.05, MFG 2019)이면 year=2019.`;

async function readPhoto(base64, mime = "image/jpeg", { timeoutMs = 25000 } = {}) {
  if (!ready()) return { error: "AI 키(GEMINI_API_KEY)가 아직 설정되지 않았습니다." };
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_VISION_MODEL || MODEL()}:generateContent`, {
      method: "POST", signal: ctl.signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: READ_GUIDE }] },
        contents: [{ role: "user", parts: [{ inline_data: { mime_type: mime, data: base64 } }, { text: "이 사진을 읽어 JSON으로." }] }],
        generationConfig: { maxOutputTokens: 600, temperature: 0, responseMimeType: "application/json" },
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { console.error("gemini-vision", r.status, j.error && j.error.message); return { error: "사진 읽기 실패 (" + r.status + ")" }; }
    const text = ((j.candidates || [])[0]?.content?.parts || []).map((p) => p.text || "").join("").trim();
    const m = text.match(/\{[\s\S]*\}/);
    try { return JSON.parse(m ? m[0] : text); } catch { return { error: "읽은 내용을 정리하지 못했습니다.", raw: text.slice(0, 300) }; }
  } catch (e) { return { error: e.name === "AbortError" ? "시간 초과" : e.message }; }
  finally { clearTimeout(t); }
}

module.exports = { answer, ask, ready, readPhoto };
