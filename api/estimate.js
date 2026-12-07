// BRICSTONES 30초 가견적 접수 API (Vercel Serverless Function)
// 손님이 고른 채널(카카오톡·문자·이메일)로 접수 확인을 보내고,
// 대표님께는 매번 문자 + 이메일로 문의 내용을 바로 알립니다.
//
// 필요한 환경변수 (Vercel → Project → Settings → Environment Variables)
//   SOLAPI_API_KEY, SOLAPI_API_SECRET   솔라피 API 키
//   SOLAPI_SENDER                        솔라피에 등록한 발신번호 (예: 01054414594)
//   SOLAPI_PFID                          카카오 비즈니스 채널 pfId (알림톡용)
//   SOLAPI_TEMPLATE_ID                   승인된 알림톡 템플릿 ID
//   RESEND_API_KEY                       Resend 이메일 API 키
//   MAIL_FROM                            보내는 주소 (예: 브릭스톤 <estimate@bricstones.com>)
//   OWNER_EMAIL                          문의를 받을 대표님 이메일
//   OWNER_PHONE                          문의 알림 문자를 받을 대표님 휴대폰
//   SUPABASE_URL, SUPABASE_SERVICE_KEY   견적 저장소 (없으면 저장 없이 알림만)
// 값이 비어 있는 채널은 건너뛰고, 결과에 "not_configured"로 표시됩니다.

const { SolapiMessageService } = require("solapi");
const { Resend } = require("resend");
const db = require("./_lib/db");
const { kstDate } = require("./_lib/util");

const OFFICE_PHONE = "010-5441-4594";

const clean = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
const cleanMultiline = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, max);
const digits = (v) => String(v || "").replace(/\D/g, "");
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const SLOTS = ["오전 9~12시", "오후 1~3시", "오후 3~6시", "시간 무관"];
const WD = "일월화수목금토";
const visitLabel = (v) => { const [y, m, dd] = v.date.split("-").map(Number); return `${v.rank}순위 ${m}/${dd}(${WD[new Date(Date.UTC(y, m - 1, dd)).getUTCDay()]}) ${v.slot}`; };
const visitLines = (d) => (d.visits || []).map(visitLabel).join("\n");
const mapUrl = (d) => d.location ? "https://map.naver.com/p/search/" + encodeURIComponent(d.location.replace(" · ", " ")) : "";

function customerText(d) {
  return (
    `[브릭스톤] ${d.name}님, 가견적 문의가 접수되었습니다.\n\n` +
    (d.receiptNo ? `■ 접수번호: ${d.receiptNo}\n` : "") +
    `■ 문의 유형: ${d.reqType}\n` +
    `■ 현장: ${d.location || "확인 예정"}\n` +
    (d.visits && d.visits.length ? `■ 방문 희망: ${d.visits.map(visitLabel).join(" / ")}\n` : "") + `\n` +
    `담당자가 확인 후 빠르게 연락드리겠습니다.\n` +
    `직통: ${OFFICE_PHONE}`
  );
}

function ownerText(d) {
  return (
    `[브릭스톤 새 견적문의] ${d.receiptNo || ""}\n` +
    `${d.name} / ${d.phone}\n` +
    `유형: ${d.reqType}\n` +
    `현장: ${d.location || "-"}\n` +
    `이메일: ${d.email || "-"}\n` +
    `내용: ${d.detail.slice(0, 600)}` +
    (d.photoCount ? `\n사진 ${d.photoCount}장${d.plateCount ? ` (명판 ${d.plateCount})` : ""} — 관리 화면에서 확인` : "")
  );
}

function ownerEmailHtml(d, channels) {
  const rows = [
    ["업체명/성함", d.name], ["휴대폰", d.phone], ["이메일", d.email || "-"],
    ["문의 유형", d.reqType], ["현장 위치/규모", d.location || "-"],
    ...(d.visits && d.visits.length ? [["방문 희망 일정", visitLines(d)]] : []),
    ...(d.visitContact ? [["현장 도착 시 찾을 분", d.visitContact]] : []),
    ["손님이 고른 회신 채널", channels.join(", ") || "-"],
  ].map(([k, v]) => `<tr><td style="padding:6px 12px;color:#666;vertical-align:top">${esc(k)}</td><td style="padding:6px 12px;white-space:pre-line${k === "방문 희망 일정" ? ";font-weight:600" : ""}">${esc(v)}</td></tr>`).join("")
    + (mapUrl(d) ? `<tr><td style="padding:6px 12px;color:#666">지도</td><td style="padding:6px 12px"><a href="${esc(mapUrl(d))}">네이버 지도에서 현장 위치 열기</a></td></tr>` : "");
  return `<div style="font-family:sans-serif;font-size:14px;color:#141414">
    <h2 style="font-weight:500">새 가견적 문의</h2>
    <table style="border-collapse:collapse">${rows}</table>
    <h3 style="font-weight:500;margin-top:20px">내용</h3>
    <p style="white-space:pre-line;line-height:1.7">${esc(d.detail)}</p>
    ${d.photoLinks && d.photoLinks.length ? `<h3 style="font-weight:500;margin-top:20px">사진 ${d.photoLinks.length}장 (링크 7일 유효)</h3>
    <div>${d.photoLinks.map((u, i) => `<a href="${esc(u.url)}" style="display:inline-block;margin:0 6px 6px 0"><img src="${esc(u.url)}" alt="" width="140" height="140" style="object-fit:cover;border:1px solid #ddd"><br><span style="font-size:12px;color:#666">${u.plate ? "명판" : "사진"} ${i + 1}</span></a>`).join("")}</div>` : ""}
  </div>`;
}

