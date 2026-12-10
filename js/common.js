// 공통: 머리글, 떠 있는 버튼, 견적 창
(function () {
  const S = window.SITE || {};
  // 광고 유입 기록: 첫 방문 때 utm·검색광고 클릭값·이전 페이지를 이 창에 저장 → 견적 접수에 함께 보냄
  try {
    const q = new URLSearchParams(location.search), keep = {};
    ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "n_keyword", "n_query", "gclid"].forEach((k) => { if (q.get(k)) keep[k] = q.get(k).slice(0, 80); });
    if (Object.keys(keep).length) sessionStorage.setItem("bs_src", JSON.stringify(keep));
    else if (!sessionStorage.getItem("bs_src") && document.referrer && !document.referrer.includes(location.host)) sessionStorage.setItem("bs_src", JSON.stringify({ ref: new URL(document.referrer).host }));
  } catch (_) {}
  // 전환 태그: config.js 의 tracking 값을 넣으면 켜집니다
  const T = S.tracking || {};
  if (T.gtag) { const g = document.createElement("script"); g.async = true; g.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(T.gtag); document.head.appendChild(g);
    window.dataLayer = window.dataLayer || []; window.gtag = function () { dataLayer.push(arguments); }; gtag("js", new Date()); gtag("config", T.gtag); if (T.ga4) gtag("config", T.ga4); if (T.gadsId) gtag("config", T.gadsId); }
  if (T.naverWa) { const n = document.createElement("script"); n.src = "https://wcs.pstatic.net/wcslog.js"; n.onload = () => { try { window.wcs_add = window.wcs_add || {}; wcs_add["wa"] = T.naverWa; window.wcs && wcs_do(); } catch (_) {} }; document.head.appendChild(n); }
  // 방문 통계 (쿠키 없음): 페이지 방문·머문 시간·견적 전환을 관리자 '방문 통계'에 남김
  const track = (() => {
    if (/^\/(admin|partner)/.test(location.pathname)) return { conv() {} };
    let sid; try { sid = sessionStorage.getItem("bs_sid"); if (!sid) { sid = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem("bs_sid", sid); } } catch (_) { sid = Math.random().toString(36).slice(2) + Date.now().toString(36); }
    const send = (o, beacon) => { const body = JSON.stringify(Object.assign({ sid }, o)); try { if (beacon && navigator.sendBeacon) return navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" })); fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).then((r) => r.json()).then((j) => { if (j && j.id) vid = j.id; }).catch(() => {}); } catch (_) {} };
    let vid = null, shown = Date.now(), seen = 0;
    let src = ""; try { const x = JSON.parse(sessionStorage.getItem("bs_src") || "null"); if (x) src = [x.utm_source || x.ref, x.utm_campaign, x.utm_term || x.n_keyword].filter(Boolean).join(" / "); } catch (_) {}
    send({ ev: "pv", path: location.pathname, ref: document.referrer ? new URL(document.referrer).host : "", src, w: innerWidth });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") { seen += Date.now() - shown; if (vid) send({ ev: "dur", id: vid, dur: seen / 1000 }, true); }
      else shown = Date.now();
    });
    return { conv() { send({ ev: "conv" }); } };
  })();
  const fireConversion = () => {
    track.conv();
    try { if (T.gadsConv && window.gtag) gtag("event", "conversion", { send_to: T.gadsConv }); if (window.gtag) gtag("event", "generate_lead"); } catch (_) {}
    try { if (T.naverWa && window.wcs) { window._nasa = { cnv: wcs.cnv("4", "1") }; wcs_do(window._nasa); } } catch (_) {}
  };
  const MSG = Object.assign({ kakao: true, sms: true }, S.messaging || {});
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  window.esc = esc;

  // 머리글: 스크롤하면 배경
  const top = $(".top");
  if (top) {
    const f = () => top.classList.toggle("solid", window.scrollY > 40 || top.dataset.solid === "1");
    f(); window.addEventListener("scroll", f, { passive: true });
  }

  // 떠 있는 버튼
  const tel = (S.phone || "").replace(/\D/g, "");
  const fl = document.createElement("div");
  fl.className = "float";
  fl.innerHTML =
    (S.kakaoChannel ? `<a class="kakao" href="${esc(S.kakaoChannel)}" target="_blank" rel="noopener" aria-label="카카오톡 상담"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.8 1.9 5.3 4.7 6.7l-1 3.6c-.1.4.3.7.6.5l4.2-2.8c.5.1 1 .1 1.5.1 5.5 0 10-3.6 10-8.1S17.5 3 12 3z"/></svg></a>` : "") +
    (S.aiChat ? `<button class="ai" type="button" data-open-chat aria-label="AI 상담">AI<br>상담</button>` : "") +
    `<button class="quote" type="button" data-open-quote aria-label="30초 견적">견적</button>`;
  document.body.appendChild(fl);
  if (S.aiChat) { const cs = document.createElement("script"); cs.src = "/js/chat.js"; cs.defer = true; document.head.appendChild(cs); }

  // 견적 창
  const wrap = document.createElement("div");
  wrap.id = "quoteRoot";
  wrap.innerHTML = `
  <div class="drawer-bg" data-close-quote></div>
  <aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="qTitle">
    <button class="x" type="button" data-close-quote aria-label="닫기">×</button>
    <p class="eyebrow" style="color:#5f5c56">30-SECOND ESTIMATE</p>
    <h3 id="qTitle">30초 매입 견적</h3>
    <p class="note" style="margin:8px 0 0">현장 사진을 함께 보내주시면 더 정확합니다. 접수번호로 진행 상황을 확인하실 수 있습니다.</p>
    <form id="quoteForm" novalidate>
      <span class="f">문의 유형</span>
      <div class="chips four">
        <label><input class="sr" type="radio" name="reqType" value="중고기계 매각·처분" checked><span>중고기계 매각·처분</span></label>
        <label><input class="sr" type="radio" name="reqType" value="라인 정리·공장 철거"><span>라인 정리·공장 철거</span></label>
        <label><input class="sr" type="radio" name="reqType" value="폐전선·고철 회수"><span>폐전선·고철 회수</span></label>
        <label><input class="sr" type="radio" name="reqType" value="기타 상담"><span>기타 상담</span></label>
        <label style="grid-column:1/-1"><input class="sr" type="radio" name="reqType" value="중고설비 구매·대체 설비"><span>필요한 중고설비 구해 주세요 (구매)</span></label>
      </div>
      <label class="f">업체명 / 성함 *<input name="name" required autocomplete="name" placeholder="○○정밀 김부장"></label>
      <label class="f">휴대폰 *<input name="phone" type="tel" required autocomplete="tel" inputmode="numeric" placeholder="010-0000-0000"></label>
      <label class="f">이메일 *<input name="email" type="email" required autocomplete="email" inputmode="email" placeholder="name@company.com"></label>
      <span class="f" id="qLocLab">기계 실물 위치 * <span style="font-size:12px">(기계가 지금 있는 곳)</span></span>
      <div style="display:grid;grid-template-columns:96px 1fr;gap:6px;margin-top:8px">
        <select name="sido" aria-label="시·도" style="width:100%;box-sizing:border-box;padding:12px 8px;border:1px solid var(--rule);background:#fff;font-size:16px;color:var(--dark)"><option value="">시·도</option><option>서울</option><option>부산</option><option>대구</option><option>인천</option><option>광주</option><option>대전</option><option>울산</option><option>세종</option><option>경기</option><option>강원</option><option>충북</option><option>충남</option><option>전북</option><option>전남</option><option>경북</option><option>경남</option><option>제주</option></select>
        <input name="sigungu" aria-label="시·군·구" placeholder="시·군·구 (예: 시흥시)" maxlength="30" style="width:100%;min-width:0;box-sizing:border-box;padding:12px 10px;border:1px solid var(--rule);background:#fff;font-size:16px">
      </div>
      <input name="locDetail" aria-label="공단·상세 위치" placeholder="공단·상세 위치, 규모 (선택) 예: 시화공단 · 300평" maxlength="80" style="width:100%;box-sizing:border-box;margin-top:6px;padding:12px 10px;border:1px solid var(--rule);background:#fff;font-size:16px">
      <div id="qVisit">
      <span class="f" id="qVisitLab">현장 방문 희망 일정 * <span style="font-size:12px">(1순위 필수 · 2·3순위는 선택)</span></span>
      ${[1, 2, 3].map((n) => `<div class="qv" data-rank="${n}" style="display:grid;grid-template-columns:44px 1fr 1fr;gap:6px;margin-top:8px;align-items:center">
        <b style="font-size:13px;color:var(--dark)">${n}순위</b>
        <input type="date" name="vDate${n}" aria-label="${n}순위 날짜" style="width:100%;min-width:0;box-sizing:border-box;padding:11px 8px;border:1px solid var(--rule);background:#fff;font-size:16px;color:var(--dark)">
        <select name="vSlot${n}" aria-label="${n}순위 시간대" style="width:100%;min-width:0;box-sizing:border-box;padding:12px 6px;border:1px solid var(--rule);background:#fff;font-size:15px;color:var(--dark)"><option value="">시간대</option><option>오전 9~12시</option><option>오후 1~3시</option><option>오후 3~6시</option><option>시간 무관</option></select>
      </div>`).join("")}
      <label class="f">현장 도착 시 찾을 분·연락처 <span style="font-size:12px">(신청자와 다르면)</span><input name="vContact" maxlength="60" placeholder="예: 공장장 박○○ 010-0000-0000 · 2동 뒤편 출입"></label>
      </div>
      <div id="qSell">
      <span class="f">누구의 기계인가요?</span>
      <div class="chips" style="grid-template-columns:1fr 1fr">
        <label><input class="sr" type="radio" name="src" value="직접" checked><span>내 기계 (회사 소유)</span></label>
        <label><input class="sr" type="radio" name="src" value="소개"><span>소개하는 기계 (중개)</span></label>
      </div>
      <div id="qBroker" hidden style="margin-top:4px">
        <p style="margin:8px 0 0;font-size:12.5px;line-height:1.6;color:#b5461d">소개하신 기계는 거래가 성사되면 소개비(${esc((S.reward||{}).introFee||"성사 금액의 10%")}, 금액에 따라 조정)를 드립니다. 같은 기계를 여러 분이 소개하면 사진·위치를 먼저 보내신 분을 인정합니다.</p>
        <span class="f">소유주 동의</span>
        <div class="chips" style="grid-template-columns:1fr 1fr">
          <label><input class="sr" type="radio" name="consent" value="동의 받음"><span>동의 받음</span></label>
          <label><input class="sr" type="radio" name="consent" value="확인 전" checked><span>확인 전</span></label>
        </div>
      </div>
      <span class="f">처리할 기기 * <span style="font-size:12px">(라인별로 적어 주세요)</span></span>
      <div id="qItems"></div>
      <div style="display:flex;gap:18px;flex-wrap:wrap;margin-top:8px">
        <button type="button" id="qAdd" class="link" style="border:0;border-bottom:1px solid;background:none;padding:6px 0;cursor:pointer;color:var(--dark);font-size:14px">+ 기계 한 대 추가</button>
        <button type="button" id="qPasteBtn" class="link" style="border:0;border-bottom:1px solid;background:none;padding:6px 0;cursor:pointer;color:var(--dark);font-size:14px">여러 대 한 번에 붙여넣기</button>
      </div>
      <div id="qPaste" hidden style="margin-top:8px;padding:12px;background:#fff;border:1px solid var(--rule)">
        <p style="margin:0 0 6px;font-size:12.5px;color:var(--gray)">한 줄에 기계 하나. 엑셀에서 그대로 복사해도 됩니다.<br>예) CNC 선반, 2대, 2015, 척 10인치 &nbsp;/&nbsp; 1라인 프레스 200톤 1대 2012년식</p>
        <textarea rows="5" aria-label="기계 목록" style="width:100%;box-sizing:border-box;padding:10px;border:1px solid var(--rule);font-size:15px"></textarea>
        <button type="button" id="qPasteGo" class="btn dark" style="min-height:42px;margin-top:6px">목록에 넣기</button> <span id="qPasteMsg" style="font-size:12.5px;color:var(--gray)"></span>
      </div>
      </div>
      <div id="qNeedBox" style="margin-top:6px;padding:12px 12px 14px;background:#fff;border:1px solid var(--rule)">
      <span class="f" id="qNeedLab" style="margin-top:0">교체할 때 필요한 설비 <span style="font-size:12px">(선택 · 정리하는 라인 자리에 들일 설비를 함께 구해 드립니다)</span></span>
      <div id="qNeeds"></div>
      <button type="button" id="qNeedAdd" class="link" style="border:0;border-bottom:1px solid;background:none;padding:6px 0;margin-top:6px;cursor:pointer;color:var(--dark);font-size:14px">+ 필요한 설비 한 줄 추가</button>
      </div>
      <label class="f">기타 내용<textarea name="detail" rows="2" placeholder="연식·제조사, 가동 여부, 반출 희망일, 부분 철거 범위 등"></textarea></label>
      <div id="qPhotoBox">
      <span class="f" id="qPhotoLab">사진 * <span style="font-size:12px">(명판 포함 3장 이상 · 많을수록 정확합니다)</span></span>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px">
        <label class="pick"><input class="sr" type="file" accept="image/*" multiple data-kind="plate"><span><b>명판 사진</b><small>제조사·모델·연식 판</small></span></label>
        <label class="pick"><input class="sr" type="file" accept="image/*" multiple data-kind="photo"><span><b>기계 사진</b><small>전체·옆·조작부 등 여러 장</small></span></label>
      </div>
      <p id="qPhotoCnt" style="margin:6px 0 0;font-size:12.5px;color:var(--gray)">여러 장을 한 번에 고를 수 있습니다. (최대 30장)</p>
      <div class="thumbs" id="qThumbs"></div>
      <p hidden style="margin:6px 0 0;font-size:12.5px;color:#b5461d">내 기계는 명판 포함 사진 3장 이상, 기기명·대수·생산년도를 정확히 적으면 1대당 주유권·상품권 ${((S.reward||{}).perUnit||10000)/10000}만원(최대 ${((S.reward||{}).max||50000)/10000}만원), 판매 시 추가 대금을 드립니다. 등록비는 없습니다.</p>
      </div>
      ${MSG.kakao || MSG.sms ? `<span class="f">접수 확인을 받을 곳 (여러 개 선택)</span>
      <div class="chips">
        ${MSG.kakao ? `<label><input class="sr" type="checkbox" name="ch" value="kakao" checked><span>카카오톡</span></label>` : ""}
        ${MSG.sms ? `<label><input class="sr" type="checkbox" name="ch" value="sms" ${MSG.kakao ? "" : "checked"}><span>문자</span></label>` : ""}
        <label><input class="sr" type="checkbox" name="ch" value="email" checked><span>이메일</span></label>
      </div>
      ${MSG.kakao && MSG.sms ? `<p class="note" style="margin:6px 0 0">카카오톡을 받을 수 없는 번호면 문자로 보내드립니다.</p>` : ""}` : `<label class="agree" style="margin-top:14px"><input type="checkbox" name="ch" value="email" checked><span>접수 내용을 <b>이메일</b>로도 받기</span></label>
      <p class="note" style="margin:6px 0 0">보내시면 접수번호가 바로 화면에 나오고, 담당자가 확인 후 연락드립니다.</p>`}
      <input name="website" tabindex="-1" autocomplete="off" class="sr" aria-hidden="true">
      <label class="agree"><input type="checkbox" name="agree" required><span>견적 회신을 위해 이름·연락처·현장 정보를 수집하는 데 동의합니다. 상담 완료 후 1년간 보관하며, <a class="link" href="/privacy">개인정보처리방침</a>을 따릅니다. (필수)</span></label>
      <button class="btn dark fill" type="submit" style="width:100%;margin-top:22px">견적 받기</button>
      <div id="qResult" class="result" hidden aria-live="polite"></div>
      <p style="margin:44px 0 0;padding-top:16px;border-top:1px solid var(--rule);font-size:12.5px;line-height:1.7;color:var(--gray)">현장 작업 중에는 전화를 받기 어렵습니다. 견적을 남겨 주시면 순서대로 먼저 연락드립니다.<br>당일 급한 건만 전화 ${esc(S.phone)}</p>
    </form>
  </aside>`;
  document.body.appendChild(wrap);

  const root = document.documentElement;
  const openQ = (preset) => {
    root.classList.add("open");
    if (preset && preset !== "buy") { const d = $('#quoteForm [name="detail"]'); if (d && !d.value) d.value = preset; }
    if (!document.querySelector("#qItems .qi")) addItem();
    if (preset === "buy") { $('#quoteForm [value="중고설비 구매·대체 설비"]').checked = true; syncMode(); }
    setTimeout(() => $('#quoteForm [name="name"]').focus(), 300);
  };
  const closeQ = () => root.classList.remove("open");
  window.openQuote = openQ;
  if (/[?&]quote=1/.test(location.search)) setTimeout(() => openQ(), 300);
  document.addEventListener("click", (e) => {
    const o = e.target.closest("[data-open-quote]"); if (o) { e.preventDefault(); openQ(o.dataset.preset); }
    if (e.target.closest("[data-close-quote]")) closeQ();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeQ(); });

  // 처리할 기기 목록 (라인 명칭 · 기기명 · 대수)
  const itemStyle = "display:grid;grid-template-columns:1fr 1.6fr 64px 32px;gap:6px";
  const inStyle = "width:100%;padding:12px 10px;border:1px solid var(--rule);background:#fff;font-size:16px;color:var(--dark)";
  function addItem() {
    const box = document.getElementById("qItems"); if (box.children.length >= 50) return null;
    const n = box.children.length;
    const row = document.createElement("div"); row.className = "qi"; row.setAttribute("style", "margin-top:10px;padding-top:10px;border-top:1px dashed var(--rule)");
    row.innerHTML = `<div style="${itemStyle}"><input aria-label="라인 명칭" placeholder="${n ? "라인" : "예: 3라인"}" data-k="line" style="${inStyle}" maxlength="30">
      <input aria-label="기기명" placeholder="${n ? "기기명" : "예: CNC 선반"}" data-k="name" style="${inStyle}" maxlength="60">
      <input aria-label="대수" placeholder="대수" data-k="qty" inputmode="numeric" style="${inStyle}" maxlength="4">
      <button type="button" aria-label="이 기계 삭제" data-del style="border:0;background:none;font-size:22px;cursor:pointer;color:var(--gray)">×</button></div>
      <div style="display:grid;grid-template-columns:1fr 1.6fr 64px 32px;gap:6px;margin-top:6px"><input aria-label="생산년도" placeholder="생산년도" data-k="year" inputmode="numeric" style="${inStyle}" maxlength="6">
      <input aria-label="처리능력" placeholder="${n ? "처리능력" : "처리능력 예: 200톤, 척 10인치"}" data-k="cap" style="${inStyle};grid-column:span 2" maxlength="60"></div>`;
    box.appendChild(row); return row;
  }
  // 목록 붙여넣기: 한 줄에 기계 하나 (엑셀에서 복사하거나 쉼표로 구분)
  function parseLine(t) {
    const o = { line: "", name: "", qty: "", year: "", cap: "" };
    let parts = t.split(/\t|,|\/|\|/).map((x) => x.trim()).filter(Boolean);
    if (parts.length === 1) {
      let s = parts[0];
      const q = /(\d+)\s*대/.exec(s); if (q) { o.qty = q[1]; s = s.replace(q[0], " "); }
      const y = /((?:19|20)\d{2})\s*년?식?/.exec(s); if (y) { o.year = y[1]; s = s.replace(y[0], " "); }
      const l = /(\d+\s*라인)/.exec(s); if (l) { o.line = l[1]; s = s.replace(l[0], " "); }
      o.name = s.replace(/\s+/g, " ").trim(); return o;
    }
    for (const p of parts) {
      if (!o.qty && /^\d+\s*대?$/.test(p)) o.qty = p.replace(/\D/g, "");
      else if (!o.year && /^(19|20)\d{2}\s*년?식?$/.test(p)) o.year = p.slice(0, 4);
      else if (!o.line && /라인$/.test(p)) o.line = p;
      else if (!o.name) o.name = p;
      else o.cap = o.cap ? o.cap + ", " + p : p;
    }
    return o;
  }
  function applyList(text) {
    const lines = text.split(/\r?\n/).map((x) => x.trim()).filter(Boolean); let added = 0;
    for (const ln of lines) {
      const o = parseLine(ln); if (!o.name) continue;
      let row = [...document.querySelectorAll("#qItems .qi")].find((r) => !r.querySelector('[data-k="name"]').value.trim()) || addItem();
      if (!row) break;
      for (const k in o) if (o[k]) row.querySelector(`[data-k="${k}"]`).value = o[k];
      added++;
    }
    return added;
  }
  function readItems() {
    return [...document.querySelectorAll("#qItems .qi")].map((r) => {
      const o = {}; r.querySelectorAll("[data-k]").forEach((i) => (o[i.dataset.k] = i.value.trim()));
      o.qty = o.qty.replace(/\D/g, ""); o.year = o.year.replace(/\D/g, "").slice(0, 4); return o;
    }).filter((o) => o.name);
  }
  document.getElementById("qPasteBtn").addEventListener("click", () => { const p = document.getElementById("qPaste"); p.hidden = !p.hidden; if (!p.hidden) p.querySelector("textarea").focus(); });
  document.getElementById("qPasteGo").addEventListener("click", () => {
    const ta = document.querySelector("#qPaste textarea"), n = applyList(ta.value);
    document.getElementById("qPasteMsg").textContent = n ? `${n}대를 목록에 넣었습니다. 아래에서 확인해 주세요.` : "읽을 수 있는 줄이 없습니다. 한 줄에 기계 하나씩 적어 주세요.";
    if (n) { ta.value = ""; }
  });
  document.getElementById("qAdd").addEventListener("click", () => { addItem(); const r = document.querySelectorAll("#qItems .qi"); r[r.length - 1].querySelector("input").focus(); });
  document.getElementById("qItems").addEventListener("click", (e) => {
    if (!e.target.closest("[data-del]")) return;
    const rows = document.querySelectorAll("#qItems .qi");
    if (rows.length > 1) e.target.closest(".qi").remove(); else rows[0].querySelectorAll("input").forEach((i) => (i.value = ""));
  });
  addItem();

  // 필요한 설비 (구매·대체 수요)
  function addNeed() {
    const box = document.getElementById("qNeeds"); if (box.children.length >= 20) return;
    const n = box.children.length;
    const row = document.createElement("div"); row.className = "qn"; row.setAttribute("style", "display:grid;grid-template-columns:1.5fr 64px 1.5fr 36px;gap:6px;margin-top:8px");
    row.innerHTML = `<input aria-label="필요한 기기명" placeholder="${n ? "기기명" : "예: CNC 선반"}" data-k="name" style="${inStyle}" maxlength="60">
      <input aria-label="대수" placeholder="대수" data-k="qty" inputmode="numeric" style="${inStyle}" maxlength="4">
      <input aria-label="희망 사양·예산" placeholder="${n ? "사양·예산" : "예: 2018년 이후"}" data-k="spec" style="${inStyle}" maxlength="80">
      <button type="button" aria-label="이 줄 삭제" data-del style="border:0;background:none;font-size:22px;cursor:pointer;color:var(--gray)">×</button>`;
    box.appendChild(row);
  }
  function readNeeds() {
    return [...document.querySelectorAll("#qNeeds .qn")].map((r) => {
      const o = {}; r.querySelectorAll("[data-k]").forEach((i) => (o[i.dataset.k] = i.value.trim()));
      o.qty = o.qty.replace(/\D/g, ""); return o;
    }).filter((o) => o.name);
  }
  const buyMode = () => !!document.querySelector('#quoteForm [name="reqType"][value="중고설비 구매·대체 설비"]:checked');
  function syncMode() {
    const buy = buyMode();
    document.getElementById("qBroker").hidden = buy || !document.querySelector('#quoteForm [name="src"][value="소개"]:checked');
    document.getElementById("qSell").hidden = buy;
    document.getElementById("qVisit").hidden = buy;
    document.getElementById("qPhotoLab").innerHTML = buy ? '참고 사진 <span style="font-size:12px">(선택)</span>' : document.querySelector('#quoteForm [name="src"][value="소개"]:checked') ? '사진 <span style="font-size:12px">(명판 포함 · 많을수록 좋습니다)</span>' : '사진 * <span style="font-size:12px">(명판 포함 3장 이상 · 많을수록 정확합니다)</span>';
    document.getElementById("qLocLab").innerHTML = buy ? '설비 받을 지역 <span style="font-size:12px">(선택)</span>' : '기계 실물 위치 * <span style="font-size:12px">(기계가 지금 있는 곳)</span>';
    document.getElementById("qNeedLab").innerHTML = buy ? '필요한 설비 * <span style="font-size:12px">(기기명 · 대수 · 희망 사양/예산)</span>' : '교체할 때 필요한 설비 <span style="font-size:12px">(선택 · 정리하는 라인 자리에 들일 설비를 함께 구해 드립니다)</span>';
  }
  document.getElementById("qNeedAdd").addEventListener("click", () => { addNeed(); const r = document.querySelectorAll("#qNeeds .qn"); r[r.length - 1].querySelector("input").focus(); });
  document.getElementById("qNeeds").addEventListener("click", (e) => {
    if (!e.target.closest("[data-del]")) return;
    const rows = document.querySelectorAll("#qNeeds .qn");
    if (rows.length > 1) e.target.closest(".qn").remove(); else rows[0].querySelectorAll("input").forEach((i) => (i.value = ""));
  });
  document.getElementById("quoteForm").addEventListener("change", (e) => { if (e.target.name === "reqType" || e.target.name === "src") syncMode(); });
  addNeed();
  document.querySelectorAll('#quoteForm input[type="date"]').forEach((i) => (i.min = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)));

  // 사진: 휴대폰 원본을 1600px JPEG로 줄이고, 저장소에 바로 올림 (명판/기계 구분, 최대 30장)
  let shots = [];
  const shrink = (file) => new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? res(b) : rej(new Error("img"))), "image/jpeg", 0.8);
    };
    img.onerror = rej; img.src = url;
  });
  const drawShots = () => {
    const p = shots.filter((x) => x.kind === "plate").length;
    $("#qThumbs").innerHTML = shots.map((x, i) => `<span class="th" data-flip="${i}" title="누르면 명판/기계 바꾸기" style="cursor:pointer">${x.kind === "plate" ? '<i>명판</i>' : ""}<img src="${x.url}" alt="${x.kind === "plate" ? "명판" : "기계"} 사진"><button type="button" data-rm="${i}" aria-label="사진 빼기">×</button></span>`).join("");
    $("#qPhotoCnt").textContent = shots.length ? `명판 ${p}장 · 기계 ${shots.length - p}장 (총 ${shots.length}장) · 사진을 누르면 명판↔기계 바꾸기` : "여러 장을 한 번에 고를 수 있습니다. (최대 30장)";
  };
  document.querySelectorAll("#quoteForm [data-kind]").forEach((inp) => inp.addEventListener("change", async (e) => {
    const kind = e.target.dataset.kind, files = [...e.target.files].slice(0, Math.max(0, 30 - shots.length));
    $("#qPhotoCnt").textContent = "사진 준비 중…";
    for (const f of files) { try { const blob = await shrink(f); shots.push({ blob, kind, url: URL.createObjectURL(blob) }); } catch (_) {} }
    e.target.value = ""; drawShots();
  }));
  $("#qThumbs").addEventListener("click", (e) => { const fl = !e.target.closest("[data-rm]") && e.target.closest("[data-flip]"); if (fl) { const x = shots[Number(fl.dataset.flip)]; if (x) { x.kind = x.kind === "plate" ? "photo" : "plate"; drawShots(); } return; } const b = e.target.closest("[data-rm]"); if (!b) return; const [x] = shots.splice(Number(b.dataset.rm), 1); URL.revokeObjectURL(x.url); drawShots(); });
  const toDataUrl = (blob) => new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
  // 사진 올리기: ① 저장소에 바로 올리기 → 안 된 사진은 ② 한 장씩 서버를 거쳐 올리기 → 그래도 0장이면 ③ 앞 3장만 예전 방식
  async function uploadShots(onStep) {
    if (!shots.length) return { paths: [], legacy: [], lost: 0 };
    const n = shots.length, got = new Array(n).fill(null);
    let done = 0; const step = () => onStep(Math.min(++done, n), n);
    const pool = async (jobs, width) => { const q = jobs.slice(); const run = async () => { while (q.length) { try { await q.shift()(); } catch (_) {} } }; await Promise.all(Array.from({ length: width }, run)); };
    // ① 직접 올리기
    try {
      const r = await fetch("/api/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kinds: shots.map((x) => x.kind) }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok && Array.isArray(j.items)) {
        await pool(j.items.map((it, i) => async () => {
          try { const put = await fetch(it.url, { method: "PUT", headers: { "Content-Type": "image/jpeg", "x-upsert": "true" }, body: shots[i].blob }); if (put.ok) { got[i] = it.path; step(); } } catch (_) {}
        }), 3);
      }
    } catch (_) {}
    // ② 남은 사진은 한 장씩 서버로 (같은 폴더 이름 사용)
    const miss = got.map((p, i) => (p ? -1 : i)).filter((i) => i >= 0);
    if (miss.length) {
      const first = got.find(Boolean);
      const fid = first ? first.split("/")[2] : [...crypto.getRandomValues(new Uint8Array(8))].map((x) => x.toString(16).padStart(2, "0")).join("");
      await pool(miss.map((i) => async () => {
        for (let t = 0; t < 2 && !got[i]; t++) {
          try {
            const r = await fetch("/api/photo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fid, i: i + 1, kind: shots[i].kind, data: await toDataUrl(shots[i].blob) }) });
            const j = await r.json().catch(() => ({})); if (r.ok && j.ok && j.path) got[i] = j.path;
          } catch (_) {}
        }
        step();
      }), 2);
    }
    const paths = got.filter(Boolean).sort();
    if (paths.length) return { paths, legacy: [], lost: n - paths.length };
    // ③ 둘 다 안 되면 앞의 3장만 예전 방식으로 함께 보냄
    return { paths: [], legacy: await Promise.all(shots.slice(0, 3).map((x) => toDataUrl(x.blob))), lost: Math.max(0, n - 3) };
  }
  $('#quoteForm [name="email"]').addEventListener("input", (e) => {
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.target.value.trim())) $('#quoteForm [value="email"]').checked = true;
  });

  (() => {
    const st = document.createElement("style");
    st.textContent = ".q-bad{outline:2px solid #d0342c!important;outline-offset:2px;animation:qshake .3s}.q-miss{color:#d0342c;font-size:14px;font-weight:500;margin:6px 0 0}@keyframes qshake{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}";
    document.head.appendChild(st);
    const clr = (e) => { const b = e.target.closest(".q-bad") || (e.target.closest("form") && e.target.closest("form").querySelector(".q-bad")); if (!b || !b.contains(e.target) && b !== e.target) return; b.classList.remove("q-bad"); const m = b.closest("label.f") ? b.closest("label.f").nextElementSibling : b.nextElementSibling; if (m && m.classList.contains("q-miss")) m.remove(); else { const m2 = b.parentNode && b.parentNode.nextElementSibling; if (m2 && m2.classList && m2.classList.contains("q-miss")) m2.remove(); } };
    $("#quoteForm").addEventListener("input", clr); $("#quoteForm").addEventListener("change", clr);
  })();
  $("#quoteForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, out = $("#qResult"), btn = f.querySelector('[type="submit"]');
    const show = (h) => { out.hidden = false; out.innerHTML = h; out.scrollIntoView({ behavior: "smooth", block: "nearest" }); };
    const ch = [...f.querySelectorAll('[name="ch"]:checked')].map((x) => x.value);
    const data = {
      reqType: f.reqType.value, name: f.name.value.trim(), phone: f.phone.value.trim(), email: f.email.value.trim(),
      location: [f.sido.value, f.sigungu.value.trim()].filter(Boolean).join(" ") + (f.locDetail.value.trim() ? " · " + f.locDetail.value.trim() : ""),
      website: f.website.value,
      items: buyMode() ? [] : readItems(), source: buyMode() ? "구매" : f.src.value,
      broker: !buyMode() && f.src.value === "소개" ? { consent: f.consent.value } : null, needs: readNeeds(),
      visits: buyMode() ? [] : [1, 2, 3].map((n) => ({ rank: n, date: f["vDate" + n].value, slot: f["vSlot" + n].value })).filter((v) => v.date || v.slot),
      visitContact: buyMode() ? "" : f.vContact.value.trim(),
      channels: { kakao: ch.includes("kakao"), sms: ch.includes("sms"), email: ch.includes("email") }, agree: f.agree.checked
    };
    try { data.src = JSON.parse(sessionStorage.getItem("bs_src") || "null"); } catch (_) {}
    data.detail = [...(data.broker ? [`[소개] 소유주 동의: ${data.broker.consent}`] : []), ...data.items.map((i) => `[${i.line || "라인 미정"}] ${i.name} × ${i.qty || "?"}대${i.year ? ` · ${i.year}년` : ""}${i.cap ? ` · ${i.cap}` : ""}`),
      ...data.needs.map((i) => `[구함] ${i.name} × ${i.qty || "?"}대${i.spec ? ` (${i.spec})` : ""}`), f.detail.value.trim()].filter(Boolean).join("\n");
    // 빠진 칸: 그 칸으로 이동, 빨간 테두리, 바로 아래 안내 문구, 진동
    const need = (el, msg) => {
      f.querySelectorAll(".q-miss").forEach((x) => x.remove()); f.querySelectorAll(".q-bad").forEach((x) => x.classList.remove("q-bad"));
      el = el || f; el.classList.add("q-bad");
      const m = document.createElement("p"); m.className = "q-miss"; m.setAttribute("role", "alert"); m.textContent = "⚠ " + msg;
      (el.tagName === "INPUT" || el.tagName === "SELECT" ? (el.closest("label.f") || el.parentNode) : el).insertAdjacentElement("afterend", m);
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      const fo = el.matches("input,select,textarea") ? el : el.querySelector("input:not([type=hidden]):not(.sr),select,textarea");
      if (fo) setTimeout(() => { try { fo.focus({ preventScroll: true }); } catch (_) {} }, 350);
      try { navigator.vibrate && navigator.vibrate(120); } catch (_) {}
      out.hidden = false; out.innerHTML = esc(msg);
    };
    if (!data.name) return need(f.name, "업체명이나 성함을 적어 주세요.");
    if (!data.phone) return need(f.phone, "휴대폰 번호를 적어 주세요.");
    if (!data.email) return need(f.email, "이메일 주소를 적어 주세요. 견적서를 보내드립니다.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return need(f.email, "이메일 주소가 맞는지 확인해 주세요. (예: name@company.com)");
    if (!buyMode() && !f.sido.value) return need(f.sido, "기계가 있는 시·도를 골라 주세요.");
    if (!buyMode() && !f.sigungu.value.trim()) return need(f.sigungu, "기계가 있는 시·군·구를 적어 주세요. (예: 시흥시)");
    if (!buyMode()) {
      const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
      for (const n of [1, 2, 3]) {
        const dt = f["vDate" + n], sl = f["vSlot" + n];
        if (n === 1 && !dt.value) return need(dt, "현장 방문 1순위 날짜를 골라 주세요.");
        if (n === 1 && !sl.value) return need(sl, "현장 방문 1순위 시간대를 골라 주세요.");
        if (dt.value && dt.value < today) return need(dt, `${n}순위 날짜가 지난 날짜입니다. 오늘 이후로 골라 주세요.`);
        if (dt.value && !sl.value) return need(sl, `${n}순위 시간대를 골라 주세요.`);
        if (!dt.value && sl.value) return need(dt, `${n}순위 날짜를 골라 주세요.`);
      }
    }
    if (buyMode() ? !data.needs.length : !data.items.length) return buyMode() ? need($("#qNeedBox"), "필요한 설비를 한 줄 이상 적어 주세요.") : need($("#qItems"), "처리할 기계 이름과 수량을 한 줄 이상 적어 주세요.");
    if (!buyMode() && f.src.value === "직접") {
      const plates = shots.filter((x) => x.kind === "plate").length;
      if (!plates) return need($("#qPhotoBox"), "명판 사진을 1장 이상 올려 주세요. (제조사·모델·연식이 적힌 판)");
      if (shots.length < 3) return need($("#qPhotoBox"), `사진은 명판 포함 3장 이상 필요합니다. (지금 ${shots.length}장)`);
    }
    if (!ch.length && (MSG.kakao || MSG.sms)) return need(f.querySelector('[name="ch"]').closest("div") || f.querySelector('[name="ch"]'), "접수 확인을 받을 곳을 하나 이상 골라 주세요.");
    if (!data.agree) return need(f.agree.closest("label"), "개인정보 수집 동의에 체크해 주셔야 접수됩니다.");
    f.querySelectorAll(".q-miss").forEach((x) => x.remove()); f.querySelectorAll(".q-bad").forEach((x) => x.classList.remove("q-bad"));
    btn.disabled = true; btn.textContent = shots.length ? "사진 올리는 중…" : "보내는 중…";
    try {
      const up = await uploadShots((n, t) => (btn.textContent = `사진 올리는 중 ${n}/${t}`));
      data.photoPaths = up.paths; data.photos = up.legacy; btn.textContent = "보내는 중…";
      const r = await fetch("/api/estimate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error || "");
      const lab = { kakao: "카카오톡", sms: "문자", email: "이메일" }, R = j.results || {};
      const lines = ch.map((k) => {
        const s = R[k];
        return `<li>${lab[k]}: ${s === "sent" ? "보냈습니다" : s === "fallback" ? "카카오톡이 안 되면 문자로 보내드립니다" : s === "sms_instead" ? "문자로 대신 보냈습니다" : "담당자가 직접 연락드립니다"}</li>`;
      }).join("");
      fireConversion();
      show(`<b style="font-size:18px">접수되었습니다.</b>${j.receiptNo ? `<p style="margin:8px 0 0">접수번호 <b class="num" style="font-size:20px">${esc(j.receiptNo)}</b><br><span class="note">시세 페이지의 ‘진행 조회’에서 이 번호와 휴대폰 번호로 확인하실 수 있습니다.</span></p>` : ""}<ul style="margin:10px 0 0;padding-left:18px;font-size:14px">${lines}</ul>${up.lost ? `<p style="margin:10px 0 0;color:#b5461d;font-size:14px">사진 ${up.lost}장은 올라가지 않았습니다. 빠진 사진은 카카오톡이나 문자(<a class="link" href="tel:${tel}">${esc(S.phone)}</a>)로 접수번호와 함께 보내 주세요.</p>` : ""}`);
      f.reset(); shots.forEach((x) => URL.revokeObjectURL(x.url)); shots = []; drawShots(); $("#qItems").innerHTML = ""; addItem(); $("#qNeeds").innerHTML = ""; addNeed(); syncMode(); const k0 = f.querySelector('[name="ch"][value="kakao"]') || f.querySelector('[name="ch"][value="sms"]'); if (k0) k0.checked = true;
    } catch (err) {
      show(`<b>전송하지 못했습니다.</b><p style="margin:6px 0 0">${esc(err.message && err.message.length < 80 ? err.message : "잠시 후 다시 시도해 주세요.")} 급하시면 <a class="link" href="tel:${tel}">${esc(S.phone)}</a>로 전화 주세요.</p>`);
    } finally { btn.disabled = false; btn.textContent = "견적 받기"; }
  });

  // 바닥글 채우기
  const foot = $(".foot .wrap");
  if (foot) {
    const c = S.company || {};
    const SO = S.social || {}, IC = {
      youtube:['YouTube','<path d="M21.6 7.2a2.6 2.6 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.6 2.6 0 0 0 2.4 7.2 27 27 0 0 0 2 12a27 27 0 0 0 .4 4.8 2.6 2.6 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.6 2.6 0 0 0 1.8-1.8A27 27 0 0 0 22 12a27 27 0 0 0-.4-4.8zM10 15V9l5.2 3z" fill="currentColor"/>'],
      instagram:['Instagram','<rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.4" cy="6.6" r="1.2" fill="currentColor"/>'],
      x:['X','<path d="M4 4h4.6l4 5.6L17.4 4H20l-6.2 7.2L20.4 20h-4.6l-4.4-6-5 6H3.8l6.6-7.6z" fill="currentColor"/>'],
      blog:['블로그','<rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 9h10M7 13h10M7 17h6" stroke="currentColor" stroke-width="2"/>']
    };
    const sns = Object.keys(IC).filter(k => SO[k]).map(k => `<a class="sns-b" href="${esc(SO[k])}" target="_blank" rel="noopener" aria-label="브릭스톤 ${IC[k][0]}"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[k][1]}</svg><span>${IC[k][0]}</span></a>`).join("");
    foot.innerHTML = (sns ? `<div class="sns"><p class="sns-h">브릭스톤 채널</p><div class="sns-l">${sns}</div></div>` : "") + `
      <div class="ft-brand"><span class="lg"><svg class="lg-m" aria-hidden="true"><use href="#brick"/></svg><span class="lg-t"><b>BRICSTONES</b><small>브릭스톤</small></span></span><svg class="seal seal-ft" aria-hidden="true"><use href="#seal"/></svg><p style="margin:14px 0 0">중고기계 매각·처분 · 라인 정리·공장 철거 · 폐전선·고철 회수</p></div>
      <div>전화 <a href="tel:${tel}" class="num" style="color:var(--ink)">${esc(S.phone)}</a><br>${esc(S.email)}</div>
      <div>${esc(c.name)}${c.ceo ? ` · 대표 ${esc(c.ceo)}` : ""}<br>${c.bizNo ? `사업자등록번호 ${esc(c.bizNo)}<br>` : ""}${c.address ? esc(c.address) + "<br>" : ""}<a class="link" href="/privacy">개인정보처리방침</a> · <a class="link" href="/en" lang="en">English · Overseas buyers</a>${S.youtube ? ` · <a class="link" href="${esc(S.youtube)}" target="_blank" rel="noopener">YouTube</a>` : ""}</div>`;
  }
})();

// 두 번째 가동 영상 띠: 화면에 들어오면 영상 재생 + 흑백 → 컬러
(() => {
  const band = document.getElementById("second-run"); if (!band) return;
  const v = band.querySelector("video");
  const on = () => {
    if (!v.src) { v.src = matchMedia("(max-width:700px)").matches ? v.dataset.srcM : v.dataset.src; }
    v.play().catch(() => {});
    setTimeout(() => band.classList.add("on"), 400);
  };
  if (!("IntersectionObserver" in window)) return on();
  const io = new IntersectionObserver((es) => { es.forEach((e) => { if (e.isIntersecting) { on(); } else { band.classList.remove("on"); v.pause(); } }); }, { threshold: 0.45 });
  io.observe(band);
})();

// 가안: 값의 갈림길 그림 — 화면에 들어오면 선이 그려짐
(() => {
  const f = document.querySelector(".vline"); if (!f) return;
  if (!("IntersectionObserver" in window)) return f.classList.add("on");
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { f.classList.add("on"); io.disconnect(); } }), { threshold: 0.5 });
  io.observe(f);
})();
