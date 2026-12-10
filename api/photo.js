// 사진 한 장씩 서버를 거쳐 저장소에 올리기 (직접 올리기 주소가 안 될 때의 예비 길)
// 한 번에 한 장(약 0.5MB)만 받으므로 요청 용량 제한(4.5MB)에 걸리지 않습니다.
const db = require("./_lib/db");
const { body, kstDate } = require("./_lib/util");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  if (!db.ready()) return res.status(503).json({ ok: false, error: "storage" });
  const b = body(req);
  const fid = String(b.fid || "");
  const i = Number(b.i);
  const kind = b.kind === "plate" ? "plate" : "photo";
  if (!/^[0-9a-f]{16}$/.test(fid) || !Number.isInteger(i) || i < 1 || i > 30) return res.status(400).json({ ok: false });
  const k = kstDate(), day = `${String(k.getUTCFullYear()).slice(2)}${String(k.getUTCMonth() + 1).padStart(2, "0")}${String(k.getUTCDate()).padStart(2, "0")}`;
  const path = `in/${day}/${fid}/${String(i).padStart(2, "0")}-${kind}.jpg`;
  try {
    const p = await db.uploadPhoto(path, String(b.data || ""));
    if (!p) return res.status(400).json({ ok: false, error: "image" });
    return res.json({ ok: true, path: p });
  } catch (e) { console.error("photo relay", e.message); return res.status(500).json({ ok: false, error: "storage" }); }
};