function customerEmailHtml(d) {
  return `<div style="font-family:sans-serif;font-size:15px;color:#141414;line-height:1.8">
    <p>${esc(d.name)}님, 안녕하세요. 브릭스톤입니다.</p>
    <p>가견적 문의가 정상적으로 접수되었습니다. 담당자가 내용을 확인한 뒤 빠르게 연락드리겠습니다.</p>
    <table style="border-collapse:collapse;margin:16px 0">
      <tr><td style="padding:4px 12px 4px 0;color:#666">문의 유형</td><td>${esc(d.reqType)}</td></tr>
      <tr><td style="padding:4px 12px 4px 0;color:#666">현장</td><td>${esc(d.location || "확인 예정")}</td></tr>
      ${d.visits && d.visits.length ? `<tr><td style="padding:4px 12px 4px 0;color:#666;vertical-align:top">방문 희망</td><td style="white-space:pre-line">${esc(visitLines(d))}</td></tr>` : ""}
    </table>
    ${d.visits && d.visits.length ? `<p>방문 일정은 담당자가 전화로 확정해 드립니다.</p>` : ""}
    <p style="white-space:pre-line;color:#444;border-left:2px solid #ddd;padding-left:12px">${esc(d.detail)}</p>
    <p>급하신 경우 직통 ${OFFICE_PHONE}으로 전화 주세요.</p>
    <p style="color:#888;font-size:13px">BRICSTONES · bricstones.com</p>
  </div>`;
}

function solapiReady(env) {
  return env.SOLAPI_API_KEY && env.SOLAPI_API_SECRET && env.SOLAPI_SENDER;
}

