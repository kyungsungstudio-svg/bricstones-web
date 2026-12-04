// 현장 실사 화면 — 비율·공식 없음. 계산은 서버(/api/field)가 합니다.
(() => {
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const won = (v) => (v == null ? "-" : Number(v) >= 10000 ? (v / 10000).toFixed(2).replace(/\.?0+$/, "") + "억" : Number(v).toLocaleString() + "만") + "원";
  const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  let META = null, S = null, ITEMS = [], cur = -1, readMode = true, busy = 0;
  const LS = "bs_field_draft";

  async function api(a, data, opt = {}) {
    const r = await fetch("/api/" + (opt.admin ? "admin" : "field") + "?a=" + a + (opt.q || ""), data ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) } : {});
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && a !== "login") { show("login"); throw new Error("login"); }
    if (!r.ok || j.ok === false) throw new Error(j.error || "오류 " + r.status);
    return j;
  }
  function show(v) {
    ["login", "vList", "vSurvey", "vItem"].forEach((id) => ($("#" + id).hidden = id !== v));
    $("#dockS").hidden = v !== "vSurvey"; $("#dockI").hidden = v !== "vItem"; $("#toList").hidden = v === "login" || v === "vList";
    scrollTo(0, 0);
  }
  const keep = () => { try { localStorage.setItem(LS, JSON.stringify({ S, ITEMS: ITEMS.map(({ _local, ...x }) => x) })); } catch {} };

  // ---------- 시작 ----------
  async function start() {
    try {
      META = await api("kinds");
      const w = [];
      if (!META.ai) w.push("사진 자동 읽기가 꺼져 있습니다 (GEMINI_API_KEY 미설정). 사진 보관과 직접 입력은 됩니다.");
      if (!META.db) w.push("저장소가 연결되지 않아 이 기기에만 임시 저장됩니다.");
      $("#warn").textContent = w.join(" ");
      fillSelects(); show("vList"); loadList();
    } catch (e) { if (e.message !== "login") { show("login"); $("#lerr").textContent = e.message; } }
  }
  $("#lf").addEventListener("submit", async (e) => {
    e.preventDefault();
    try { await api("login", { password: e.target.pw.value }, { admin: true }); e.target.reset(); start(); } catch (err) { $("#lerr").textContent = err.message; }
  });

  function fillSelects() {
    const groups = {};
    META.kinds.forEach((k) => (groups[k.g] = groups[k.g] || []).push(k));
    $("#kind").innerHTML = Object.entries(groups).map(([g, ks]) => `<optgroup label="${esc(g)} 설비">${ks.map((k) => `<option value="${k.k}">${esc(k.n)}</option>`).join("")}</optgroup>`).join("");
    $("[data-i=maker_grade]").innerHTML = META.makers.map((m) => `<option ${m === "2등급" ? "selected" : ""}>${m}</option>`).join("");
    $("[data-i=grade]").innerHTML = META.grades.map((m) => `<option ${m === "좋음" ? "selected" : ""}>${m}</option>`).join("");
    $("[data-i=removal]").innerHTML = META.removal.map((m) => `<option ${m === "보통" ? "selected" : ""}>${m}</option>`).join("");
  }

  // ---------- 현장 목록 ----------
  async function loadList() {
    const box = $("#sList");
    let html = "";
    try { const d = JSON.parse(localStorage.getItem(LS) || "null"); if (d && d.S && !d.S.id) html += `<div class="card li" data-draft="1"><div><div class="n">${esc(d.S.client || "이름 없는 현장")} <span class="tag ai">임시 저장</span></div><div class="muted">${d.ITEMS.length}대</div></div><div class="v">이어서</div></div>`; } catch {}
    if (META.db) {
      try {
        const { rows } = await api("list");
        html += rows.map((r) => `<div class="card li" data-id="${r.id}"><div><div class="n">${esc(r.client || "이름 없는 현장")}</div><div class="muted">${esc(r.survey_date || "")} · ${esc(r.inspector || "")} · ${(r.totals || {}).count || 0}대 ${(r.totals || {}).unsubmitted ? `<span class="tag warn">기록 미제출 ${(r.totals || {}).unsubmitted}</span>` : ""}</div></div><div class="v">${won((r.totals || {}).nolv)}<div class="muted">순청산</div></div></div>`).join("");
      } catch (e) { if (e.message !== "login") html += `<p class="err">${esc(e.message)}</p>`; }
    }
    box.innerHTML = html || `<p class="muted">아직 실사가 없습니다. ‘+ 새 실사’로 시작하세요.</p>`;
  }
  $("#sList").addEventListener("click", async (e) => {
    const c = e.target.closest(".li"); if (!c) return;
    if (c.dataset.draft) { const d = JSON.parse(localStorage.getItem(LS)); S = d.S; ITEMS = d.ITEMS; return openSurvey(); }
    try { const j = await api("get", null, { q: "&id=" + c.dataset.id }); S = j.survey; ITEMS = S.items || []; PHOTO_URLS = j.photos || {}; openSurvey(); } catch (err) { alert(err.message); }
  });
  let PHOTO_URLS = {};
  $("#newS").onclick = () => { S = { survey_date: today(), base_date: today(), purpose: "매입 검토" }; ITEMS = []; PHOTO_URLS = {}; openSurvey(); };
  $("#toList").onclick = () => { if (!$("#vItem").hidden) { readItem(); keep(); openSurvey(); } else { show("vList"); loadList(); } };

  // ---------- 현장 화면 ----------
  function openSurvey() {
    $$("[data-s]").forEach((el) => (el.value = S[el.dataset.s] || ""));
    if (!S.purpose) $("[data-s=purpose]").value = "매입 검토";
    drawItems(); show("vSurvey");
  }
  $$("[data-s]").forEach((el) => el.addEventListener("input", () => { S[el.dataset.s] = el.value; keep(); }));
  function drawItems() {
    $("#cnt").textContent = ITEMS.length ? ITEMS.length + "대" : "";
    $("#iList").innerHTML = ITEMS.map((it, i) => {
      const r = it.result || {};
      const tags = [];
      if (r.record === "미제출" || r.record === "조작 의심") tags.push(`<span class="tag warn">기록 ${r.record}</span>`);
      if (r.record === "제출") tags.push(`<span class="tag ok">기록 제출</span>`);
      if (!it.plate_ok) tags.push(`<span class="tag">명판 미확인</span>`);
      if (!it.new_price) tags.push(`<span class="tag warn">신품가 없음</span>`);
      return `<div class="card li" data-i="${i}"><div><div class="n">${i + 1}. ${esc(it.kind_name || "기기")} ${it.qty > 1 ? "×" + esc(it.qty) : ""}</div><div class="muted">${esc([it.maker, it.model, it.year].filter(Boolean).join(" · "))} · 사진 ${Math.max((it.photos || []).length, (it._local || []).length)}장</div><div>${tags.join("")}</div></div><div class="v">${r.fmv != null ? won(r.fmv) : "-"}<div class="muted">${r.grade_used || ""}</div></div></div>`;
    }).join("");
    drawTotals();
  }
  function drawTotals() {
    const done = ITEMS.filter((x) => x.result);
    if (!done.length) return ($("#tot").hidden = true);
    const s = (k) => done.reduce((a, x) => a + (x.result[k] || 0), 0);
    const un = done.filter((x) => ["미제출", "조작 의심"].includes(x.result.record)).length;
    $("#tot").hidden = false;
    $("#tot").innerHTML = `<div class="muted" style="color:#aaa">순청산 가치 (반출비 차감)</div><div class="big">${won(s("nolv"))}</div>
      <table><tr><td>시장가</td><td>${won(s("fmv"))}</td></tr><tr><td>정상 청산</td><td>${won(s("olv"))}</td></tr><tr><td>급매</td><td>${won(s("flv"))}</td></tr><tr><td>고철로만 팔 때</td><td>${won(s("scrap"))}</td></tr></table>
      ${un ? `<div style="margin-top:8px"><span class="tag">사용 기록 미제출·의심 ${un}대 — 제출되면 다시 평가</span></div>` : ""}`;
  }
  $("#iList").addEventListener("click", (e) => { const c = e.target.closest(".li"); if (c) openItem(+c.dataset.i); });
  $("#addI").onclick = () => { ITEMS.push({ kind: "etc", qty: "1", maker_grade: "2등급", grade: "좋음", removal: "보통", running: "가동", checks: [], photos: [], reads: [], ai: {} }); openItem(ITEMS.length - 1); };

  $("#saveS").onclick = async () => {
    const b = $("#saveS"); b.disabled = true; b.textContent = "저장 중…";
    try {
      if (!META.db) { const j = await api("calc", { items: ITEMS }); ITEMS = j.items; keep(); drawItems(); b.textContent = "이 기기에 임시 저장됨"; return; }
      const j = await api("save", { survey: S, items: ITEMS });
      S = j.survey; ITEMS = j.items; try { localStorage.removeItem(LS); } catch {}
      drawItems(); b.textContent = "저장됨 ✓";
    } catch (e) { if (e.message !== "login") { keep(); alert("저장 실패: " + e.message + "\n이 기기에 임시 저장해 두었습니다."); } b.textContent = "저장"; }
    finally { b.disabled = false; setTimeout(() => (b.textContent = "저장"), 1800); }
  };
  $("#csv").onclick = () => { if (!S.id) return alert("먼저 저장하세요."); location.href = "/api/field?a=csv&id=" + S.id; };
  $("#delS").onclick = async () => {
    if (!confirm("이 실사를 지울까요?")) return;
    if (S.id) { try { await api("delete", { id: S.id }); } catch (e) { return alert(e.message); } } else { try { localStorage.removeItem(LS); } catch {} }
    show("vList"); loadList();
  };

  // ---------- 기기 화면 ----------
  const kindOf = (k) => META.kinds.find((x) => x.k === k) || META.kinds[META.kinds.length - 1];
  function openItem(i) {
    cur = i; const it = ITEMS[i]; it.ai = it.ai || {};
    $$("[data-i]").forEach((el) => {
      const k = el.dataset.i, v = it[k];
      if (el.type === "checkbox") el.checked = !!v; else if (v != null && v !== "") el.value = v; else if (el.tagName === "SELECT") el.selectedIndex = 0; else el.value = k === "qty" ? "1" : "";
      el.classList.toggle("ai", !!it.ai[k]);
    });
    $("#kind").value = it.kind || "etc";
    drawKind(); drawShots(); drawRes(); $("#prog").textContent = ""; show("vItem");
  }
  function readItem() {
    const it = ITEMS[cur]; if (!it) return;
    $$("[data-i]").forEach((el) => (it[el.dataset.i] = el.type === "checkbox" ? el.checked : el.value.trim()));
    it.kind_name = kindOf(it.kind).n;
    it.checks = $$("#checks .seg").map((s) => ($(".on", s) || {}).dataset?.v || "unk");
  }
  function drawKind() {
    const it = ITEMS[cur], kd = kindOf($("#kind").value);
    $("#ctr").textContent = kd.ctr ? "· 찍을 화면: " + kd.ctr : "· 기록 장치 없는 기종 (실측으로 판단)";
    $("#blRow").hidden = !/백래시/.test(kd.ctr);
    if (it.kind !== kd.k) { it.kind = kd.k; it.checks = []; }
    $("#checks").innerHTML = kd.checks.map((c, j) => {
      const v = it.checks[j] || "unk";
      return `<div class="chk"><span>${esc(c)}</span><div class="seg">${[["ok", "확인"], ["unk", "미확인"], ["bad", "불량"]].map(([x, l]) => `<button type="button" data-v="${x}" class="${v === x ? "on" : ""}">${l}</button>`).join("")}</div></div>`;
    }).join("");
  }
  $("#kind").addEventListener("change", () => { readItem(); drawKind(); });
  $("#checks").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; $$("button", b.parentNode).forEach((x) => x.classList.toggle("on", x === b)); });
  $$("[data-i]").forEach((el) => el.addEventListener("input", () => { el.classList.remove("ai"); const it = ITEMS[cur]; if (it && it.ai) delete it.ai[el.dataset.i]; }));

  function drawShots() {
    const it = ITEMS[cur];
    $("#shots").innerHTML = (it._local || []).concat((it.photos || []).filter((p) => !(it._local || []).some((l) => l.path === p)).map((p) => ({ path: p, url: PHOTO_URLS[p] })))
      .map((s) => `<div>${s.url ? `<img src="${esc(s.url)}" alt="">` : ""}<span>${esc(s.label || "사진")}</span></div>`).join("");
  }

  // 사진 줄이기 (긴 변 1600px, JPEG)
  function shrink(file) {
    return new Promise((ok, no) => {
      const img = new Image(), u = URL.createObjectURL(file);
      img.onload = () => {
        const m = 1600, sc = Math.min(1, m / Math.max(img.width, img.height));
        const c = document.createElement("canvas"); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        ok(c.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => no(new Error("사진을 열 수 없습니다")); img.src = u;
    });
  }
  const FIELD_MAP = { maker: "maker", model: "model", serial: "serial", year: "year", spec: "spec", power_h: "power_h", active_h: "active_h", count: "count" };
  function apply(read) {
    const it = ITEMS[cur], set = (k, v) => {
      if (v == null || v === "" || (typeof v === "number" && !isFinite(v))) return;
      const el = $(`[data-i=${k}]`); if (el.value && !it.ai[k]) return; // 사람이 쓴 값은 덮지 않음
      el.value = v; el.classList.add("ai"); it.ai[k] = true;
    };
    Object.entries(FIELD_MAP).forEach(([src, k]) => set(k, read[src]));
    if (read.backlash) { set("bx", read.backlash.x); set("by", read.backlash.y); set("bz", read.backlash.z); }
    if (read.type === "명판") { $("[data-i=plate_ok]").checked = true; }
    if (read.kind_hint && $("#kind").value === "etc") {
      const h = String(read.kind_hint).replace(/\s/g, "");
      const hit = META.kinds.find((k) => h.includes(k.n.replace(/\s|\(.*\)/g, "")) || k.n.replace(/\s|\(.*\)/g, "").includes(h));
      if (hit) { readItem(); $("#kind").value = hit.k; drawKind(); }
    }
  }
  $("#noRead").onclick = () => { readMode = false; $("#ph").click(); };
  $("label.btn.am").addEventListener("click", () => (readMode = true));
  $("#ph").addEventListener("change", async (e) => {
    const files = [...e.target.files]; e.target.value = ""; if (!files.length) return;
    const it = ITEMS[cur]; it._local = it._local || []; it.photos = it.photos || []; it.reads = it.reads || [];
    const doRead = readMode && META.ai; readMode = true;
    for (const [n, f] of files.entries()) {
      busy++; $("#prog").textContent = `${n + 1}/${files.length} ${doRead ? "읽는 중…" : "올리는 중…"}`;
      try {
        const data = await shrink(f);
        const j = await api("read", { image: data, survey: S.id || "draft", read: doRead });
        const rd = j.read || {};
        const shot = { path: j.path, url: data, label: rd.type || (doRead ? "읽기 실패" : "보관") };
        it._local.push(shot); if (j.path) it.photos.push(j.path);
        if (doRead && !rd.error) { it.reads.push({ type: rd.type, note: rd.note, path: j.path }); apply(rd); }
        else if (rd.error) $("#prog").textContent = rd.error;
        drawShots();
      } catch (err) { if (err.message !== "login") $("#prog").textContent = "실패: " + err.message; }
      finally { busy--; }
    }
    if (!/실패|설정/.test($("#prog").textContent)) $("#prog").textContent = doRead ? "읽기 완료 — 노란 칸을 확인하세요." : "보관 완료";
    readItem(); keep();
  });

  async function calc() {
    readItem();
    const it = ITEMS[cur];
    const j = await api("calc", { items: [it] });
    it.result = j.items[0].result; drawRes(); keep();
  }
  function drawRes() {
    const r = ITEMS[cur].result; if (!r) return ($("#iRes").hidden = true);
    $("#iRes").hidden = false;
    $("#iRes").innerHTML = `<div class="muted" style="color:#aaa">시장가 (적용 등급: ${esc(r.grade_used)} · 사용 기록: ${esc(r.record)})</div><div class="big">${won(r.fmv)}</div>
      <table><tr><td>정상 청산</td><td>${won(r.olv)}</td></tr><tr><td>급매</td><td>${won(r.flv)}</td></tr><tr><td>순청산 (반출비 차감)</td><td>${won(r.nolv)}</td></tr><tr><td>고철 하한</td><td>${won(r.scrap)}</td></tr><tr><td>연식</td><td>${r.age == null ? "미확인" : r.age + "년"}</td></tr></table>
      ${(r.flags || []).map((f) => `<span class="tag">${esc(f)}</span>`).join("")}`;
  }
  $("#calcI").onclick = () => calc().catch((e) => e.message !== "login" && alert(e.message));
  $("#doneI").onclick = async () => {
    if (busy) return alert("사진 처리 중입니다. 잠시만요.");
    try { await calc(); } catch (e) { if (e.message === "login") return; }
    openSurvey();
  };
  $("#delI").onclick = () => { if (!confirm("이 기기를 뺄까요?")) return; ITEMS.splice(cur, 1); keep(); openSurvey(); };

  start();
})();
