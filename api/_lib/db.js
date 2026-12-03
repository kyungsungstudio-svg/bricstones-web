// Supabase REST 도우미 (SDK 없이 fetch만 사용)
const URL_ = () => (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const KEY = () => process.env.SUPABASE_SERVICE_KEY || "";
const ready = () => !!(URL_() && KEY());
// 새 비밀 키(sb_secret_...)는 apikey 헤더에만, 예전 service_role(JWT) 키는 Authorization 에도 넣음
const AUTH = () => (/^eyJ/.test(KEY()) ? { Authorization: `Bearer ${KEY()}` } : {});
const H = (extra = {}) => ({ apikey: KEY(), ...AUTH(), "Content-Type": "application/json", ...extra });

async function rest(path, { method = "GET", body, prefer } = {}) {
  const r = await fetch(`${URL_()}/rest/v1/${path}`, { method, headers: H(prefer ? { Prefer: prefer } : {}), body: body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  if (!r.ok) throw new Error(`db ${r.status}: ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : null;
}

async function uploadPhoto(path, dataUrl) {
  const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(dataUrl || "");
  if (!m) return null;
  const buf = Buffer.from(m[2], "base64");
  if (buf.length > 3 * 1024 * 1024) return null;
  const r = await fetch(`${URL_()}/storage/v1/object/estimate-photos/${path}`, {
    method: "POST", headers: { apikey: KEY(), ...AUTH(), "Content-Type": `image/${m[1]}`, "x-upsert": "true" }, body: buf
  });
  if (!r.ok) throw new Error(`storage ${r.status}`);
  return path;
}

// 브라우저가 사진을 바로 올릴 수 있는 1회용 업로드 주소
async function signUpload(path) {
  const r = await fetch(`${URL_()}/storage/v1/object/upload/sign/estimate-photos/${path}`, { method: "POST", headers: H() });
  if (!r.ok) throw new Error(`sign upload ${r.status}`);
  const j = await r.json();
  return `${URL_()}/storage/v1${j.url}`;
}

// 여러 장 한 번에 보기 주소 만들기
async function signMany(paths, expiresIn = 3600) {
  if (!paths.length) return {};
  const r = await fetch(`${URL_()}/storage/v1/object/sign/estimate-photos`, { method: "POST", headers: H(), body: JSON.stringify({ expiresIn, paths }) });
  if (!r.ok) return {};
  const out = {};
  for (const x of await r.json()) if (x && x.signedURL) out[x.path] = `${URL_()}/storage/v1${x.signedURL}`;
  return out;
}

async function signPhoto(path, expiresIn = 3600) {
  const r = await fetch(`${URL_()}/storage/v1/object/sign/estimate-photos/${path}`, { method: "POST", headers: H(), body: JSON.stringify({ expiresIn }) });
  if (!r.ok) return null;
  const j = await r.json();
  return j.signedURL ? `${URL_()}/storage/v1${j.signedURL}` : null;
}

module.exports = { ready, rest, uploadPhoto, signPhoto, signUpload, signMany };
