(function () {
  const $ = (s) => document.querySelector(s);
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const api = async (a, data, q = "") => {
    const r = await fetch(`/api/admin?a=${a}${q}`, data ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) } : {});
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && a !== "login") { showLogin(); throw new Error("login"); }
    if (!r.ok || !j.ok) throw new Error(j.error || "오류");
    return j;
  };
  const STAT = ["신규", "연락", "방문", "계약", "완료", "보류"];
  const kst = (iso) => new Date(new Date(iso).getTime() + 9 * 3600e3).toISOString().slice(0, 16).replace("T", " ");
  const won = (n) => (n == null ? "" : Math.round(n).toLocaleString("ko-KR"));

  function showLogin() { $("#login").hidden = false; $("#app").hidden = true; $("#out").hidden = true; }
  async function start() {
    try { const j = await api("me"); $("#login").hidden = true; $("#app").hidden = false; $("#out").hidden = false; $("#dbWarn").hidden = j.db; if (j.db) loadInq(); }
    catch (e) { if (e.message !== "login") { showLogin(); $("#lerr").textContent = e.message; } }
  }
  $("#lf").addEventListener("submit", async (e) => {
    e.preventDefault(); $("#lerr").textContent = "";
    try { await api("login", { password: e.target.pw.value }); e.target.reset(); start(); } catch (err) { $("#lerr").textContent = err.message; }
  });
  $("#out").addEventListener("click", async () => { await api("logout").catch(() => {}); showLogin(); });

  // 탭
  document.querySelectorAll("[data-t]").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("[data-t]").forEach((x) => x.setAttribute("aria-selected", x === b));
    document.querySelectorAll("[data-p]").forEach((p) => (p.hidden = p.dataset.p !== b.dataset.t));
    ({ inq: loadInq, buy: loadBuy, prc: loadPrc, rec: loadRec, note: loadNote, st: loadStats, cb: loadCost })[b.dataset.t]();
  }));

  // 접수함
  let filter = "", inqRows = [], dupOf = {}, srcF = "";
  $("#flt").innerHTML = ["전체", ...STAT].map((s) => `<button type="button" data-f="${s === "전체" ? "" : s}" class="${s === "전체" ? "on" : ""}">${s}</button>`).join("");
  $("#flt").insertAdjacentHTML("afterend", `<div class="filter" id="sflt"><button type="button" data-sf="" class="on">직접+소개</button><button type="button" data-sf="직접">직접만</button><button type="button" data-sf="소개">소개만</button><button type="button" data-sf="구매">구매</button></div>`);
  $("#sflt").addEventListener("click", (e) => { const b = e.target.closest("[data-sf]"); if (!b) return; srcF = b.dataset.sf; document.querySelectorAll("#sflt button").forEach((x) => x.classList.toggle("on", x === b)); loadInq(); });
  $("#flt").addEventListener("click", (e) => { const b = e.target.closest("[data-f]"); if (!b) return; filter = b.dataset.f; document.querySelectorAll("#flt button").forEach((x) => x.classList.toggle("on", x === b)); loadInq(); });
  async function loadInq() {
    $("#inqList").innerHTML = `<p class="small">불러오는 중…</p>`;
    try {
      let { rows } = await api("inquiries", null, filter ? `&status=${encodeURIComponent(filter)}` : ""); inqRows = rows;
      // 같은 기계(기기명+지역)가 먼저 접수된 적 있으면 '중복 의심' (먼저 접수된 쪽 우선)
      dupOf = {}; const seen = {};
      [...rows].sort((a, b) => (a.created_at > b.created_at ? 1 : -1)).forEach((r) => {
        const area = String(r.location || "").split("·")[0].trim().split(/\s+/).slice(0, 2).join(" ");
        (r.items || []).forEach((i) => { const k = (i.name || "").replace(/\s/g, "").toLowerCase() + "|" + area; if (!area || !i.name) return; if (seen[k] && seen[k].id !== r.id) dupOf[r.id] = seen[k].receipt_no; else seen[k] = seen[k] || r; });
      });
      if (srcF) rows = rows.filter((r) => (r.source || "직접") === srcF);
      $("#inqList").innerHTML = rows.length ? rows.map((r) => `
        <div class="card" data-id="${r.id}">
          <div class="row"><b style="font-size:17px">${esc(r.name)} <span class="small num">${esc(r.receipt_no)}</span> ${r.source === "소개" ? `<span class="tag hot">소개</span>` : r.source === "구매" ? `<span class="tag">구매</span>` : `<span class="tag">직접</span>`}${dupOf[r.id] ? ` <span class="tag" style="border-color:var(--down);color:var(--down)">중복 의심 · ${esc(dupOf[r.id])}</span>` : ""}</b><span class="small">${kst(r.created_at)}</span></div>
          <div class="small" style="margin-top:4px"><a class="link" href="tel:${esc(r.phone)}">${esc(r.phone)}</a>${r.email ? ` · ${esc(r.email)}` : ""} · ${esc(r.req_type)}${r.location ? ` · ${esc(r.location)}` : ""}</div>
          ${r.needs && r.needs.length ? `<div style="display:inline-block;margin-top:8px;padding:3px 8px;background:#c9572b;color:#fff;font-size:12px">대체설비 수요 ${r.needs.length}건 · 판매 기회</div>` : ""}<p style="margin:10px 0;white-space:pre-line">${esc(r.detail)}</p>
          ${(r.photoUrls || []).length ? `<div class="small" style="margin-top:6px">사진 ${r.photoUrls.length}장${r.photoUrls.some((u) => u.plate) ? ` · 명판 ${r.photoUrls.filter((u) => u.plate).length}장` : ` · <b style="color:var(--down)">명판 없음</b>`}</div><div class="ph-row" style="flex-wrap:wrap">${r.photoUrls.map((u) => `<a href="${esc(u.url)}" target="_blank" rel="noopener" style="position:relative">${u.plate ? `<span class="tag hot" style="position:absolute;left:2px;top:2px;font-size:10px">명판</span>` : ""}<img src="${esc(u.url)}" alt="${u.plate ? "명판" : "기계"} 사진" loading="lazy"></a>`).join("")}</div>` : ""}
          <div class="st" style="margin-top:12px">${STAT.map((s) => `<button type="button" data-s="${s}" class="${s === r.status ? "on" : ""}">${s}</button>`).join("")}</div>
          <label class="f" style="margin-top:10px">메모<textarea rows="2" data-memo>${esc(r.memo || "")}</textarea></label>
          <div class="row" style="margin-top:10px"><label class="small">등록 보상${(() => { const R = (window.SITE || {}).reward || {}; const n = (r.items || []).reduce((a, i) => a + (Number(i.qty) || 1), 0); if (r.source === "소개") return ` <b>소개비 ${esc(R.introFee || "성사 금액의 10%")} (성사 시)</b>`; return n && R.perUnit ? ` <b>${won(Math.min(n * R.perUnit, R.max || Infinity))}원</b> (${n}대)` : ""; })()} <select data-reward style="padding:4px">${["", "확인중", "지급 대상", "지급 완료", "대상 아님"].map((v) => `<option value="${v}" ${v === (r.reward || "") ? "selected" : ""}>${v || "—"}</option>`).join("")}</select></label>
          ${r.items && r.items.length ? `<button type="button" class="btn dark" data-offer style="min-height:40px">매입처에 공급 제안 →</button>` : ""}</div>
          <div style="margin-top:8px"><button type="button" class="btn" data-aiprice style="min-height:36px;font-size:13px">AI 참고가 (관리자만)</button><div data-aibox class="small" style="white-space:pre-line;margin-top:6px"></div></div>
          <div data-offerbox></div>
          <span class="small" data-msg></span>
        </div>`).join("") : `<p class="small">접수 내역이 없습니다.</p>`;
    } catch (e) { if (e.message !== "login") $("#inqList").innerHTML = `<p class="err">${esc(e.message)}</p>`; }
  }
  $("#inqList").addEventListener("click", async (e) => {
    const ap = e.target.closest("[data-aiprice]");
    if (ap) {
      const card = ap.closest("[data-id]"), box = card.querySelector("[data-aibox]");
      ap.disabled = true; box.textContent = "AI가 참고가를 계산 중…";
      try { const j = await api("ai-price", { id: card.dataset.id }); box.textContent = j.text + "\n※ AI 추정치입니다. 손님에게 그대로 안내하지 마세요."; }
      catch (err) { box.textContent = err.message; }
      ap.disabled = false; return;
    }
    const b = e.target.closest("[data-s]"); if (!b) return;
    const card = b.closest("[data-id]");
    try { await api("inquiry-update", { id: card.dataset.id, status: b.dataset.s }); card.querySelectorAll("[data-s]").forEach((x) => x.classList.toggle("on", x === b)); card.querySelector("[data-msg]").textContent = "상태 저장됨"; }
    catch (err) { card.querySelector("[data-msg]").textContent = err.message; }
  });
  $("#inqList").addEventListener("change", async (e) => {
    if (e.target.matches("[data-reward]")) {
      const card = e.target.closest("[data-id]");
      try { await api("inquiry-update", { id: card.dataset.id, reward: e.target.value }); card.querySelector("[data-msg]").textContent = "보상 상태 저장됨"; } catch (err) { card.querySelector("[data-msg]").textContent = err.message; }
      return;
    }
    if (!e.target.matches("[data-memo]")) return;
    const card = e.target.closest("[data-id]");
    try { await api("inquiry-update", { id: card.dataset.id, memo: e.target.value }); card.querySelector("[data-msg]").textContent = "메모 저장됨"; }
    catch (err) { card.querySelector("[data-msg]").textContent = err.message; }
  });

  // ── 매입처 명부 ──
  let buyers = [], bStatus = "", bKind = "";
  const isKr = (b) => !b.country || /한국|korea/i.test(b.country);
  const kindOk = (b) => !bKind || (bKind === "판매채널" ? b.kind === "판매채널" : b.kind !== "판매채널" && (bKind === "국내" ? isKr(b) : !isKr(b)));
  $("#pLink").textContent = location.origin + "/partner"; $("#pLinkEn").textContent = location.origin + "/en";
  $("#pCopy").addEventListener("click", () => { navigator.clipboard && navigator.clipboard.writeText($("#pLink").textContent); $("#pCopy").textContent = "복사됨"; });
  async function getBuyers() { buyers = (await api("buyers")).rows; return buyers; }
  async function loadBuy() {
    try { await getBuyers(); drawBuy(); } catch (e) { if (e.message !== "login") $("#bList").innerHTML = `<p class="err">${esc(e.message)}</p>`; }
  }
  function drawBuy() {
    const q = $("#bq").value.trim().toLowerCase();
    const rows = buyers.filter((b) => (!bStatus || b.status === bStatus) && kindOk(b) && (!q || [b.company, b.country, b.region, b.items, b.contact, b.memo].join(" ").toLowerCase().includes(q)));
    const wait = buyers.filter((b) => b.status === "대기").length;
    $("#bSum").textContent = `전체 ${buyers.length}곳 · 승인 ${buyers.filter((b) => b.status === "승인").length}곳${wait ? ` · 등록 대기 ${wait}곳` : ""} · 표시 ${rows.length}곳`;
    $("#bList").innerHTML = rows.map((b) => `<div class="card" data-bid="${b.id}">
      <div class="row"><b style="font-size:16px">${esc(b.company)} <span class="tag">${esc(b.grade || "B")}</span>${b.status !== "승인" ? `<span class="tag ${b.status === "대기" ? "hot" : ""}">${esc(b.status)}</span>` : ""}${b.country && !isKr(b) ? `<span class="tag">${esc(b.country)}</span>` : ""}${b.kind === "판매채널" ? `<span class="tag">판매 채널</span>` : ""}${/자가등록/.test(b.source || "") ? `<span class="tag">${esc(b.source)}</span>` : ""}</b>
      <span class="small">${esc(b.region || "")}${b.last_offer_at ? ` · 최근 제안 ${kst(b.last_offer_at).slice(0, 10)}` : ""}</span></div>
      <div class="small" style="margin-top:4px">${esc(b.contact || "")} ${b.phone ? `<a class="link" href="tel:${esc(b.phone)}">${esc(b.phone)}</a>` : ""} ${b.email ? `· <a class="link" href="mailto:${esc(b.email)}">${esc(b.email)}</a>` : ""}${b.website ? ` · <a class="link" href="${esc(b.website)}" target="_blank" rel="noopener">웹사이트</a>` : ""}</div>
      <p style="margin:8px 0 0"><b style="font-weight:500">품목</b> ${esc(b.items || "-")}</p>
      ${b.terms ? `<p class="small" style="margin:4px 0 0">조건: ${esc(b.terms)}</p>` : ""}${b.memo ? `<p class="small" style="margin:4px 0 0;white-space:pre-line">메모: ${esc(b.memo)}</p>` : ""}
      <div class="st" style="margin-top:10px">${b.status === "대기" ? `<button type="button" data-bst="승인">승인</button>` : ""}<button type="button" data-bedit>수정</button>${b.status === "승인" ? `<button type="button" data-bst="중지">중지</button>` : b.status === "중지" ? `<button type="button" data-bst="승인">재개</button>` : ""}<button type="button" data-bdel style="color:var(--down)">삭제</button></div>
    </div>`).join("") || `<p class="small">등록된 매입처가 없습니다. ‘+ 매입처 추가’로 넣거나, 위 등록 링크를 업체에 보내 주세요.</p>`;
  }
  $("#bq").addEventListener("input", drawBuy);
  $("#bkflt").addEventListener("click", (e) => { const b = e.target.closest("[data-bk]"); if (!b) return; bKind = b.dataset.bk; document.querySelectorAll("#bkflt button").forEach((x) => x.classList.toggle("on", x === b)); drawBuy(); });
  // CSV 가져오기
  function parseCsv(t) {
    const out = []; let row = [], cur = "", q = false;
    t = t.replace(/^\uFEFF/, "");
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === "," || c === "\t") { row.push(cur); cur = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(cur); cur = ""; if (row.some((x) => x.trim())) out.push(row); row = []; }
      else cur += c;
    }
    row.push(cur); if (row.some((x) => x.trim())) out.push(row);
    return out;
  }
  const HEAD = { "업체명": "company", company: "company", "국가": "country", country: "country", "지역": "region", region: "region", "구분": "kind", "연락처": "phone", phone: "phone", "전화": "phone",
    "이메일": "email", email: "email", "웹사이트": "website", website: "website", "매입 품목": "items", "품목": "items", items: "items", "조건": "terms", terms: "terms", "출처": "memo", "메모": "memo", memo: "memo", "담당자": "contact", contact: "contact" };
  $("#bImpBtn").addEventListener("click", () => ($("#bImp").hidden = !$("#bImp").hidden));
  $("#bImpFile").addEventListener("change", async (e) => { const f = e.target.files[0]; if (f) $("#bImpText").value = await f.text(); });
  $("#bImpGo").addEventListener("click", async () => {
    const rows = parseCsv($("#bImpText").value); if (rows.length < 2) { $("#bImpMsg").textContent = "제목 줄과 내용이 필요합니다."; return; }
    const keys = rows[0].map((h) => HEAD[h.trim()] || HEAD[h.trim().toLowerCase()] || null);
    if (!keys.includes("company")) { $("#bImpMsg").textContent = "첫 줄에 ‘업체명’ 제목이 있어야 합니다."; return; }
    const data = rows.slice(1).map((r) => { const o = {}; keys.forEach((k, i) => { if (k) o[k] = (o[k] ? o[k] + " / " : "") + (r[i] || "").trim(); }); if (o.memo && /^https?:/.test(o.memo)) o.memo = "출처: " + o.memo; return o; });
    try { const j = await api("buyers-import", { rows: data }); $("#bImpMsg").textContent = `${j.added}곳 추가 · ${j.skipped}곳은 이미 있어 건너뜀`; $("#bImpText").value = ""; loadBuy(); } catch (err) { $("#bImpMsg").textContent = err.message; }
  });
  $("#bflt").addEventListener("click", (e) => { const b = e.target.closest("[data-bs]"); if (!b) return; bStatus = b.dataset.bs; document.querySelectorAll("#bflt button").forEach((x) => x.classList.toggle("on", x === b)); drawBuy(); });
  const bForm = $("#bF");
  const openForm = (b = {}) => { bForm.hidden = false; bForm.reset(); for (const el of bForm.elements) if (el.name && b[el.name] != null) el.value = b[el.name]; bForm.elements.id.value = b.id || ""; bForm.scrollIntoView({ behavior: "smooth", block: "start" }); };
  $("#bNew").addEventListener("click", () => openForm());
  $("#bCancel").addEventListener("click", () => (bForm.hidden = true));
  bForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    try { await api("buyer-save", Object.fromEntries(new FormData(bForm))); bForm.hidden = true; loadBuy(); } catch (err) { $("#bMsg").textContent = err.message; }
  });
  $("#bList").addEventListener("click", async (e) => {
    const card = e.target.closest("[data-bid]"); if (!card) return; const id = card.dataset.bid;
    if (e.target.closest("[data-bedit]")) return openForm(buyers.find((b) => String(b.id) === id));
    const st = e.target.closest("[data-bst]"); if (st) { try { await api("buyer-status", { id, status: st.dataset.bst }); loadBuy(); } catch (err) { alertBox(err.message); } return; }
    const d = e.target.closest("[data-bdel]"); if (d) {
      if (d.dataset.confirm !== "1") { d.dataset.confirm = "1"; d.textContent = "정말 삭제"; return; }
      try { await api("buyer-delete", { id }); loadBuy(); } catch (err) { alertBox(err.message); }
    }
  });

  // ── 공급 제안 (견적 → 매입처) ──
  const words = (t) => String(t || "").toLowerCase().split(/[\s,/·()]+/).filter((w) => w.length >= 2);
  function score(b, items) {
    const bw = words(b.items), iw = items.flatMap((i) => words(i.name));
    return iw.filter((w) => bw.some((x) => x.includes(w) || w.includes(x))).length;
  }
  $("#inqList").addEventListener("click", async (e) => {
    const ob = e.target.closest("[data-offer]"); if (!ob) return;
    const card = ob.closest("[data-id]"), box = card.querySelector("[data-offerbox]");
    if (box.innerHTML) { box.innerHTML = ""; return; }
    box.innerHTML = `<p class="small">매입처 불러오는 중…</p>`;
    try {
      const r = inqRows.find((x) => String(x.id) === card.dataset.id);
      const area = String(r.location || "").split("·")[0].trim() || "협의", sido = area.split(/\s+/)[0];
      const list = (await getBuyers()).filter((b) => b.status === "승인" && b.kind !== "판매채널").map((b) => {
        const s = score(b, r.items), reg = !!(isKr(b) && b.region && (b.region.includes("전국") || (sido && b.region.includes(sido))));
        return { ...b, s, reg, rank: s * 2 + (reg ? 1 : 0) };
      }).sort((a, b) => b.rank - a.rank);
      const SIDO_EN = { 서울: "Seoul", 부산: "Busan", 대구: "Daegu", 인천: "Incheon", 광주: "Gwangju", 대전: "Daejeon", 울산: "Ulsan", 세종: "Sejong", 경기: "Gyeonggi", 강원: "Gangwon", 충북: "Chungbuk", 충남: "Chungnam", 전북: "Jeonbuk", 전남: "Jeonnam", 경북: "Gyeongbuk", 경남: "Gyeongnam", 제주: "Jeju" };
      const DICT = [["CNC 복합기", "CNC turn-mill center"], ["CNC 선반", "CNC lathe"], ["범용선반", "conventional lathe"], ["선반", "lathe"], ["수직머시닝센터", "vertical machining center"], ["수평머시닝센터", "horizontal machining center"], ["머시닝센터", "machining center"],
        ["범용밀링", "milling machine"], ["밀링", "milling machine"], ["연삭기", "grinding machine"], ["절곡기", "press brake"], ["전단기", "shearing machine"], ["레이저", "laser cutter"], ["프레스", "press"], ["사출기", "injection molding machine"], ["압출기", "extruder"],
        ["콤프레샤", "air compressor"], ["컴프레서", "air compressor"], ["압축기", "compressor"], ["냉동기", "chiller"], ["칠러", "chiller"], ["보일러", "boiler"], ["집진기", "dust collector"], ["배전반", "switchboard panel"], ["변압기", "transformer"],
        ["용접기", "welding machine"], ["지게차", "forklift"], ["크레인", "overhead crane"], ["탱크", "tank"], ["반응기", "reactor"], ["혼합기", "mixer"], ["충전기", "filling machine"], ["포장기", "packing machine"], ["톤", "t"], ["년식", ""], ["라인", " line"]];
      const toEn = (t) => DICT.reduce((a, [k, v]) => a.split(k).join(v), String(t || "")).replace(/\s+/g, " ").trim();
      const msgEn = `[BRICSTONES] Used equipment available from Korea\n${r.items.map((i) => `- ${toEn(i.name)}${i.qty ? " x " + i.qty : ""}${i.year || i.cap ? ` (${[i.year || "", toEn(i.cap)].filter(Boolean).join(", ")})` : ""}`).join("\n")}\nLocation: ${SIDO_EN[sido] || sido || "Korea"}, South Korea\nPhotos, nameplate and condition report on request. Loading/export arrangement available.\nPlease reply if interested.\nBRICSTONES  ${(window.SITE && window.SITE.email) || ""}  +82-${((window.SITE && window.SITE.phone) || "").replace(/^0/, "")}`;
      const msg = `[브릭스톤] 중고설비 공급 안내\n${r.items.map((i) => `· ${i.name} ${i.qty ? i.qty + "대" : ""}${i.year || i.cap ? ` (${[i.year ? i.year + "년" : "", i.cap || ""].filter(Boolean).join(", ")})` : ""}`).join("\n")}\n지역: ${area}\n반출 시기: 협의\n관심 있으시면 회신 주세요. 사진·상태 보내드립니다.\n브릭스톤 ${window.SITE ? window.SITE.phone : ""}`;
      box.innerHTML = `<div class="offer">
        <b>매입처에 공급 제안</b> <span class="small">— 판매 고객의 이름·연락처는 넣지 않습니다. 매입처끼리도 서로 보이지 않게 한 곳씩 따로 보냅니다.</span>
        ${list.length ? `<div class="bl">${list.map((b) => `<label><input type="checkbox" value="${b.id}" ${b.s && (b.reg || !list.some((x) => x.s && x.reg)) ? "checked" : ""}><span><b>${esc(b.company)}</b> ${b.s ? `<span class="tag hot">품목 일치</span>` : ""}${b.reg ? `<span class="tag">지역 일치</span>` : ""}<span class="tag">${esc(b.grade || "B")}</span><br><span class="small">${esc(b.region || "")} · ${esc(b.items || "")}</span></span></label>`).join("")}</div>` : `<p class="small">승인된 매입처가 없습니다. ‘매입처’ 탭에서 먼저 등록해 주세요.</p>`}
        <div class="row" style="margin-top:6px"><label class="small">문구 <select data-olang style="padding:4px"><option value="ko">한국어</option><option value="en">English (해외)</option></select></label><span class="small">해외 업체는 이메일로 보내 주세요 (문자는 국내 번호만 갑니다)</span></div>
        <textarea rows="8" data-omsg data-ko="${esc(msg)}" data-en="${esc(msgEn)}">${esc(msg)}</textarea>
        <div class="row" style="margin-top:8px"><label class="small">보내는 방법 <select data-ohow style="padding:4px"><option value="sms">문자</option><option value="both">문자+이메일</option><option value="mail">이메일</option></select></label>
        <button type="button" class="btn dark fill" data-osend style="min-height:40px">선택한 곳에 보내기</button></div>
        <p class="small" data-ores></p></div>`;
    } catch (err) { if (err.message !== "login") box.innerHTML = `<p class="err">${esc(err.message)}</p>`; }
  });
  $("#inqList").addEventListener("change", (e) => {
    const sel = e.target.closest("[data-olang]"); if (!sel) return;
    const box = sel.closest(".offer"), ta = box.querySelector("[data-omsg]");
    ta.value = sel.value === "en" ? ta.dataset.en : ta.dataset.ko;
    if (sel.value === "en") box.querySelector("[data-ohow]").value = "mail";
  });
  $("#inqList").addEventListener("click", async (e) => {
    const sb = e.target.closest("[data-osend]"); if (!sb) return;
    const card = sb.closest("[data-id]"), box = card.querySelector(".offer");
    const ids = [...box.querySelectorAll(".bl input:checked")].map((i) => i.value);
    const out = box.querySelector("[data-ores]");
    if (!ids.length) { out.textContent = "보낼 매입처를 고르세요."; return; }
    if (sb.dataset.confirm !== "1") { sb.dataset.confirm = "1"; sb.textContent = `${ids.length}곳에 보내기 — 한 번 더 누르면 발송`; return; }
    sb.disabled = true; out.textContent = "보내는 중…";
    try {
      const j = await api("offer-send", { inquiry_id: card.dataset.id, buyer_ids: ids, message: box.querySelector("[data-omsg]").value, how: box.querySelector("[data-ohow]").value });
      const lab = { sent: "보냄", not_configured: "발송 설정 전", failed: "실패", bad_number: "번호 오류", no_email: "이메일 없음" };
      out.innerHTML = Object.entries(j.result).map(([k, v]) => `${esc(k)}: ${Object.entries(v).map(([c, s]) => `${c === "sms" ? "문자" : "메일"} ${lab[s] || s}`).join(", ")}`).join("<br>") || "보낸 곳이 없습니다.";
      const any = Object.values(j.result).some((v) => Object.values(v).includes("sent"));
      sb.textContent = any ? "보냄" : "발송 안 됨"; if (!any) { sb.disabled = false; sb.dataset.confirm = ""; }
    } catch (err) { out.textContent = err.message; sb.disabled = false; sb.dataset.confirm = ""; sb.textContent = "선택한 곳에 보내기"; }
  });

  // 시세 입력
  async function loadPrc() {
    try {
      const { rows } = await api("prices");
      $("#prcT tbody").innerHTML = rows.map((p) => `<tr data-key="${esc(p.key)}" data-sort="${p.sort}"><td><input data-k="label" value="${esc(p.label)}"></td><td><input data-k="value" value="${esc(p.value)}" inputmode="decimal"></td><td><input data-k="unit" value="${esc(p.unit || "")}"></td><td><input data-k="change" value="${esc(p.change || "")}"></td><td><select data-k="dir"><option value="">-</option><option value="up" ${p.dir === "up" ? "selected" : ""}>▲ 상승</option><option value="down" ${p.dir === "down" ? "selected" : ""}>▼ 하락</option></select></td></tr>`).join("");
    } catch (e) { if (e.message !== "login") $("#prcMsg").textContent = e.message; }
  }
  $("#prcSave").addEventListener("click", async () => {
    const items = [...document.querySelectorAll("#prcT tbody tr")].map((tr) => { const o = { key: tr.dataset.key, sort: +tr.dataset.sort }; tr.querySelectorAll("[data-k]").forEach((i) => (o[i.dataset.k] = i.value)); return o; });
    try { const j = await api("prices-save", { items }); $("#prcMsg").textContent = `${j.saved}개 저장됨 · 시세 페이지는 최대 10분 뒤 반영`; } catch (e) { $("#prcMsg").textContent = e.message; }
  });

  // 현장 기록
  async function loadRec() {
    try {
      const { rows } = await api("records");
      let tot = 0;
      $("#recT tbody").innerHTML = rows.map((r) => { tot += Number(r.amount) || 0; return `<tr><td>${esc(r.work_date || "")}</td><td>${esc(r.site)}</td><td>${esc(r.item)}</td><td class="num">${won(r.weight_kg)}</td><td class="num">${won(r.unit_price)}</td><td class="num">${r.yield_pct == null ? "" : esc(r.yield_pct) + "%"}</td><td class="num">${won(r.amount)}</td><td>${esc(r.note || "")}</td><td><button type="button" data-del="${r.id}" style="border:0;background:none;color:var(--down);cursor:pointer">삭제</button></td></tr>`; }).join("");
      $("#recSum").textContent = `${rows.length}건 · 합계 ${won(tot)}원`;
    } catch (e) { if (e.message !== "login") $("#recSum").textContent = e.message; }
  }
  $("#recF").addEventListener("submit", async (e) => {
    e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f));
    if (!d.amount && d.weight_kg && d.unit_price) d.amount = Number(d.weight_kg) * Number(d.unit_price);
    try { await api("record-add", d); f.reset(); loadRec(); } catch (err) { alertBox(err.message); }
  });
  $("#recT").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-del]"); if (!b) return;
    if (b.dataset.confirm !== "1") { b.dataset.confirm = "1"; b.textContent = "정말 삭제"; return; }
    try { await api("record-delete", { id: b.dataset.del }); loadRec(); } catch (err) { alertBox(err.message); }
  });

  // 메모
  async function loadCost() {
    const box = $("#cbBody"); box.innerHTML = '<p class="small">불러오는 중…</p>';
    let j; try { j = await api("costbook"); } catch (e) { box.innerHTML = `<p class="err">${esc(e.message)}</p>`; return; }
    const t = (head, rows) => `<div style="overflow-x:auto"><table class="t" style="width:100%"><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
    const calc = `<div class="card" style="margin-bottom:20px"><b>정산 계산법 (대외비)</b>
      <p class="small" style="margin:8px 0 0;line-height:1.8">정산액 = 회수 가치(재사용 기계 매입가 + 모터·배전반·제어기기 재사용가 + 계근 무게×시세) − 작업비(해체·철거 인건비, 크레인·지게차 임차, 운반·상하차·폐기물, 안전·보험·잡비)<br>
      매입가는 회수 가치의 30~40% 이하로 잡아야 작업비를 감당할 수 있습니다.<br>
      예: 고철 회수 가치 5천만 원, 작업비 7천만 원 → 정산 −2천만 원. 인건비를 깎지 말고 재사용 기계를 먼저 찾아 제값에 팔아 차액을 줄입니다.</p></div>`;
    box.innerHTML = calc + `<p class="small">작업원가: 폐전선 <b>${j.WIRE_WORK_COST_PER_KG}원/kg</b> · 고철 <b>${j.SCRAP_WORK_COST_PER_KG}원/kg</b></p>` +
      (j.CATEGORIES || []).map((c) => `<h3 style="margin-top:24px">${esc(c.name)} <span class="small">${esc(c.badge || "")}</span></h3><p class="small">${esc(c.formula || "")}</p>` +
        t(["품목", "기준", "기준 단가", "변동"], (c.quotes || []).map((q) => `<tr><td>${esc(q.item)}</td><td class="small">${esc(q.basis)}</td><td class="num" style="text-align:right">${Number(q.price).toLocaleString()} ${esc(q.unit)}</td><td class="small">${esc(q.chg || "")}</td></tr>`))).join("") +
      `<h3 style="margin-top:24px">전선 규격별 수율</h3>` + t(["규격", "1m 무게", "수율"], (j.SQ_YIELD_TABLE || []).map((r) => `<tr><td>${esc(r.sq)}</td><td>${esc(r.wt1m)}</td><td>${r.yieldPct}%</td></tr>`));
  }
  let stDays = 7;
  $("#stDays").addEventListener("click", (e) => { const b = e.target.closest("[data-d]"); if (!b) return; stDays = Number(b.dataset.d); document.querySelectorAll("#stDays button").forEach((x) => x.classList.toggle("on", x === b)); loadStats(); });
  async function loadStats() {
    const box = $("#stBody"); box.innerHTML = '<p class="small">불러오는 중…</p>';
    let rows;
    try { rows = (await api("stats", { days: stDays })).rows || []; } catch (e) { box.innerHTML = `<p class="err">${esc(e.message)}</p>`; return; }
    const sess = new Map();
    for (const r of rows) { const s = sess.get(r.sid) || { pv: 0, dur: 0, conv: false, r }; s.pv++; s.dur += r.dur || 0; s.conv = s.conv || r.converted; s.first = r; sess.set(r.sid, s); }
    const S = [...sess.values()], n = S.length, conv = S.filter((s) => s.conv).length;
    const avgDur = n ? Math.round(S.reduce((a, s) => a + s.dur, 0) / n) : 0;
    const fmt = (sec) => sec >= 60 ? `${Math.floor(sec / 60)}분 ${sec % 60}초` : `${sec}초`;
    const count = (arr, key) => { const m = {}; arr.forEach((x) => { const k = key(x) || "알 수 없음"; m[k] = (m[k] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
    const convBy = (key) => { const m = {}; S.forEach((s) => { const k = key(s.first) || "알 수 없음"; m[k] = m[k] || [0, 0]; m[k][0]++; if (s.conv) m[k][1]++; }); return Object.entries(m).sort((a, b) => b[1][0] - a[1][0]); };
    const bar = (list, total, max = 10) => `<table class="tbl" style="width:100%;font-size:14px">${list.slice(0, max).map(([k, v]) => `<tr><td style="padding:6px 8px">${esc(k)}</td><td style="width:45%"><div style="background:#c9572b;height:8px;width:${Math.max(2, Math.round(v / total * 100))}%"></div></td><td class="num" style="text-align:right;padding:6px 8px">${v} (${Math.round(v / total * 100)}%)</td></tr>`).join("")}</table>`;
    const crTbl = (list) => `<table class="tbl" style="width:100%;font-size:14px"><tr><th style="text-align:left;padding:6px 8px">구분</th><th>방문</th><th>견적</th><th>전환율</th></tr>${list.slice(0, 10).map(([k, [v, c]]) => `<tr><td style="padding:6px 8px">${esc(k)}</td><td class="num" style="text-align:center">${v}</td><td class="num" style="text-align:center">${c}</td><td class="num" style="text-align:center">${v ? (c / v * 100).toFixed(1) : 0}%</td></tr>`).join("")}</table>`;
    const hours = Array.from({ length: 24 }, () => 0); S.forEach((s) => hours[new Date(s.first.created_at).getHours()]++);
    const hmax = Math.max(1, ...hours);
    const card = (t, v, sub) => `<div class="card" style="flex:1;min-width:140px;margin:0"><div class="small">${t}</div><div class="num" style="font-size:28px;font-weight:600">${v}</div>${sub ? `<div class="small">${sub}</div>` : ""}</div>`;
    box.innerHTML = `
      <div class="row" style="gap:12px;align-items:stretch;margin-bottom:18px">
        ${card("방문자(세션)", n)}${card("페이지뷰", rows.length, n ? `방문당 ${(rows.length / n).toFixed(1)}쪽` : "")}${card("견적 접수", conv)}${card("전환율", n ? (conv / n * 100).toFixed(1) + "%" : "0%", "견적 ÷ 방문")}${card("평균 머문 시간", fmt(avgDur))}
      </div>
      <h3>유입 경로별 전환율</h3>${crTbl(convBy((r) => r.src || r.ref || "직접 방문"))}
      <h3>기기</h3>${bar(count(S, (s) => s.first.device), n)}
      <h3>지역 (시·도 · 시군구, 대략)</h3>${bar(count(S, (s) => s.first.region), n, 15)}
      <h3>시간대</h3><div style="display:flex;align-items:flex-end;gap:3px;height:90px;border-bottom:1px solid var(--rule)">${hours.map((h, i) => `<div title="${i}시 ${h}명" style="flex:1;background:#c9572b;height:${Math.round(h / hmax * 100)}%;min-height:${h ? 2 : 0}px"></div>`).join("")}</div><div class="small" style="display:flex;justify-content:space-between"><span>0시</span><span>6시</span><span>12시</span><span>18시</span><span>23시</span></div>
      <h3>많이 본 페이지</h3>${bar(count(rows, (r) => r.path), rows.length)}
      <h3>운영체제 · 브라우저</h3><div class="row" style="gap:16px;align-items:flex-start"><div style="flex:1;min-width:260px">${bar(count(S, (s) => s.first.os), n)}</div><div style="flex:1;min-width:260px">${bar(count(S, (s) => s.first.browser), n)}</div></div>
      <div class="card small"><b>성별·나이 보기</b><p style="margin:6px 0 10px">방문자의 연령대·성별은 아래 분석 도구에서 집계됩니다. 방문자가 적으면 개인 보호를 위해 숫자가 가려질 수 있습니다.</p><a class="btn" target="_blank" rel="noopener" href="https://analytics.google.com/analytics/web/">구글 애널리틱스 (인구통계) →</a> <a class="btn" target="_blank" rel="noopener" href="https://analytics.naver.com/">네이버 애널리틱스 (연령·성별) →</a></div>`;
  }
  async function loadNote() {
    try {
      const { rows } = await api("notes");
      $("#noteList").innerHTML = rows.map((n) => `<div class="card"><div class="row"><span class="small">${kst(n.created_at)}</span><button type="button" data-ndel="${n.id}" style="border:0;background:none;color:var(--down);cursor:pointer">삭제</button></div><p style="margin:8px 0 0;white-space:pre-line">${esc(n.body)}</p></div>`).join("") || `<p class="small">메모가 없습니다.</p>`;
    } catch (e) { if (e.message !== "login") $("#noteList").innerHTML = `<p class="err">${esc(e.message)}</p>`; }
  }
  $("#noteF").addEventListener("submit", async (e) => { e.preventDefault(); try { await api("note-add", { body: e.target.body.value }); e.target.reset(); loadNote(); } catch (err) { alertBox(err.message); } });
  $("#noteList").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-ndel]"); if (!b) return;
    if (b.dataset.confirm !== "1") { b.dataset.confirm = "1"; b.textContent = "정말 삭제"; return; }
    try { await api("note-delete", { id: b.dataset.ndel }); loadNote(); } catch (err) { alertBox(err.message); }
  });
  function alertBox(m) { const p = document.createElement("p"); p.className = "card err"; p.textContent = m; $("#app").prepend(p); setTimeout(() => p.remove(), 4000); }

  start();
})();