async function sendMessage(svc, message) {
  const res = await svc.send(message);
  const failed = res && res.failedMessageList && res.failedMessageList.length;
  if (failed) throw new Error(res.failedMessageList[0].statusMessage || "발송 실패");
  return res;
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "POST only" });
  }

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  body = body || {};

  // 스팸봇 차단용 숨은 칸: 사람은 비워 둡니다.
  if (body.website) return res.status(200).json({ ok: true, results: {} });

  const d = {
    reqType: clean(body.reqType, 40) || "가견적 문의",
    name: clean(body.name, 60),
    phone: digits(body.phone).slice(0, 11),
    email: clean(body.email, 120),
    location: clean(body.location, 120),
    detail: cleanMultiline(body.detail, 2000),
  };
  // 광고 유입 경로 (utm/검색어) → 문의 내용 끝에 한 줄로 남겨 관리자·메일에서 보이게
  if (body.src && typeof body.src === "object") {
    const sv = (k) => clean(body.src[k], 80);
    const parts = [sv("utm_source") || sv("ref"), sv("utm_medium"), sv("utm_campaign"), sv("utm_term") || sv("n_keyword"), sv("n_query") && `검색어:${sv("n_query")}`, sv("gclid") && "gclid"].filter(Boolean);
    if (parts.length) d.detail = (d.detail + `\n[유입] ${parts.join(" / ")}`).slice(0, 2100);
  }
  const items = (Array.isArray(body.items) ? body.items : []).slice(0, 50).map((i) => ({
    line: clean(i && i.line, 30), name: clean(i && i.name, 60), qty: Math.min(9999, parseInt(i && i.qty, 10) || 0) || null,
    year: /^(19|20)\d{2}$/.test(String(i && i.year)) ? Number(i.year) : null, cap: clean(i && i.cap, 60) })).filter((i) => i.name);
  const source = ["직접", "소개", "구매"].includes(body.source) ? body.source : "직접";
  // 현장 방문 희망 일정 1·2·3순위 (날짜 YYYY-MM-DD + 정해진 시간대만 받음)
  d.visits = (Array.isArray(body.visits) ? body.visits : []).slice(0, 3)
    .map((v, i) => ({ rank: i + 1, date: String(v && v.date || ""), slot: String(v && v.slot || "") }))
    .filter((v) => /^20\d{2}-\d{2}-\d{2}$/.test(v.date) && !isNaN(Date.parse(v.date)) && SLOTS.includes(v.slot));
  d.visits.forEach((v, i) => (v.rank = i + 1));
  d.visitContact = clean(body.visitContact, 60);
  if (d.visits.length || d.visitContact) d.detail = ([d.visits.length ? "[방문 희망]\n" + visitLines(d) : "", d.visitContact ? "[현장 담당] " + d.visitContact : ""].filter(Boolean).join("\n") + "\n" + d.detail).slice(0, 2300);
  const broker = source === "소개" && body.broker ? { consent: clean(body.broker.consent, 10), visit: d.visits.length ? visitLabel(d.visits[0]) : "" } : null;
  d.source = source;
  const needs = (Array.isArray(body.needs) ? body.needs : []).slice(0, 20).map((i) => ({
    name: clean(i && i.name, 60), qty: Math.min(9999, parseInt(i && i.qty, 10) || 0) || null, spec: clean(i && i.spec, 80) })).filter((i) => i.name);
  d.hasNeeds = needs.length > 0;
  const want = body.channels || {};
  const channels = { kakao: !!want.kakao, sms: !!want.sms, email: !!want.email };

  if (!body.agree) return res.status(400).json({ ok: false, error: "개인정보 수집에 동의해 주세요." });
  if (!d.name || !d.detail) return res.status(400).json({ ok: false, error: "이름과 문의 내용을 입력해 주세요." });
  if (!/^01\d{8,9}$/.test(d.phone)) return res.status(400).json({ ok: false, error: "휴대폰 번호를 확인해 주세요." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return res.status(400).json({ ok: false, error: "이메일 주소를 확인해 주세요." });

  // 접수번호 + 저장
  const k = kstDate();
  d.receiptNo = `BS-${String(k.getUTCFullYear()).slice(2)}${String(k.getUTCMonth() + 1).padStart(2, "0")}${String(k.getUTCDate()).padStart(2, "0")}-${String(Math.floor(1000 + Math.random() * 9000))}`;
  const rawPhotos = Array.isArray(body.photos) ? body.photos.slice(0, 3) : [];
  // 직접 올린 사진(저장소 경로) — 발급한 형식의 경로만, 한 폴더 안에서만 받음
  const okPath = /^in\/\d{6}\/[0-9a-f]{16}\/\d{2}-(plate|photo)\.jpg$/;
  let upPaths = (Array.isArray(body.photoPaths) ? body.photoPaths : []).filter((p) => okPath.test(String(p))).slice(0, 30);
  if (upPaths.length) { const dir = upPaths[0].split("/").slice(0, 3).join("/"); upPaths = upPaths.filter((p) => p.startsWith(dir + "/")); }
  d.photoCount = rawPhotos.length + upPaths.length; d.plateCount = upPaths.filter((p) => p.endsWith("-plate.jpg")).length;
  let saved = false, rowId = null;
  if (db.ready()) {
    try {
      const paths = [...upPaths];
      for (let i = 0; i < rawPhotos.length; i++) {
        try { const p = await db.uploadPhoto(`${d.receiptNo}/${i + 1}.jpg`, rawPhotos[i]); if (p) paths.push(p); } catch (e) { console.error("photo", e.message); }
      }
      const rows = await db.rest("inquiries", { method: "POST", prefer: "return=representation", body: {
        receipt_no: d.receiptNo, req_type: d.reqType, name: d.name, phone: d.phone, email: d.email || null,
        location: d.location || null, detail: d.detail, channels, photos: paths, status: "신규", items, needs, source, broker } });
      saved = true; rowId = rows && rows[0] && rows[0].id;
    } catch (e) { console.error("save", e.message); }
  }

  const env = process.env;
  const results = {};
  const solapi = solapiReady(env) ? new SolapiMessageService(env.SOLAPI_API_KEY, env.SOLAPI_API_SECRET) : null;
  const resend = env.RESEND_API_KEY && env.MAIL_FROM ? new Resend(env.RESEND_API_KEY) : null;
  const tasks = [];

  // 1) 손님 회신: 카카오톡 (실패하면 문자로 자동 대체)
  if (channels.kakao) {
    if (solapi && env.SOLAPI_PFID && env.SOLAPI_TEMPLATE_ID) {
      tasks.push(sendMessage(solapi, {
        to: d.phone, from: digits(env.SOLAPI_SENDER), text: customerText(d),
        kakaoOptions: {
          pfId: env.SOLAPI_PFID, templateId: env.SOLAPI_TEMPLATE_ID,
          variables: { "#{이름}": d.name, "#{구분}": d.reqType, "#{현장}": d.location || "확인 예정" },
          disableSms: false,
        },
      }).then(() => { results.kakao = "sent"; }, (e) => { results.kakao = "failed"; console.error("kakao", e.message); }));
    } else if (solapi && !channels.sms) {
      // 알림톡 승인 전: 카카오톡을 고른 손님에게는 문자로 대신 보냄
      tasks.push(sendMessage(solapi, { to: d.phone, from: digits(env.SOLAPI_SENDER), text: customerText(d), subject: "[브릭스톤] 가견적 접수" })
        .then(() => { results.kakao = "sms_instead"; }, (e) => { results.kakao = "failed"; console.error("kakao->sms", e.message); }));
    } else results.kakao = "not_configured";
  }

  // 2) 손님 회신: 문자 (카톡도 골랐으면 카톡 실패 시 문자가 자동으로 가므로 중복 발송하지 않음)
  if (channels.sms) {
    if (channels.kakao && results.kakao !== "not_configured") results.sms = "fallback";
    else if (solapi) {
      tasks.push(sendMessage(solapi, { to: d.phone, from: digits(env.SOLAPI_SENDER), text: customerText(d), subject: "[브릭스톤] 가견적 접수" })
        .then(() => { results.sms = "sent"; }, (e) => { results.sms = "failed"; console.error("sms", e.message); }));
    } else results.sms = "not_configured";
  }

  // 3) 손님 회신: 이메일
  if (channels.email) {
    if (resend) {
      tasks.push(resend.emails.send({
        from: env.MAIL_FROM, to: [d.email], replyTo: env.OWNER_EMAIL || undefined,
        subject: "[브릭스톤] 가견적 문의가 접수되었습니다", html: customerEmailHtml(d), text: customerText(d),
      }).then((r) => { if (r && r.error) throw new Error(r.error.message); results.email = "sent"; },
              (e) => { results.email = "failed"; console.error("email", e.message); })
        .catch((e) => { results.email = "failed"; console.error("email", e.message); }));
    } else results.email = "not_configured";
  }

  // 대표님 이메일에 넣을 사진 보기 링크 (7일)
  if (upPaths.length && db.ready()) {
    try { const m = await db.signMany(upPaths, 7 * 24 * 3600); d.photoLinks = upPaths.filter((p) => m[p]).map((p) => ({ url: m[p], plate: p.endsWith("-plate.jpg") })); } catch (_) {}
  }
  // 4) 대표님 알림: 문자 + 이메일 (매 문의마다)
  const chosen = Object.keys(channels).filter((k) => channels[k]).map((k) => ({ kakao: "카카오톡", sms: "문자", email: "이메일" }[k]));
  if (solapi && env.OWNER_PHONE) {
    tasks.push(sendMessage(solapi, { to: digits(env.OWNER_PHONE), from: digits(env.SOLAPI_SENDER), text: ownerText(d), subject: "새 견적문의" })
      .then(() => { results.owner_sms = "sent"; }, (e) => { results.owner_sms = "failed"; console.error("owner_sms", e.message); }));
  } else results.owner_sms = "not_configured";
  if (resend && env.OWNER_EMAIL) {
    tasks.push(resend.emails.send({
      from: env.MAIL_FROM, to: [env.OWNER_EMAIL], replyTo: d.email || undefined,
      subject: `${d.source === "소개" ? "[소개] " : ""}${d.hasNeeds ? "[대체설비 수요] " : ""}[새 견적문의] ${d.receiptNo} ${d.name} · ${d.reqType}`, html: ownerEmailHtml(d, chosen), text: ownerText(d),
      attachments: rawPhotos.map((p, i) => { const m = /^data:image\/\w+;base64,(.+)$/.exec(p || ""); return m ? { filename: `${d.receiptNo}-${i + 1}.jpg`, content: m[1] } : null; }).filter(Boolean),
    }).then((r) => { if (r && r.error) throw new Error(r.error.message); results.owner_email = "sent"; },
            (e) => { results.owner_email = "failed"; console.error("owner_email", e.message); })
      .catch((e) => { results.owner_email = "failed"; console.error("owner_email", e.message); }));
  } else results.owner_email = "not_configured";

  await Promise.all(tasks);


  const ownerNotified = results.owner_sms === "sent" || results.owner_email === "sent";
  if (saved && rowId) { try { await db.rest(`inquiries?id=eq.${rowId}`, { method: "PATCH", body: { notify: results } }); } catch (_) {} }
  // 저장도 안 되고 대표님께도 전달되지 않았으면 실패로 응답 (손님에게 전화 안내)
  const ok = saved || ownerNotified;
  return res.status(ok ? 200 : 502).json(ok ? { ok, receiptNo: saved ? d.receiptNo : null, results } : { ok, error: "지금은 온라인 접수가 연결되어 있지 않습니다.", results });
};
