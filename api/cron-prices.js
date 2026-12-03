// 하루 1번(Vercel Cron) 국제 비철 시세를 가져와 시세판(prices 표)을 갱신합니다.
// 출처: metals.dev (환경변수 METALS_DEV_KEY). 코발트·탄산리튬은 무료 출처가 없어 관리자 화면에서 직접 입력합니다.
const db = require("./_lib/db");

const MAP = [
  { key: "lme_cu", src: ["lme_copper", "copper"], label: "국제 구리", sort: 10 },
  { key: "lme_al", src: ["lme_aluminum", "aluminum"], label: "국제 알루미늄", sort: 11 },
  { key: "lme_ni", src: ["lme_nickel", "nickel"], label: "국제 니켈", sort: 12 },
  { key: "lme_zn", src: ["lme_zinc", "zinc"], label: "국제 아연", sort: 13 },
  { key: "lme_pb", src: ["lme_lead", "lead"], label: "국제 납", sort: 14 },
  { key: "lme_sn", src: ["lme_tin", "tin"], label: "국제 주석", sort: 15 }
];

module.exports = async function handler(req, res) {
  // Vercel Cron 은 Authorization: Bearer <CRON_SECRET> 를 붙여 호출합니다
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ ok: false });
  const apiKey = process.env.METALS_DEV_KEY;
  if (!apiKey || !db.ready()) return res.status(500).json({ ok: false, error: "METALS_DEV_KEY 또는 DB 설정 없음" });

  let metals;
  try {
    const r = await fetch(`https://api.metals.dev/v1/latest?api_key=${encodeURIComponent(apiKey)}&currency=USD&unit=mt`);
    const j = await r.json();
    if (!r.ok || j.status === "failure" || !j.metals) throw new Error(j.error_message || `HTTP ${r.status}`);
    metals = j.metals;
  } catch (e) {
    console.error("metals.dev", e.message);
    return res.status(502).json({ ok: false, error: e.message });
  }

  const old = {};
  try { for (const p of (await db.rest("prices?select=key,value") || [])) old[p.key] = Number(p.value); } catch (_) {}

  const rows = [], now = new Date().toISOString();
  for (const m of MAP) {
    const v = m.src.map((k) => Number(metals[k])).find((x) => x > 0);
    if (!v) continue;
    const value = Math.round(v), pv = old[m.key];
    const ch = pv ? ((value - pv) / pv) * 100 : 0;
    rows.push({ key: m.key, label: m.label, value, unit: "$/t", change: pv ? `${ch >= 0 ? "+" : ""}${ch.toFixed(2)}%` : "", dir: ch > 0 ? "up" : ch < 0 ? "down" : "", sort: m.sort, updated_at: now });
  }
  if (!rows.length) return res.status(502).json({ ok: false, error: "받은 시세 없음" });
  await db.rest("prices?on_conflict=key", { method: "POST", prefer: "resolution=merge-duplicates", body: rows });
  return res.json({ ok: true, updated: rows.map((r) => `${r.key}=${r.value}`) });
};
