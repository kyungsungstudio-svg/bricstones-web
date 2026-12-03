// 홈페이지 AI 상담창 (제미나이) — 대화는 이 창이 열려 있는 동안만 기억합니다.
(function () {
  const esc = window.esc || ((s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
  const box = document.createElement("section");
  box.className = "chat"; box.setAttribute("aria-label", "AI 상담");
  box.innerHTML = `
    <header><div><b>브릭스톤 AI 상담</b><small>중고기계 매입 · 공장 정리</small></div><button type="button" data-x aria-label="닫기">×</button></header>
    <div class="log" aria-live="polite"></div>
    <div class="chips">
      <button type="button">어떤 기계를 매입하나요?</button>
      <button type="button">견적은 어떻게 받나요?</button>
      <button type="button">기계 등록 보상이 있나요?</button>
      <button type="button" data-q>사진으로 견적 넣기</button>
    </div>
    <form><input name="t" autocomplete="off" maxlength="300" placeholder="기계명, 수량, 지역을 적어 주세요" aria-label="메시지"><button type="submit">보내기</button></form>
    <p class="foot">AI가 답하는 안내입니다. 가격은 사진과 명판을 본 뒤 담당자가 드립니다.</p>`;
  document.body.appendChild(box);
  const log = box.querySelector(".log"), form = box.querySelector("form"), input = form.t;
  const hist = [];
  const add = (role, text, cls) => { const d = document.createElement("div"); d.className = "m " + role + (cls ? " " + cls : ""); d.innerHTML = esc(text); log.appendChild(d); log.scrollTop = log.scrollHeight; return d; };
  add("bot", "안녕하세요, 브릭스톤입니다. 정리하실 기계나 생산라인이 있으신가요? 기계명·수량·지역을 알려 주시면 안내해 드립니다.");

  let busy = false;
  async function send(text) {
    text = String(text || "").trim(); if (!text || busy) return;
    busy = true; add("user", text); hist.push({ role: "user", text });
    const w = add("bot", "답변 준비 중…", "wait");
    try {
      const r = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: hist.slice(-6) }) });
      const j = await r.json();
      w.classList.remove("wait"); w.innerHTML = esc(j.reply || "잠시 후 다시 시도해 주세요.");
      if (j.ok) hist.push({ role: "bot", text: j.reply });
    } catch (_) { w.classList.remove("wait"); w.textContent = "연결이 원활하지 않습니다. '30초 견적'으로 남겨 주세요."; }
    busy = false;
  }
  form.addEventListener("submit", (e) => { e.preventDefault(); const t = input.value; input.value = ""; send(t); });
  box.querySelectorAll(".chips button").forEach((b) => b.addEventListener("click", () => {
    if (b.hasAttribute("data-q")) { close(); window.openQuote && window.openQuote(); } else send(b.textContent);
  }));
  const open = () => { box.classList.add("open"); setTimeout(() => input.focus(), 150); };
  const close = () => box.classList.remove("open");
  box.querySelector("[data-x]").addEventListener("click", close);
  document.addEventListener("click", (e) => { if (e.target.closest("[data-open-chat]")) { e.preventDefault(); box.classList.contains("open") ? close() : open(); } });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
})();
