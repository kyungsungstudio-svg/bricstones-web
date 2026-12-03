// 시세판: 대표님이 입력한 값(prices 표) + 한국은행 ECOS(환율·기준금리, 키가 있을 때)
const db = require("./_lib/db");

async function ecos(stat, cycle, item, start, end) {
  const key = process.env.ECOS_API_KEY;
  const u = `https://ecos.bok.or.kr/api/StatisticSearch/${key}/json/kr/1/10/${stat}/${cycle}/${start}/${end}/${item}`;
  const r = await fetch(u); const j = await r.json();
  const rows = j && j.StatisticSearch && j.StatisticSearch.row;
  return rows && rows.length ? rows : null;
}
const ymd = (d) => d.toISOString().slice(0, 10).replace(/-/g, "");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=600, stale-while-revalidate=3600");
  let items = [], asOf = null;
  if (db.ready()) {
    try {
      items = (await db.rest("prices?select=key,label,value,unit,change,dir,sort,updated_at&order=sort.asc")) || [];
      // 대표 전용 시세(폐전선·고철 등, key가 wire_/scrap_/p_ 로 시작)는 공개 시세판에서 뺍니다 — 관리자 화면에서만 보임
      items = items.filter((p) => !/^(wire_|scrap_|p_)/.test(p.key));
      for (const p of items) if (!asOf || p.updated_at > asOf) asOf = p.updated_at;
    } catch (e) { console.error(e.message); }
  }
  if (process.env.ECOS_API_KEY) {
    try {
      const now = new Date(), from = new Date(now.getTime() - 14 * 864e5);
      const fx = await ecos("731Y001", "D", "0000001", ymd(from), ymd(now));
      if (fx && fx.length) {
        const last = fx[fx.length - 1], prev = fx[fx.length - 2];
        const v = Number(last.DATA_VALUE), pv = prev ? Number(prev.DATA_VALUE) : v, ch = pv ? ((v - pv) / pv) * 100 : 0;
        items = items.filter((p) => p.key !== "usdkrw");
        items.push({ key: "usdkrw", label: "원/달러 환율", value: v, unit: "원", change: `${ch >= 0 ? "+" : ""}${ch.toFixed(2)}%`, dir: ch > 0 ? "up" : ch < 0 ? "down" : "", sort: 50 });
      }
      const br = await ecos("722Y001", "M", "0101000", ymd(new Date(now.getTime() - 120 * 864e5)).slice(0, 6), ymd(now).slice(0, 6));
      if (br && br.length) {
        const v = Number(br[br.length - 1].DATA_VALUE), pv = br.length > 1 ? Number(br[br.length - 2].DATA_VALUE) : v;
        items = items.filter((p) => p.key !== "base_rate");
        items.push({ key: "base_rate", label: "한국은행 기준금리", value: v, unit: "%", change: v === pv ? "동결" : v > pv ? "인상" : "인하", dir: v > pv ? "up" : v < pv ? "down" : "", sort: 60 });
      }
    } catch (e) { console.error("ecos", e.message); }
  }
  if (!items.length) return res.json({ ok: false, items: [] });
  items.sort((a, b) => (a.sort || 0) - (b.sort || 0));
  const when = asOf ? new Date(new Date(asOf).getTime() + 9 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " ") : "오늘";
  return res.json({ ok: true, asOf: when, items: items.map(({ key, label, value, unit, change, dir }) => ({ key, label, value: Number(value), unit, change, dir })) });
};
