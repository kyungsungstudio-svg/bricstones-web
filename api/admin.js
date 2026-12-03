// 대표님 전용 API — /api/admin?a=<작업>
// 환경변수: ADMIN_PASSWORD (8자 이상), ADMIN_SECRET (선택), SUPABASE_URL, SUPABASE_SERVICE_KEY
const db = require("./_lib/db");
const auth = require("./_lib/auth");
const { clean, cleanMulti, digits, body } = require("./_lib/util");
const send = require("./_lib/send");

const STATUSES = ["신규", "연락", "방문", "계약", "완료", "보류"];
const num = (v) => { const n = Number(String(v).replace(/,/g, "")); return Number.isFinite(n) ? n : null; };
const csv = (rows, cols) => "﻿" + [cols.map((c) => c[1]).join(",")].concat(rows.map((r) => cols.map(([k]) => `"${String(r[k] == null ? "" : typeof r[k] === "object" ? JSON.stringify(r[k]) : r[k]).replace(/"/g, '""')}"`).join(","))).join("\r\n");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex");
  const a = clean(req.query.a, 30), b = req.method === "POST" ? body(req) : {};

  if (a === "login" && req.method === "POST") {
    if (!process.env.ADMIN_PASSWORD) return res.status(503).json({ ok: false, error: "관리자 비밀번호가 아직 설정되지 않았습니다." });
    if (!auth.checkPassword(b.password)) { await new Promise((r) => setTimeout(r, 1200)); return res.status(401).json({ ok: false, error: "비밀번호가 맞지 않습니다." }); }
    res.setHeader("Set-Cookie", auth.makeCookie());
    return res.json({ ok: true });
  }
  if (a === "logout") { res.setHeader("Set-Cookie", auth.clearCookie()); return res.json({ ok: true }); }
  if (!auth.isAdmin(req)) return res.status(401).json({ ok: false, error: "login" });
  if (a === "me") return res.json({ ok: true, db: db.ready(), sms: send.smsReady(), mail: send.mailReady() });
  if (!db.ready()) return res.status(503).json({ ok: false, error: "저장소(Supabase)가 아직 연결되지 않았습니다." });

  try {
    switch (a) {
      case "inquiries": {
        const st = clean(req.query.status, 10);
        const q = `inquiries?select=*&order=created_at.desc&limit=300${STATUSES.includes(st) ? `&status=eq.${encodeURIComponent(st)}` : ""}`;
        const rows = await db.rest(q);
        const all = rows.slice(0, 120).flatMap((r) => r.photos || []);
        const signed = await db.signMany(all);
        for (const r of rows) r.photoUrls = (r.photos || []).map((p) => (signed[p] ? { url: signed[p], plate: /-plate\.jpg$/.test(p) } : null)).filter(Boolean);
        return res.json({ ok: true, rows });
      }
      case "costbook": return res.json({ ok: true, ...require("./_lib/costbook") });
      case "stats": {
        const days = Math.min(90, Math.max(1, Number(b.days || req.query.days) || 7));
        const since = new Date(Date.now() - days * 864e5).toISOString();
        const rows = await db.rest(`visits?select=sid,path,ref,src,device,os,browser,region,dur,converted,created_at&created_at=gte.${since}&order=created_at.desc&limit=20000`);
        return res.json({ ok: true, days, rows });
      }
      case "ai-price": {
        const ai = require("./_lib/ai");
        if (!ai.ready()) return res.json({ ok: false, error: "GEMINI_API_KEY가 없습니다." });
        const [r] = await db.rest(`inquiries?id=eq.${Number(b.id)}&select=req_type,location,detail,items,needs`);
        if (!r) return res.json({ ok: false, error: "접수를 찾지 못했습니다." });
        const sys = "너는 한국 중고기계·산업설비 매입 시세를 잘 아는 참고 도우미다. 관리자(매입업자) 내부 참고용이다. " +
          "각 기계별로 한국 중고 매입가 대략 범위(원)를 제시하고, 근거(연식·톤수·브랜드·수요), 가격을 크게 바꿀 확인 사항(명판, 작동 여부, 컨트롤러, 반출 난이도)을 짧게 적는다. " +
          "고철 처분가와 재판매가를 구분한다. 확신이 낮으면 범위를 넓게 하고 '확신 낮음'이라고 쓴다. 표 없이 줄글 목록, 600자 이내.";
        const txt = `구분: ${r.req_type}\n위치: ${r.location || "-"}\n기계: ${JSON.stringify(r.items || [])}\n내용: ${r.detail || ""}`;
        const out = await ai.ask(sys, txt, { maxTokens: 700 });
        return res.json({ ok: !!out, text: out || "", error: out ? undefined : "AI 응답이 없습니다." });
      }
      case "inquiry-update": {
        const patch = {};
        if (STATUSES.includes(b.status)) patch.status = b.status;
        if (typeof b.memo === "string") patch.memo = cleanMulti(b.memo, 2000);
        if (["", "확인중", "지급 대상", "지급 완료", "대상 아님"].includes(b.reward)) patch.reward = b.reward || null;
        await db.rest(`inquiries?id=eq.${Number(b.id)}`, { method: "PATCH", body: patch });
        return res.json({ ok: true });
      }
      case "prices": return res.json({ ok: true, rows: await db.rest("prices?select=*&order=sort.asc") });
      case "prices-save": {
        const items = (Array.isArray(b.items) ? b.items : []).slice(0, 30).map((p, i) => ({
          key: clean(p.key, 30), label: clean(p.label, 40), value: num(p.value), unit: clean(p.unit, 10),
          change: clean(p.change, 20), dir: ["up", "down"].includes(p.dir) ? p.dir : "", sort: Number(p.sort) || (i + 1) * 10, updated_at: new Date().toISOString()
        })).filter((p) => p.key && p.label && p.value != null);
        await db.rest("prices?on_conflict=key", { method: "POST", prefer: "resolution=merge-duplicates", body: items });
        return res.json({ ok: true, saved: items.length });
      }
      case "records": return res.json({ ok: true, rows: await db.rest("records?select=*&order=work_date.desc,id.desc&limit=500") });
      case "record-add": {
        const r = { work_date: clean(b.work_date, 10) || null, site: clean(b.site, 80), item: clean(b.item, 80), weight_kg: num(b.weight_kg),
          unit_price: num(b.unit_price), yield_pct: num(b.yield_pct), amount: num(b.amount), note: cleanMulti(b.note, 500) };
        if (!r.site || !r.item) return res.status(400).json({ ok: false, error: "현장과 품목을 적어 주세요." });
        await db.rest("records", { method: "POST", body: r });
        return res.json({ ok: true });
      }
      case "record-delete": await db.rest(`records?id=eq.${Number(b.id)}`, { method: "DELETE" }); return res.json({ ok: true });
      case "notes": return res.json({ ok: true, rows: await db.rest("notes?select=*&order=created_at.desc&limit=200") });
      case "note-add": {
        const t = cleanMulti(b.body, 3000); if (!t) return res.status(400).json({ ok: false, error: "내용을 적어 주세요." });
        await db.rest("notes", { method: "POST", body: { body: t } }); return res.json({ ok: true });
      }
      case "note-delete": await db.rest(`notes?id=eq.${Number(b.id)}`, { method: "DELETE" }); return res.json({ ok: true });
      // 매입처(전국 중고기계 매입업체) 명부
      case "buyers": return res.json({ ok: true, rows: await db.rest("buyers?select=*&order=status.asc,company.asc&limit=2000") });
      case "buyer-save": {
        const r = { company: clean(b.company, 80), contact: clean(b.contact, 40), phone: clean(b.phone, 30), email: clean(b.email, 120),
          country: clean(b.country, 30) || "한국", kind: b.kind === "판매채널" ? "판매채널" : "매입업체", website: clean(b.website, 200), lang: b.lang === "en" ? "en" : "ko",
          region: clean(b.region, 80), items: cleanMulti(b.items, 500), terms: cleanMulti(b.terms, 800),
          grade: ["A", "B", "C"].includes(b.grade) ? b.grade : "B", status: ["승인", "대기", "중지"].includes(b.status) ? b.status : "승인", memo: cleanMulti(b.memo, 1000) };
        if (!r.company) return res.status(400).json({ ok: false, error: "업체명을 적어 주세요." });
        if (b.id) await db.rest(`buyers?id=eq.${Number(b.id)}`, { method: "PATCH", body: r });
        else await db.rest("buyers", { method: "POST", body: { ...r, source: "직접" } });
        return res.json({ ok: true });
      }
      case "buyers-import": {
        const list = (Array.isArray(b.rows) ? b.rows : []).slice(0, 500).map((x) => ({
          company: clean(x.company, 80), contact: clean(x.contact, 40), phone: clean(x.phone, 30), email: clean(x.email, 120),
          country: clean(x.country, 30) || "한국", region: clean(x.region, 80), kind: x.kind === "판매채널" ? "판매채널" : "매입업체",
          website: clean(x.website, 200), items: cleanMulti(x.items, 500), terms: cleanMulti(x.terms, 800), memo: cleanMulti(x.memo, 1000),
          grade: ["A", "B", "C"].includes(x.grade) ? x.grade : "B", status: "승인", source: "가져오기", lang: /한국|korea/i.test(x.country || "한국") ? "ko" : "en" })).filter((x) => x.company);
        const have = new Set((await db.rest("buyers?select=company&limit=5000")).map((x) => x.company.toLowerCase()));
        const fresh = list.filter((x) => !have.has(x.company.toLowerCase()));
        if (fresh.length) await db.rest("buyers", { method: "POST", body: fresh });
        return res.json({ ok: true, added: fresh.length, skipped: list.length - fresh.length });
      }
      case "buyer-status": {
        if (!["승인", "대기", "중지"].includes(b.status)) return res.status(400).json({ ok: false });
        await db.rest(`buyers?id=eq.${Number(b.id)}`, { method: "PATCH", body: { status: b.status } }); return res.json({ ok: true });
      }
      case "buyer-delete": await db.rest(`buyers?id=eq.${Number(b.id)}`, { method: "DELETE" }); return res.json({ ok: true });
      // 공급 제안: 대표님이 쓴 문구를 고른 매입처에 문자/이메일로 보냄 (판매 고객 정보는 화면에서 자동으로 빠짐)
      case "offer-send": {
        const ids = (Array.isArray(b.buyer_ids) ? b.buyer_ids : []).map(Number).filter(Boolean).slice(0, 50);
        const text = cleanMulti(b.message, 1500);
        if (!ids.length || !text) return res.status(400).json({ ok: false, error: "매입처와 보낼 내용을 확인해 주세요." });
        const list = await db.rest(`buyers?select=id,company,phone,email,status&id=in.(${ids.join(",")})`);
        const how = b.how === "mail" ? "mail" : b.how === "both" ? "both" : "sms";
        const result = {};
        for (const x of list.filter((x) => x.status === "승인")) {
          const r = {};
          if (how !== "mail") r.sms = await send.sms(x.phone, text, "브릭스톤 중고설비 공급 안내");
          if (how !== "sms") r.mail = await send.mail(x.email, "[브릭스톤] 중고설비 공급 안내", text);
          result[x.company] = r;
        }
        const now = new Date().toISOString();
        await db.rest(`buyers?id=in.(${list.map((x) => x.id).join(",")})`, { method: "PATCH", body: { last_offer_at: now } });
        await db.rest("offers", { method: "POST", body: { inquiry_id: Number(b.inquiry_id) || null, buyer_ids: ids, message: text, result } });
        return res.json({ ok: true, result });
      }
      case "offers": return res.json({ ok: true, rows: await db.rest(`offers?select=*&order=created_at.desc&limit=50${b.inquiry_id || req.query.inquiry ? `&inquiry_id=eq.${Number(req.query.inquiry)}` : ""}`) });
      case "export": {
        const t = clean(req.query.type, 20);
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        if (t === "buyers") {
          res.setHeader("Content-Disposition", 'attachment; filename="bricstones-buyers.csv"');
          return res.send(csv(await db.rest("buyers?select=*&order=company.asc"), [["company", "업체명"], ["country", "국가"], ["kind", "구분"], ["contact", "담당자"], ["phone", "연락처"], ["email", "이메일"], ["website", "웹사이트"], ["region", "지역"], ["items", "매입 품목"], ["terms", "조건"], ["grade", "등급"], ["status", "상태"], ["source", "등록 경로"], ["last_offer_at", "최근 제안"], ["memo", "메모"]]));
        }
        if (t === "records") {
          res.setHeader("Content-Disposition", 'attachment; filename="bricstones-records.csv"');
          return res.send(csv(await db.rest("records?select=*&order=work_date.desc"), [["work_date", "작업일"], ["site", "현장"], ["item", "품목"], ["weight_kg", "중량(kg)"], ["unit_price", "단가(원)"], ["yield_pct", "수율(%)"], ["amount", "금액(원)"], ["note", "메모"]]));
        }
        res.setHeader("Content-Disposition", 'attachment; filename="bricstones-inquiries.csv"');
        return res.send(csv(await db.rest("inquiries?select=*&order=created_at.desc"), [["receipt_no", "접수번호"], ["created_at", "접수일시"], ["status", "상태"], ["req_type", "유형"], ["name", "업체/성함"], ["phone", "휴대폰"], ["email", "이메일"], ["location", "현장"], ["detail", "내용"], ["memo", "메모"]]));
      }
      default: return res.status(404).json({ ok: false, error: "unknown" });
    }
  } catch (e) { console.error(a, e.message); return res.status(500).json({ ok: false, error: "처리 중 오류가 났습니다." }); }
};
