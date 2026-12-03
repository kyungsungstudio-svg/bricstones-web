// 문자(솔라피) · 이메일(Resend) 보내기 도우미 — 설정이 없으면 "not_configured"
const env = process.env;
const smsReady = () => !!(env.SOLAPI_API_KEY && env.SOLAPI_API_SECRET && env.SOLAPI_SENDER);
const mailReady = () => !!(env.RESEND_API_KEY && env.MAIL_FROM);

async function sms(to, text, subject) {
  if (!smsReady()) return "not_configured";
  const n = String(to || "").replace(/\D/g, "");
  if (!/^01\d{8,9}$/.test(n)) return "bad_number";
  try {
    const { SolapiMessageService } = require("solapi");
    const svc = new SolapiMessageService(env.SOLAPI_API_KEY, env.SOLAPI_API_SECRET);
    const msg = { to: n, from: env.SOLAPI_SENDER.replace(/\D/g, ""), text };
    if (subject && Buffer.byteLength(text) > 90) msg.subject = subject.slice(0, 40);
    const r = await svc.send(msg);
    if (r && r.failedMessageList && r.failedMessageList.length) return "failed";
    return "sent";
  } catch (e) { console.error("sms", e.message); return "failed"; }
}

async function mail(to, subject, text) {
  if (!mailReady()) return "not_configured";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(to || ""))) return "no_email";
  try {
    const { Resend } = require("resend");
    const r = await new Resend(env.RESEND_API_KEY).emails.send({ from: env.MAIL_FROM, to, subject, text, replyTo: env.OWNER_EMAIL || undefined });
    return r && r.error ? "failed" : "sent";
  } catch (e) { console.error("mail", e.message); return "failed"; }
}

module.exports = { sms, mail, smsReady, mailReady };
