// 사진 직접 올리기 — 사진을 서버를 거치지 않고 저장소(Supabase Storage)에 바로 올리도록
// 한 번만 쓸 수 있는 업로드 주소를 발급합니다. (사진이 많아도 용량 제한에 걸리지 않게)
const crypto = require("crypto");
const db = require("./_lib/db");
const { body, kstDate } = require("./_lib/util");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  if (!db.ready()) return res.status(503).json({ ok: false, error: "storage" });
  const b = body(req);
  const kinds = (Array.isArray(b.kinds) ? b.kinds : []).slice(0, 30).map((k) => (k === "plate" ? "plate" : "photo"));
  if (!kinds.length) return res.status(400).json({ ok: false });
  const k = kstDate(), day = `${String(k.getUTCFullYear()).slice(2)}${String(k.getUTCMonth() + 1).padStart(2, "0")}${String(k.getUTCDate()).padStart(2, "0")}`;
  const folder = `in/${day}/${crypto.randomBytes(8).toString("hex")}`;
  try {
    const items = await Promise.all(kinds.map(async (kind, i) => {
      const path = `${folder}/${String(i + 1).padStart(2, "0")}-${kind}.jpg`;
      return { path, url: await db.signUpload(path) };
    }));
    return res.json({ ok: true, items });
  } catch (e) { console.error("upload", e.message); return res.status(500).json({ ok: false, error: "storage" }); }
};
