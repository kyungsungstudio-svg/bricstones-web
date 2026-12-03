(function () {
  const $ = (s) => document.querySelector(s), esc = window.esc;
  const won = (n) => Math.round(n).toLocaleString("ko-KR") + "원";

  // ── 시세판 ─────────────────────────────
  const DEFAULT = [
    { key: "lme_cu", label: "국제 구리", value: 12230, unit: "$/t", change: "+1.84%", dir: "up" },
    { key: "lme_al", label: "국제 알루미늄", value: 3184, unit: "$/t", change: "+1.12%", dir: "up" },
    { key: "lme_zn", label: "국제 아연", value: 3669, unit: "$/t", change: "+0.95%", dir: "up" },
    { key: "lme_ni", label: "국제 니켈", value: 15300, unit: "$/t", change: "-0.42%", dir: "down" },
    { key: "usdkrw", label: "원/달러 환율", value: 1334.4, unit: "원", change: "+0.28%", dir: "up" },
    { key: "base_rate", label: "한국은행 기준금리", value: 3.0, unit: "%", change: "동결", dir: "" }
  ];
  const fmt = (v, u) => (u === "%" ? v.toFixed(2) : Number(v).toLocaleString("ko-KR", { maximumFractionDigits: 1 }));
  const drawBoard = (items, asOf, live) => {
    $("#board").innerHTML = items.map((p) => `<div><div class="k">${esc(p.label)}</div><div class="v">${p.unit === "$/t" ? "$" : ""}${fmt(p.value, p.unit)}<span style="font-size:.45em;color:var(--muted);margin-left:4px">${p.unit === "$/t" ? "/t" : esc(p.unit)}</span></div><div class="c ${p.dir === "up" ? "up" : p.dir === "down" ? "down" : ""}" style="${p.dir ? "" : "color:var(--muted)"}">${p.dir === "up" ? "▲ " : p.dir === "down" ? "▼ " : ""}${esc(p.change || "")}</div></div>`).join("");
    $("#asof").textContent = live ? `기준 ${asOf}` : "예시 기준치 · 시세 연결 전";
  };
  drawBoard(DEFAULT, "", false);
  fetch("/api/prices").then((r) => r.json()).then((j) => { if (j.ok && j.items && j.items.length) drawBoard(j.items, j.asOf, true); }).catch(() => {});

  // ── 카테고리 ───────────────────────────
  const C = window.CATEGORIES || [];
  $("#cat").innerHTML = C.map((c, i) => `
    <div><button type="button" aria-expanded="false" aria-controls="cp${i}" data-i="${i}"><span class="n">${String(i + 1).padStart(2, "0")}</span><span class="t">${esc(c.name)}</span></button>
    <div class="panel" id="cp${i}" hidden><p class="lead" style="margin:0 0 14px">${esc(c.summary)}</p>
    <p class="small" style="margin:0 0 6px;font-weight:600">예시 매입가</p><table class="exq">${(c.examples || []).map((x) => `<tr><td>${esc(x[0])}</td><td>${esc(x[1])}</td></tr>`).join("")}</table>
    <p class="small" style="margin:8px 0 18px;opacity:.75">예시일 뿐이며 상태·수량·현장 여건에 따라 달라집니다. 정확한 금액은 사진 가견적으로 안내합니다.</p>
    <p class="small" style="margin:0;font-weight:600">값을 매길 때 보는 것</p><ul class="basis">${(c.basis || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
    <button class="btn" type="button" style="margin-top:18px" data-open-quote data-preset="[${esc(c.name)}] 매입 문의: ">이 카테고리로 견적 문의</button></div></div>`).join("");
  $("#cat").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-i]"); if (!b) return;
    const open = b.getAttribute("aria-expanded") === "true";
    document.querySelectorAll("#cat button[data-i]").forEach((x) => { x.setAttribute("aria-expanded", "false"); document.getElementById(x.getAttribute("aria-controls")).hidden = true; });
    if (!open) { b.setAttribute("aria-expanded", "true"); document.getElementById(b.getAttribute("aria-controls")).hidden = false; }
  });

  // ── 전·후 비교 ────────────────────────
  const ba = $("#ba"), rng = ba.querySelector("input");
  rng.addEventListener("input", () => { ba.querySelector(".after").style.clipPath = `inset(0 0 0 ${rng.value}%)`; ba.querySelector(".bar").style.left = rng.value + "%"; });

  // ── 진행 조회 ─────────────────────────
  const STEPS = ["신규", "연락", "방문", "계약", "완료"];
  $("#trackForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, out = $("#trackOut");
    out.innerHTML = `<p class="note" style="margin-top:16px">조회 중…</p>`;
    try {
      const r = await fetch(`/api/status?no=${encodeURIComponent(f.no.value.trim())}&phone=${encodeURIComponent(f.phone.value.trim())}`);
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error || "조회하지 못했습니다.");
      const d = j.data, at = STEPS.indexOf(d.status);
      out.innerHTML = `<div class="result" style="margin-top:20px"><b>${esc(d.name)}님 · ${esc(d.reqType)}</b><div class="note">접수 ${esc(d.createdAt)}</div>
        <div class="steps">${STEPS.map((s, i) => `<span class="${i <= at ? "on" : ""}">${s}</span>`).join("")}</div>
        <button class="btn dark" type="button" style="margin-top:18px" id="printBtn">접수 확인서 인쇄 · PDF 저장</button></div>`;
      $("#printBtn").addEventListener("click", () => {
        const p = $("#printQuote");
        p.hidden = false;
        p.innerHTML = `<h1 style="font-weight:400;letter-spacing:.2em">BRICSTONES</h1><h2 style="font-weight:400">가견적 접수 확인서</h2>
          <table style="border-collapse:collapse;font-size:14px;margin-top:16px">${[["접수번호", d.receiptNo], ["접수일", d.createdAt], ["업체/성함", d.name], ["문의 유형", d.reqType], ["현장", d.location || "-"], ["내용", d.detail], ["진행 상태", d.status]].map(([k, v]) => `<tr><td style="padding:8px 16px 8px 0;color:#555;vertical-align:top">${k}</td><td style="padding:8px 0;white-space:pre-line">${esc(v)}</td></tr>`).join("")}</table>
          <p style="margin-top:28px;font-size:13px;color:#555">정식 견적은 현장 확인 후 발행됩니다. 문의 ${esc(window.SITE.phone)} · ${esc(window.SITE.email)}</p>`;
        window.print(); setTimeout(() => (p.hidden = true), 500);
      });
    } catch (err) { out.innerHTML = `<p style="margin-top:16px;color:var(--down)">${esc(err.message)}</p>`; }
  });
})();
