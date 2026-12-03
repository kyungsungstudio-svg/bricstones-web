// 매입업체 자가 등록 (비공개 링크 /partner 에서만 사용)
// 등록 내용은 '대기' 상태로 저장되고, 대표님이 관리 화면에서 승인합니다.
// 이 API는 저장만 하며, 어떤 명부나 견적 내용도 돌려주지 않습니다.
const db = require("./_lib/db");
const { clean, cleanMulti, digits, body } = require("./_lib/util");
const { mail } = require("./_lib/send");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex");
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  const b = body(req);
  if (b.website) return res.json({ ok: true }); // 자동 등록 차단용 빈칸
  const r = {
    company: clean(b.company, 80), contact: clean(b.contact, 40), phone: b.lang === "en" ? clean(b.phone, 30) : digits(b.phone).slice(0, 11),
    email: clean(b.email, 120), region: clean(b.region, 80), items: cleanMulti(b.items, 500), terms: cleanMulti(b.terms, 800),
    status: "대기", source: b.lang === "en" ? "해외 자가등록" : "자가등록", grade: "B",
    country: clean(b.country, 30) || (b.lang === "en" ? "" : "한국"), website: clean(b.website_url, 200), lang: b.lang === "en" ? "en" : "ko", kind: "매입업체"
  };
  const en = r.lang === "en";
  if (!r.company || !r.items) return res.status(400).json({ ok: false, error: en ? "Please enter your company name and the equipment you buy." : "업체명과 매입 품목을 적어 주세요." });
  if (en ? !(r.phone.length >= 7 || /@/.test(r.email)) : !/^0\d{8,10}$/.test(r.phone)) return res.status(400).json({ ok: false, error: en ? "Please enter a phone/WhatsApp number or an email." : "연락처를 확인해 주세요." });
  if (en && r.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) return res.status(400).json({ ok: false, error: "Please check your email address." });
  if (!b.agree) return res.status(400).json({ ok: false, error: en ? "Please agree to the data notice." : "정보 수집에 동의해 주세요." });
  if (!db.ready()) return res.status(503).json({ ok: false, error: "잠시 후 다시 시도해 주세요." });
  try {
    await db.rest("buyers", { method: "POST", body: r });
    if (process.env.OWNER_EMAIL) mail(process.env.OWNER_EMAIL, `[${r.lang === "en" ? "해외 " : ""}매입처 등록 대기] ${r.company} · ${r.country || ""} ${r.region}`, `${r.company} (${r.contact} ${r.phone})\n지역: ${r.region}\n품목: ${r.items}\n조건: ${r.terms}\n\n관리 화면 > 매입처에서 승인해 주세요.`).catch(() => {});
    return res.json({ ok: true });
  } catch (e) { console.error("partner", e.message); return res.status(500).json({ ok: false, error: "저장하지 못했습니다. 잠시 후 다시 시도해 주세요." }); }
};
