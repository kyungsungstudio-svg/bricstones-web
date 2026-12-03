// 방문 통계 수집 (쿠키 없음, IP 저장 안 함). 이 창 세션 ID만 씁니다.
// POST {ev:"pv", sid, path, ref, src, w}  → {id}
// POST {ev:"dur", id, sid, dur}            → 머문 시간(초) 갱신
// POST {ev:"conv", sid}                    → 견적 접수 완료 표시
const db = require("./_lib/db");

const clean = (v, n = 120) => String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, "").trim().slice(0, n);
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|pingdom|monitor/i;

function device(ua, w) {
  if (/ipad|tablet/i.test(ua)) return "태블릿";
  if (/mobi|iphone|android/i.test(ua)) return "휴대폰";
  if (w && w < 760) return "휴대폰";
  return "PC";
}
function os(ua) {
  if (/iphone|ipad|ios/i.test(ua)) return "iOS";
  if (/android/i.test(ua)) return "Android";
  if (/windows/i.test(ua)) return "Windows";
  if (/mac os/i.test(ua)) return "Mac";
  return "기타";
}
function browser(ua) {
  if (/naver\(inapp|whale/i.test(ua)) return /whale/i.test(ua) ? "웨일" : "네이버앱";
  if (/kakaotalk/i.test(ua)) return "카카오톡";
  if (/samsungbrowser/i.test(ua)) return "삼성 인터넷";
  if (/edg\//i.test(ua)) return "Edge";
  if (/chrome|crios/i.test(ua)) return "Chrome";
  if (/safari/i.test(ua)) return "Safari";
  return "기타";
}
// Vercel 이 붙여 주는 위치 헤더(대략적인 시·도 수준). 개인 식별 불가.
const REGION = { "11": "서울", "26": "부산", "27": "대구", "28": "인천", "29": "광주", "30": "대전", "31": "울산", "41": "경기", "42": "강원", "43": "충북", "44": "충남", "45": "전북", "46": "전남", "47": "경북", "48": "경남", "49": "제주", "50": "세종", "51": "강원", "52": "전북" };
function region(h) {
  const c = clean(h["x-vercel-ip-country"], 4);
  if (c && c !== "KR") return "해외(" + c + ")";
  const r = clean(h["x-vercel-ip-country-region"], 8);
  const city = decodeURIComponent(clean(h["x-vercel-ip-city"], 60) || "");
  return (REGION[r] || r || "알 수 없음") + (city ? " · " + city : "");
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  if (!db.ready()) return res.status(200).json({ ok: false });
  let b = req.body; if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = {}; } }
  b = b || {};
  const ua = String(req.headers["user-agent"] || "");
  if (BOT.test(ua)) return res.status(200).json({ ok: true, skip: 1 });
  const sid = clean(b.sid, 40);
  if (!/^[a-z0-9]{8,40}$/i.test(sid)) return res.status(400).json({ ok: false });
  try {
    if (b.ev === "pv") {
      const row = {
        sid, path: clean(b.path, 120) || "/", ref: clean(b.ref, 120) || null, src: clean(b.src, 160) || null,
        device: device(ua, Number(b.w) || 0), os: os(ua), browser: browser(ua), region: region(req.headers),
      };
      const [r] = await db.rest("visits", { method: "POST", body: row, prefer: "return=representation" });
      return res.status(200).json({ ok: true, id: r && r.id });
    }
    if (b.ev === "dur") {
      const dur = Math.max(0, Math.min(3600, Math.round(Number(b.dur) || 0)));
      await db.rest(`visits?id=eq.${Number(b.id)}&sid=eq.${encodeURIComponent(sid)}`, { method: "PATCH", body: { dur } });
      return res.status(200).json({ ok: true });
    }
    if (b.ev === "conv") {
      await db.rest(`visits?sid=eq.${encodeURIComponent(sid)}`, { method: "PATCH", body: { converted: true } });
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ ok: false });
  } catch (e) { console.error("track", e.message); return res.status(200).json({ ok: false }); }
};
