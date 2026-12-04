// 현장 실사 도구 API (대표님·실사자 전용) — /api/field?a=<작업>
// 평가 비율·공식은 서버(_lib/valuation.js)에만 있고, 화면에는 결과 금액만 보냅니다.
const db = require("./_lib/db");
const auth = require("./_lib/auth");
const ai = require("./_lib/ai");
const V = require("./_lib/valuation");
const { clean, cleanMulti, body } = require("./_lib/util");

const csvRow = (a) => a.map((v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`).join(",");
const ITEM_KEYS = ["kind", "kind_name", "maker", "maker_grade", "model", "serial", "year", "plate_ok", "spec", "qty", "new_price", "ton",
  "power_h", "active_h", "count", "bx", "by", "bz", "record", "running", "test", "measure", "worst", "grade", "removal", "docs", "memo"];

function cleanItem(x = {}) {
  const it = {};
  for (const k of ITEM_KEYS) it[k] = k === "plate_ok" ? !!x[k] : clean(x[k], k === "memo" || k === "measure" ? 400 : 120);
  it.checks = Array.isArray(x.checks) ? x.checks.slice(0, 12).map((s) => (["ok", "bad", "unk"].includes(s) ? s : "unk")) : [];
  it.photos = Array.isArray(x.photos) ? x.photos.filter((p) => /^field\/[\w\-/.]+$/.test(p)).slice(0, 30) : [];
  it.reads = Array.isArray(x.reads) ? x.reads.slice(0, 30) : [];
  return it;
}

async function scrapPrice() {
  try { const r = await db.rest("prices?select=value&key=eq.scrap_steel"); return Number(r[0] && r[0].value) || 300; } catch { return 300; }
}

function evaluate(items, sp) {
  const out = items.map((it) => ({ ...it, result: V.value(it, { scrapPrice: sp }) }));
  const sum = (k) => out.reduce((s, x) => s + (x.result[k] || 0), 0);
  return { items: out, totals: { fmv: sum("fmv"), olv: sum("olv"), flv: sum("flv"), nolv: sum("nolv"), scrap: sum("scrap"),
    count: out.length, unsubmitted: out.filter((x) => x.result.record === "미제출" || x.result.record === "조작 의심").length } };
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex");
  if (!auth.isAdmin(req)) return res.status(401).json({ ok: false, error: "login" });
  const a = clean(req.query.a, 20), b = req.method === "POST" ? body(req) : {};

  try {
    if (a === "kinds") return res.json({ ok: true, kinds: V.publicKinds(), grades: V.GRADES, makers: V.MAKER, removal: V.REMOVE, ai: ai.ready(), db: db.ready() });

    // 사진 1장: 보관 + 읽기
    if (a === "read" && req.method === "POST") {
      const dataUrl = String(b.image || "");
      const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(dataUrl);
      if (!m) return res.status(400).json({ ok: false, error: "사진 형식이 맞지 않습니다." });
      let path = null;
      if (db.ready()) {
        const sid = /^[\w-]{1,40}$/.test(b.survey || "") ? b.survey : "draft";
        path = `field/${sid}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
        try { await db.uploadPhoto(path, dataUrl); } catch (e) { console.error(e.message); path = null; }
      }
      const read = b.read === false ? null : await ai.readPhoto(m[2], m[1]);
      return res.json({ ok: true, path, read });
    }

    // 저장 없이 계산만
    if (a === "calc" && req.method === "POST") {
      const items = (Array.isArray(b.items) ? b.items : []).slice(0, 200).map(cleanItem);
      return res.json({ ok: true, ...evaluate(items, await scrapPrice()) });
    }

    if (!db.ready()) return res.status(503).json({ ok: false, error: "저장소(Supabase)가 아직 연결되지 않았습니다." });

    switch (a) {
      case "save": {
        if (req.method !== "POST") break;
        const s = b.survey || {};
        const items = (Array.isArray(b.items) ? b.items : []).slice(0, 200).map(cleanItem);
        const ev = evaluate(items, await scrapPrice());
        const row = {
          client: clean(s.client, 80), address: clean(s.address, 160), survey_date: clean(s.survey_date, 10) || null,
          base_date: clean(s.base_date, 10) || null, inspector: clean(s.inspector, 40), purpose: clean(s.purpose, 30),
          assumptions: cleanMulti(s.assumptions, 800), status: clean(s.status, 10) || "작성 중",
          items: ev.items, totals: ev.totals, updated_at: new Date().toISOString(),
        };
        const id = /^[0-9a-f-]{36}$/.test(s.id || "") ? s.id : null;
        const r = id
          ? await db.rest(`surveys?id=eq.${id}`, { method: "PATCH", body: row, prefer: "return=representation" })
          : await db.rest("surveys", { method: "POST", body: row, prefer: "return=representation" });
        return res.json({ ok: true, survey: r[0], ...ev });
      }
      case "list": {
        const rows = await db.rest("surveys?select=id,created_at,updated_at,client,address,survey_date,inspector,purpose,status,totals&order=updated_at.desc&limit=200");
        return res.json({ ok: true, rows });
      }
      case "get": {
        const id = clean(req.query.id, 40);
        if (!/^[0-9a-f-]{36}$/.test(id)) break;
        const r = await db.rest(`surveys?select=*&id=eq.${id}`);
        if (!r[0]) return res.status(404).json({ ok: false, error: "없음" });
        const paths = (r[0].items || []).flatMap((x) => x.photos || []);
        return res.json({ ok: true, survey: r[0], photos: await db.signMany(paths) });
      }
      case "delete": {
        const id = clean(b.id, 40);
        if (req.method !== "POST" || !/^[0-9a-f-]{36}$/.test(id)) break;
        await db.rest(`surveys?id=eq.${id}`, { method: "DELETE" });
        return res.json({ ok: true });
      }
      case "csv": {
        const id = clean(req.query.id, 40);
        if (!/^[0-9a-f-]{36}$/.test(id)) break;
        const r = await db.rest(`surveys?select=*&id=eq.${id}`);
        const s = r[0]; if (!s) return res.status(404).end();
        const head = ["번호", "기기 종류", "제조사", "제조사 등급", "모델", "제조번호", "연식", "명판 확인", "핵심 사양", "수량", "신품가(만원)",
          "전원 시간", "실가동 시간", "공구교환·기동", "백래시 X", "백래시 Y", "백래시 Z", "기록 제출", "가동 여부", "기능 시험", "측정값",
          "가장 심한 결함", "입력 등급", "적용 등급", "반출 난이도", "서류", "메모", "시장가(만원)", "정상 청산", "급매", "순청산(NOLV)", "고철가", "확인 필요", "사진 수"];
        const lines = ["﻿" + csvRow(["의뢰사", s.client, "주소", s.address, "실사일", s.survey_date, "실사자", s.inspector, "용도", s.purpose]), csvRow(head)];
        (s.items || []).forEach((x, i) => {
          const r2 = x.result || {};
          lines.push(csvRow([i + 1, x.kind_name, x.maker, x.maker_grade, x.model, x.serial, x.year, x.plate_ok ? "예" : "아니오", x.spec, x.qty, x.new_price,
            x.power_h, x.active_h, x.count, x.bx, x.by, x.bz, r2.record, x.running, x.test, x.measure, x.worst, x.grade, r2.grade_used, x.removal, x.docs, x.memo,
            r2.fmv, r2.olv, r2.flv, r2.nolv, r2.scrap, (r2.flags || []).join(" / "), (x.photos || []).length]));
        });
        const t = s.totals || {};
        lines.push(csvRow(["합계", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", t.fmv, t.olv, t.flv, t.nolv, t.scrap]));
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent("실사기록_" + (s.client || "현장") + ".csv")}`);
        return res.send(lines.join("\r\n"));
      }
    }
    return res.status(400).json({ ok: false, error: "알 수 없는 작업" });
  } catch (e) {
    console.error("field", e.message);
    return res.status(500).json({ ok: false, error: "처리 중 오류가 났습니다." });
  }
};
