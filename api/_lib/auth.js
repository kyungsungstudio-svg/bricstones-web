// 대표님 전용 페이지 로그인 (서버에서 비밀번호 확인, 서명된 쿠키 12시간)
const crypto = require("crypto");
const secret = () => process.env.ADMIN_SECRET || process.env.ADMIN_PASSWORD || "";
const sign = (v) => crypto.createHmac("sha256", secret()).update(v).digest("hex");
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

function checkPassword(pw) { const real = process.env.ADMIN_PASSWORD || ""; return real.length >= 8 && same(pw || "", real); }
function makeCookie() {
  const exp = String(Date.now() + 12 * 3600 * 1000);
  return `bs_admin=${exp}.${sign(exp)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${12 * 3600}`;
}
const clearCookie = () => "bs_admin=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0";
function isAdmin(req) {
  if (!secret()) return false;
  const m = /(?:^|;\s*)bs_admin=(\d+)\.([a-f0-9]{64})/.exec(req.headers.cookie || "");
  return !!m && Number(m[1]) > Date.now() && same(m[2], sign(m[1]));
}
module.exports = { checkPassword, makeCookie, clearCookie, isAdmin };
