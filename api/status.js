// 진행 조회: 접수번호 + 휴대폰 번호가 모두 맞아야 보여줌
const db = require("./_lib/db");
const { clean, digits } = require("./_lib/util");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const no = clean(req.query.no, 20).toUpperCase(), phone = digits(req.query.phone);
  if (!/^BS-\d{6}-\d{4}$/.test(no) || !/^01\d{8,9}$/.test(phone)) return res.status(400).json({ ok: false, error: "접수번호와 휴대폰 번호를 확인해 주세요." });
  if (!db.ready()) return res.status(503).json({ ok: false, error: "진행 조회가 아직 연결되지 않았습니다. 전화로 문의해 주세요." });
  try {
    const rows = await db.rest(`inquiries?receipt_no=eq.${encodeURIComponent(no)}&phone=eq.${phone}&select=receipt_no,created_at,name,req_type,location,detail,status&limit=1`);
    if (!rows || !rows.length) { await new Promise((r) => setTimeout(r, 600)); return res.status(404).json({ ok: false, error: "일치하는 접수 내역이 없습니다." }); }
    const r = rows[0];
    const d = new Date(new Date(r.created_at).getTime() + 9 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " ");
    return res.json({ ok: true, data: { receiptNo: r.receipt_no, createdAt: d, name: r.name, reqType: r.req_type, location: r.location, detail: r.detail, status: r.status } });
  } catch (e) { console.error(e.message); return res.status(500).json({ ok: false, error: "조회 중 오류가 났습니다." }); }
};
