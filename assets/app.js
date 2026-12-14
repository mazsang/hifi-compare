/* 이어폰 랩 — FR 비교 프로토타입
   데이터: AutoEq (MIT) 실제 측정값, data/models.json / data/target.json */
(() => {
  "use strict";

  /* ---------------- bands ---------------- */
  const BANDS = [
    { key: "sub", name: "극저음", lo: 20, hi: 60, note: "웅장함·영화 효과음" },
    { key: "bass", name: "저음", lo: 60, hi: 250, note: "베이스·킥드럼" },
    { key: "mid", name: "중역·보컬", lo: 250, hi: 2000, note: "목소리·기타" },
    { key: "presence", name: "선명도", lo: 2000, hi: 6000, note: "치찰음·발음" },
    { key: "air", name: "초고역", lo: 6000, hi: 16000, note: "공기감·심벌" },
  ];

  const PRESETS = [
    { label: "입문 갓성비 대결", a: "moondrop-chu-2", b: "7hz-salnotes-zero" },
    { label: "인기 TWS 대결", a: "airpods-pro-2", b: "galaxy-buds2-pro" },
    { label: "하만 타겟 정면승부", a: "truthear-zero-red", b: "truthear-hexa" },
    { label: "소니 vs 애플", a: "wf-1000xm5", b: "airpods-pro-2" },
    { label: "저음 러버 vs 모니터", a: "shure-se215", b: "etymotic-er2xr" },
    { label: "따뜻함 vs 깔끔함", a: "final-e3000", b: "sennheiser-ie-200" },
    { label: "DUNU vs Moondrop", a: "dunu-kima", b: "moondrop-blessing-3" },
  ];

  const state = {
    a: "airpods-pro-2",
    b: "galaxy-buds2-pro",
    norm: "1k",
    target: true,
    hover: null,
  };

  let DATA = null;   // {grid, models}
  let TARGET = null; // {grid, curve}
  let byId = new Map();

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const MINUS = "\u2212";

  function fmtDb(v, digits = 1) {
    if (!isFinite(v)) return "—";
    const s = Math.abs(v).toFixed(digits);
    return (v < 0 ? MINUS : v > 0 ? "+" : "") + s;
  }
  function fmtFreq(f) {
    if (f < 1000) return `${f < 100 ? f.toFixed(1) : Math.round(f)} Hz`;
    const k = f / 1000;
    return `${k < 10 ? k.toFixed(2).replace(/0$/, "") : k.toFixed(1)} kHz`;
  }
  function fmtXAxis(f) {
    if (f < 1000) return String(f);
    return `${f / 1000}k`;
  }

  /* 한국어 조사 처리: 제품명 끝 글자에 받침이 있는지로 은/는, 이/가를 고른다 */
  const DIGIT_BATCHIM = { 0: true, 1: true, 2: false, 3: true, 4: false, 5: false, 6: true, 7: true, 8: true, 9: false };
  const LETTER_BATCHIM = {
    A: false, B: false, C: false, D: false, E: false, F: true, G: false, H: false, I: false,
    J: false, K: false, L: true, M: true, N: true, O: false, P: false, Q: false, R: true,
    S: false, T: false, U: false, V: false, W: false, X: false, Y: false, Z: false,
  };
  function hasBatchim(word) {
    const ch = String(word).trim().slice(-1);
    if (/[0-9]/.test(ch)) return DIGIT_BATCHIM[ch];
    if (/[A-Za-z]/.test(ch)) return LETTER_BATCHIM[ch.toUpperCase()] !== false;
    const code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
    return true;
  }
  const josa = (w, withB, withoutB) => String(w) + (hasBatchim(w) ? withB : withoutB);

  /* ---------------- curve math ---------------- */
  function indexAt(f, grid) {
    // nearest index on the log grid
    const lf = Math.log10(f);
    let lo = 0, hi = grid.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (Math.log10(grid[mid]) < lf) lo = mid; else hi = mid;
    }
    return Math.abs(Math.log10(grid[lo]) - lf) <= Math.abs(Math.log10(grid[hi]) - lf) ? lo : hi;
  }
  function valueAt(curve, f) {
    return curve[indexAt(f, DATA.grid)];
  }
  function bandAvg(curve, lo, hi) {
    let s = 0, n = 0;
    for (let i = 0; i < DATA.grid.length; i++) {
      const f = DATA.grid[i];
      if (f >= lo && f < hi) { s += curve[i]; n++; }
      if (f >= hi) break;
    }
    return n ? s / n : 0;
  }
  function normOffset(curve) {
    if (state.norm === "1k") return valueAt(curve, 1000);
    if (state.norm === "mid") return bandAvg(curve, 200, 2000);
    return 0;
  }
  function shifted(curve) {
    if (state.norm === "diff") return curve.map((v, i) => v - TARGET.curve[i]);
    const o = normOffset(curve);
    return curve.map((v) => v - o);
  }

  /* ---------------- model helpers ---------------- */
  function model(id) { return byId.get(id) || DATA.models[0]; }
  const MODEL_A = () => model(state.a);
  const MODEL_B = () => model(state.b);

  function bandStats(ma, mb) {
    const ca = shifted(ma.curve), cb = shifted(mb.curve);
    return BANDS.map((b) => {
      const va = bandAvg(ca, b.lo, b.hi);
      const vb = bandAvg(cb, b.lo, b.hi);
      return { ...b, a: va, b: vb, d: va - vb };
    });
  }

  function targetRel(m) {
    const c = m.curve;
    return BANDS.map((b) => bandAvg(c, b.lo, b.hi) - bandAvg(TARGET.curve, b.lo, b.hi));
  }

  /* ---------------- product photos ---------------- */
  const photoSrc = (m) => `assets/products/${m.id}.webp`;
  const PLACEHOLDER =
    "data:image/svg+xml," + encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 240 180'><rect width='240' height='180' fill='#f7f8fa'/><path d='M92 118c0 12-8 22-20 22s-20-10-20-22 8-22 20-22 20 10 20 22zm0-38v38' fill='none' stroke='#c9ced6' stroke-width='7' stroke-linecap='round'/><path d='M172 118c0 12-8 22-20 22s-20-10-20-22 8-22 20-22 20 10 20 22zm0-38v38' fill='none' stroke='#c9ced6' stroke-width='7' stroke-linecap='round'/></svg>`
    );
  function paintPhoto(img, m) {
    img.onerror = () => { img.onerror = null; img.src = PLACEHOLDER; };
    img.src = photoSrc(m);
    img.alt = `${m.brand} ${m.name} 제품 사진`;
  }

  /* ---------------- model sheet (A/B 선택) ---------------- */
  const sheet = $("#pickerSheet");
  const sheetGrid = $("#modelGrid");
  const sheetSearch = $("#modelSearch");
  const sheetCount = $("#sheetCount");
  const sheetTitle = $("#sheetTitle");
  const sheetBadge = $("#sheetBadge");
  let sheetSlot = "a";
  let sheetType = "all";
  let sheetFocus = -1;
  let lastFocus = null;

  function sheetItems() {
    const q = sheetSearch.value.trim().toLowerCase();
    return DATA.models.filter((m) => {
      if (sheetType !== "all" && m.group !== sheetType) return false;
      if (!q) return true;
      return `${m.brand} ${m.name} ${m.group} ${m.priceBand} ${m.tags.join(" ")} ${m.autoeqName}`.toLowerCase().includes(q);
    });
  }

  function renderSheet() {
    const items = sheetItems();
    const current = state[sheetSlot];
    sheetCount.textContent = items.length === DATA.models.length
      ? `${items.length}개 모델 · 유형으로 걸러 보세요`
      : `${items.length}개 모델 찾음`;
    sheetGrid.innerHTML = items.length
      ? items.map((m, i) => `
        <button class="model-opt ${m.id === current ? "selected" : ""} ${i === sheetFocus ? "focused" : ""}"
                type="button" role="option" aria-selected="${m.id === current}" data-id="${m.id}" data-slot="${sheetSlot}">
          <span class="model-photo"><img src="${photoSrc(m)}" alt="" loading="lazy" width="720" height="540"></span>
          <span class="model-main">
            <span class="model-name">${m.name}</span>
            <span class="model-sub">${m.brand} · ${m.group} · ${m.priceBand}</span>
          </span>
          <svg class="model-check" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>`).join("")
      : `<div class="sheet-empty">검색 결과가 없어요. 브랜드명(예: 트루디어, 무드롭)이나 유형을 다시 골라 보세요.</div>`;
    $$(".model-opt", sheetGrid).forEach((el) => {
      el.querySelector("img").onerror = function () { this.onerror = null; this.src = PLACEHOLDER; };
      el.addEventListener("click", () => chooseModel(el.dataset.id));
    });
  }

  function syncTypeFilter() {
    $$("#typeFilter button").forEach((b) => {
      const on = b.dataset.type === sheetType;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
  }

  function openSheet(slot) {
    sheetSlot = slot;
    lastFocus = document.activeElement;
    sheetBadge.className = `slot-badge ${slot}`;
    sheetBadge.textContent = slot.toUpperCase();
    sheetTitle.textContent = `이어폰 ${slot.toUpperCase()} 선택`;
    sheetSearch.value = "";
    sheetType = "all";
    sheetFocus = -1;
    syncTypeFilter();
    renderSheet();
    sheet.hidden = false;
    document.body.style.overflow = "hidden";
    $(`#trigger${slot.toUpperCase()}`).setAttribute("aria-expanded", "true");
    setTimeout(() => sheetSearch.focus({ preventScroll: true }), 30);
  }

  function closeSheet() {
    sheet.hidden = true;
    document.body.style.overflow = "";
    ["#triggerA", "#triggerB"].forEach((s) => $(s).setAttribute("aria-expanded", "false"));
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  function chooseModel(id) {
    if (!byId.has(id)) return;
    state[sheetSlot] = id;
    closeSheet();
    renderAll();
    updateHash();
  }

  function moveSheetFocus(delta) {
    const opts = $$(".model-opt", sheetGrid);
    if (!opts.length) return;
    sheetFocus = clamp(sheetFocus + delta, 0, opts.length - 1);
    opts.forEach((o, i) => o.classList.toggle("focused", i === sheetFocus));
    opts[sheetFocus].scrollIntoView({ block: "nearest" });
  }

  function initSheet() {
    ["a", "b"].forEach((slot) => {
      $(`#trigger${slot.toUpperCase()}`).addEventListener("click", () => openSheet(slot));
    });
    $("#sheetClose").addEventListener("click", closeSheet);
    $$("[data-close]", sheet).forEach((el) => el.addEventListener("click", closeSheet));
    sheetSearch.addEventListener("input", () => { sheetFocus = -1; renderSheet(); });
    sheetSearch.addEventListener("keydown", (e) => {
      const opts = $$(".model-opt", sheetGrid);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        moveSheetFocus(e.key === "ArrowDown" ? 1 : -1);
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (opts[sheetFocus]) chooseModel(opts[sheetFocus].dataset.id);
        else if (opts.length === 1) chooseModel(opts[0].dataset.id);
      }
    });
    $$("#typeFilter button").forEach((btn) => {
      btn.addEventListener("click", () => {
        sheetType = btn.dataset.type;
        sheetFocus = -1;
        syncTypeFilter();
        renderSheet();
        sheetSearch.focus({ preventScroll: true });
      });
    });
    document.addEventListener("keydown", (e) => {
      if (sheet.hidden) return;
      if (e.key === "Escape") { closeSheet(); return; }
      if (e.key === "Tab") {
        // 포커스를 시트 안에 가둔다
        const nodes = $$("button, input, [href]", sheet).filter((n) => !n.disabled && n.offsetParent !== null);
        if (!nodes.length) return;
        const first = nodes[0], last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  /* ---------------- render: pickers ---------------- */
  function renderPickers() {
    ["a", "b"].forEach((slot) => {
      const root = $(`.pick[data-slot="${slot}"]`);
      const m = slot === "a" ? MODEL_A() : MODEL_B();
      paintPhoto($(".pick-img", root), m);
      $(".select-brand", root).textContent = m.brand;
      $(".select-name", root).textContent = m.name;
      $(".pick-meta", root).innerHTML =
        `<span>${m.group}</span><span class="sep">|</span>` +
        `<span>${m.priceBand} <span class="muted">(참고)</span></span>` +
        `<span class="sep meta-measure">|</span>` +
        `<span class="meta-measure">측정 ${m.source} · ${m.rig}</span>`;
      $(".pick-tags", root).innerHTML = m.tags.map((t) => `<span class="tag">${t}</span>`).join("");
      $(".pick-card", root).setAttribute("aria-label", `${slot.toUpperCase()} 이어폰 바꾸기 — 지금은 ${m.brand} ${m.name}`);
    });
    $("#legendA").textContent = MODEL_A().name;
    $("#legendB").textContent = MODEL_B().name;

    const active = PRESETS.find((p) => p.a === state.a && p.b === state.b);
    $$(".preset").forEach((el) => el.classList.toggle("active", !!active && el.dataset.label === active.label));
  }

  function setModel(slot, id) {
    if (!byId.has(id)) return;
    state[slot] = id;
    renderAll();
    updateHash();
  }

  /* ---------------- chart ---------------- */
  const canvas = $("#chart");
  const ctx = canvas.getContext("2d");
  const wrap = $("#chartWrap");
  const tooltip = $("#tooltip");
  let geo = { l: 0, r: 0, t: 0, b: 0, w: 0, h: 0, yMin: -20, yMax: 20, cssW: 0, cssH: 0 };

  const X_MIN = 20, X_MAX = 20000, LMIN = Math.log10(X_MIN), LRANGE = Math.log10(X_MAX) - Math.log10(X_MIN);

  function xOf(f) { return geo.l + ((Math.log10(f) - LMIN) / LRANGE) * geo.w; }
  function fOf(x) { return Math.pow(10, LMIN + ((x - geo.l) / geo.w) * LRANGE); }
  function yOf(v) { return geo.t + ((geo.yMax - v) / (geo.yMax - geo.yMin)) * geo.h; }

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cs = getComputedStyle(canvas);
    const cssH = parseFloat(cs.height) || 400;
    const cssW = canvas.clientWidth || wrap.clientWidth;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    geo.cssW = cssW; geo.cssH = cssH;
    geo.l = cssW < 520 ? 34 : 46;
    geo.r = cssW < 520 ? 12 : 18;
    geo.t = 34;
    geo.b = 30;
    geo.w = cssW - geo.l - geo.r;
    geo.h = cssH - geo.t - geo.b;
  }

  function computeRange() {
    const ca = shifted(MODEL_A().curve), cb = shifted(MODEL_B().curve);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < ca.length; i++) {
      lo = Math.min(lo, ca[i], cb[i]);
      hi = Math.max(hi, ca[i], cb[i]);
    }
    if (state.target) {
      const t = shifted(TARGET.curve);
      for (let i = 0; i < t.length; i++) { lo = Math.min(lo, t[i]); hi = Math.max(hi, t[i]); }
    }
    lo -= 3; hi += 3;
    const span = Math.max(30, hi - lo);
    const mid = (lo + hi) / 2;
    geo.yMin = Math.round((mid - span / 2) / 5) * 5;
    geo.yMax = geo.yMin + Math.round(span / 5) * 5;
    if (geo.yMax - geo.yMin < 30) geo.yMax = geo.yMin + 30;
  }

  function drawBandRegions() {
    const regions = [
      { lo: 20, hi: 250, label: "저음", color: cssVar("--band-bass") },
      { lo: 250, hi: 4000, label: "중역·보컬", color: cssVar("--band-mid") },
      { lo: 4000, hi: 20000, label: "고음", color: cssVar("--band-high") },
    ];
    ctx.save();
    regions.forEach((r) => {
      const x0 = xOf(r.lo), x1 = xOf(r.hi);
      ctx.fillStyle = r.color;
      ctx.globalAlpha = 0.045;
      ctx.fillRect(x0, geo.t, x1 - x0, geo.h);
      ctx.globalAlpha = 1;
    });
    // separators
    ctx.strokeStyle = cssVar("--line");
    ctx.setLineDash([3, 4]);
    ctx.lineWidth = 1;
    [250, 4000].forEach((f) => {
      ctx.beginPath();
      ctx.moveTo(xOf(f), geo.t);
      ctx.lineTo(xOf(f), geo.t + geo.h);
      ctx.stroke();
    });
    ctx.setLineDash([]);
    // labels
    ctx.font = "600 10.5px 'Pretendard Variable', Pretendard, system-ui, sans-serif";
    ctx.textBaseline = "middle";
    regions.forEach((r) => {
      const x0 = xOf(r.lo), x1 = xOf(r.hi);
      if (x1 - x0 < 56) return;
      ctx.fillStyle = r.color;
      ctx.globalAlpha = 0.9;
      ctx.textAlign = "left";
      ctx.fillText(r.label, x0 + 8, geo.t - 15);
      ctx.globalAlpha = 0.55;
      const w = ctx.measureText(r.label).width;
      ctx.font = "500 9.5px 'Pretendard Variable', Pretendard, system-ui, sans-serif";
      ctx.fillText(r.hi >= 20000 ? "4k–20k" : r.lo < 30 ? "20–250" : "250–4k", x0 + 8 + w + 5, geo.t - 15);
      ctx.font = "600 10.5px 'Pretendard Variable', Pretendard, system-ui, sans-serif";
      ctx.globalAlpha = 1;
    });
    ctx.restore();
  }

  function drawGrid() {
    const line = cssVar("--line");
    const muted = cssVar("--muted");
    ctx.save();
    ctx.strokeStyle = line;
    ctx.lineWidth = 1;
    ctx.font = "500 10px ui-monospace, 'SF Mono', Menlo, monospace";
    ctx.fillStyle = muted;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";

    const ticks = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
    ticks.forEach((f) => {
      const x = Math.round(xOf(f)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, geo.t);
      ctx.lineTo(x, geo.t + geo.h);
      ctx.stroke();
      ctx.fillText(fmtXAxis(f), x, geo.t + geo.h + 8);
    });
    // minor
    ctx.globalAlpha = 0.45;
    [30, 70, 300, 700, 3000, 7000].forEach((f) => {
      const x = Math.round(xOf(f)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, geo.t);
      ctx.lineTo(x, geo.t + geo.h);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;

    // y ticks
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    const step = geo.yMax - geo.yMin > 44 ? 10 : 5;
    for (let v = Math.ceil(geo.yMin / step) * step; v <= geo.yMax; v += step) {
      const y = Math.round(yOf(v)) + 0.5;
      ctx.globalAlpha = v === 0 ? 1 : 0.5;
      ctx.strokeStyle = v === 0 ? cssVar("--line-strong") : line;
      ctx.beginPath();
      ctx.moveTo(geo.l, y);
      ctx.lineTo(geo.l + geo.w, y);
      ctx.stroke();
      ctx.fillStyle = muted;
      ctx.globalAlpha = 1;
      ctx.fillText(`${v > 0 ? "+" : v < 0 ? MINUS : ""}${Math.abs(v)}`, geo.l - 7, y);
    }
    ctx.textAlign = "left";
    ctx.fillStyle = muted;
    ctx.fillText("dB", 4, geo.t - 15);
    ctx.restore();
  }

  function drawCurve(curve, color, glow) {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < DATA.grid.length; i++) {
      const x = xOf(DATA.grid[i]);
      const y = yOf(curve[i]);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if (glow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 14;
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = color;
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.1;
    ctx.stroke();
    ctx.restore();
  }

  function drawTarget() {
    const t = shifted(TARGET.curve);
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < DATA.grid.length; i++) {
      const x = xOf(DATA.grid[i]);
      const y = yOf(t[i]);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.strokeStyle = cssVar("--target");
    ctx.globalAlpha = 0.75;
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function drawHover() {
    if (state.hover == null) return;
    const i = state.hover;
    const f = DATA.grid[i];
    const ca = shifted(MODEL_A().curve), cb = shifted(MODEL_B().curve);
    const x = xOf(f);
    const colorA = cssVar("--a"), colorB = cssVar("--b");
    ctx.save();
    ctx.strokeStyle = cssVar("--line-strong");
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, geo.t);
    ctx.lineTo(x, geo.t + geo.h);
    ctx.stroke();

    [[ca[i], colorA], [cb[i], colorB]].forEach(([v, c]) => {
      const y = yOf(v);
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = cssVar("--panel");
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = c;
      ctx.stroke();
    });
    ctx.restore();

    // tooltip
    const rows = [];
    rows.push(`<div class="tt-row"><i class="a"></i><span>A · ${MODEL_A().name}</span><b>${fmtDb(ca[i])} dB</b></div>`);
    rows.push(`<div class="tt-row"><i class="b"></i><span>B · ${MODEL_B().name}</span><b>${fmtDb(cb[i])} dB</b></div>`);
    const d = ca[i] - cb[i];
    const who = Math.abs(d) < 0.6 ? "차이 없음" : d > 0 ? "A가 높음" : "B가 높음";
    $(".tt-freq", tooltip).textContent = fmtFreq(f);
    $(".tt-rows", tooltip).innerHTML = rows.join("");
    $(".tt-delta", tooltip).innerHTML = `<span>${who}</span><b>${fmtDb(Math.abs(d))} dB</b>`;

    const topY = Math.min(yOf(ca[i]), yOf(cb[i]));
    const ttW = tooltip.offsetWidth || 150;
    let left = x;
    if (left + ttW / 2 > geo.cssW - 4) left = geo.cssW - ttW / 2 - 4;
    if (left - ttW / 2 < 4) left = ttW / 2 + 4;
    const top = Math.max(topY - 14, 4);
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
    tooltip.hidden = false;
    $("#tooltipHint").style.opacity = "0";
  }

  function draw() {
    layout();
    computeRange();
    ctx.clearRect(0, 0, geo.cssW, geo.cssH);
    drawBandRegions();
    drawGrid();
    if (state.target && state.norm !== "diff") drawTarget();
    drawCurve(shifted(MODEL_B().curve), cssVar("--b"), false);
    drawCurve(shifted(MODEL_A().curve), cssVar("--a"), true);
    if (state.hover != null) drawHover();
    else tooltip.hidden = true;
  }

  /* pointer interaction */
  let raf = 0;
  function pointerIndex(e) {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (x < geo.l - 2 || x > geo.l + geo.w + 2) return null;
    const f = clamp(fOf(x), X_MIN, X_MAX);
    return indexAt(f, DATA.grid);
  }
  function onMove(e) {
    const i = pointerIndex(e);
    if (i == null) { if (state.hover != null) { state.hover = null; draw(); } return; }
    if (i === state.hover) return;
    state.hover = i;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(draw);
  }
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerdown", (e) => {
    if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (_) {} }
    onMove(e);
  });
  canvas.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") { state.hover = null; draw(); }
  });
  canvas.addEventListener("pointercancel", () => { state.hover = null; draw(); });
  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest("#chartWrap") && state.hover != null) { state.hover = null; draw(); }
  });

  let resizeObs = new ResizeObserver(() => { if (DATA) draw(); });
  resizeObs.observe(canvas);

  /* ---------------- analysis ---------------- */
  function pct(d) { return `<span class="num">${fmtDb(d)}dB</span>`; }

  function sentenceFor(b, d, A, B) {
    const x = Math.abs(d).toFixed(1);
    const hi = d > 0 ? A : B;   // 더 높은(많은) 쪽
    const lo = d > 0 ? B : A;   // 더 낮은 쪽
    const hiJ = josa(hi, "은", "는");
    const loJ = josa(lo, "이", "가");
    switch (b.key) {
      case "sub":
        return `<b>${hi}</b>${hasBatchim(hi) ? "은" : "는"} ${lo}보다 극저음(20~60Hz)이 <span class="num">${x}dB</span> 더 두툼해요. 영화 효과음이나 오케스트라 저음에서 바닥이 더 단단하게 느껴집니다.`;
      case "bass":
        return `<b>${hi}</b>${hasBatchim(hi) ? "은" : "는"} ${lo}보다 저음(60~250Hz)이 <span class="num">${x}dB</span> 더 풍성해요. 베이스 기타와 킥드럼이 앞으로 나오고, 리듬이 묵직하게 들립니다.`;
      case "mid":
        return `<b>${hi}</b>${hasBatchim(hi) ? "은" : "는"} ${lo}보다 중역(250Hz~2kHz)이 <span class="num">${x}dB</span> 더 앞으로 나와요. 보컬과 기타가 가깝게 들리고 목소리가 또렷합니다.`;
      case "presence":
        return `<b>${hi}</b>${hasBatchim(hi) ? "은" : "는"} ${lo}보다 2~6kHz가 <span class="num">${x}dB</span> 높아요. 'ㅅ·ㅆ' 발음과 심벌이 더 날카롭게 들리고, 녹음이 거친 곡에서는 자극으로 느껴질 수 있습니다.`;
      case "air":
        return `<b>${hi}</b>${hasBatchim(hi) ? "은" : "는"} ${lo}보다 초고역(6~16kHz)이 <span class="num">${x}dB</span> 더 열려 있어요. 무대가 넓고 공기감이 살아납니다. 반대로 ${lo} 쪽은 고음 끝이 부드럽게 마감돼 장시간 듣기 편합니다.`;
    }
    return "";
  }

  function verdictParts(stats, A, B) {
    const get = (k) => stats.find((s) => s.key === k).d;
    const sub = get("sub"), bass = get("bass"), mid = get("mid"), pres = get("presence"), air = get("air");
    const bassD = bass * 0.7 + sub * 0.3;
    const trebleD = pres * 0.6 + air * 0.4;
    const parts = [];

    // value = A - B. 주어는 "그 성질이 더 강한 쪽".
    const push = (value, bandLabel, joinerAdj, endAdj) => {
      parts.push({
        subject: value > 0 ? A : B,
        other: value > 0 ? B : A,
        restJoin: `${bandLabel}이 ${pct(Math.abs(value))} 더 ${joinerAdj}`,
        restEnd: `${bandLabel}이 ${pct(Math.abs(value))} 더 ${endAdj}`,
      });
    };

    if (Math.abs(bassD) >= 1.2) push(bassD, "저음", "묵직하고", "묵직해요");
    if (Math.abs(mid) >= 1.2) push(mid, "보컬(중역)", "가깝고", "가까워요");
    if (Math.abs(trebleD) >= 1.2) push(trebleD, "고음", "밝고 날카롭고", "밝고 날카로워요");
    return { parts, bassD, trebleD, mid };
  }

  function renderVerdict(stats) {
    const A = MODEL_A().name, B = MODEL_B().name;
    const { parts, bassD, trebleD } = verdictParts(stats, A, B);
    const el = $("#verdictText");
    if (A === B) {
      el.textContent = "같은 제품을 두 번 골랐어요. 다른 모델을 선택하면 음색 차이를 비교해 드릴게요.";
      $("#verdictTags").innerHTML = "";
      return;
    }
    if (!parts.length) {
      const biggest = stats.reduce((m, s2) => (Math.abs(s2.d) > Math.abs(m.d) ? s2 : m), stats[0]);
      const md = Math.abs(biggest.d);
      el.innerHTML = md < 1.2
        ? `두 제품의 전체적인 음색 균형이 <b>아주 비슷해요</b>. 대역별 차이가 1dB 안쪽이라, 소리보다는 착용감·기능·가격으로 고르셔도 후회가 적습니다.`
        : `큰 틀의 음색 균형은 <b>비슷해요</b>. 가장 차이가 나는 곳은 ${biggest.name}(${biggest.lo < 1000 ? biggest.lo : biggest.lo / 1000 + "k"}~${biggest.hi < 1000 ? biggest.hi : biggest.hi / 1000 + "kHz"})로 <b>${md.toFixed(1)}dB</b> 정도예요. 저음·보컬의 인상보다는 고음의 결이 조금 다릅니다.`;
    } else if (parts.length === 1) {
      el.innerHTML = `${josa(parts[0].subject, "은", "는")} ${parts[0].other}보다 ${parts[0].restEnd}. 한두 대역만 다르지만 그 대역이 곡의 인상을 바꿉니다.`;
    } else {
      const first = parts[0];
      const chunks = parts.map((p, i) => {
        const last = i === parts.length - 1;
        const subj = josa(p.subject, "은", "는");
        const other = p.other;
        if (i === 0) return `${subj} ${other}보다 ${last ? p.restEnd : p.restJoin}`;
        if (p.subject === first.subject) return last ? p.restEnd : p.restJoin;
        return `${subj} ${other}보다 ${last ? p.restEnd : p.restJoin}`;
      });
      el.innerHTML = chunks.join(", ") + ". 그래서 첫인상이 꽤 다르게 느껴집니다.";
    }

    const tags = [];
    if (Math.abs(bassD) >= 1.5) tags.push(`저음 우세 · ${bassD > 0 ? A : B}`);
    if (Math.abs(trebleD) >= 1.5) tags.push(`고음 밝기 우세 · ${trebleD > 0 ? A : B}`);
    const maxD = Math.max(...stats.map((s2) => Math.abs(s2.d)));
    tags.push(maxD >= 4 ? "성향 차이 큼" : maxD >= 2 ? "은은한 차이" : "거의 같은 계열");
    if (bassD >= 2 && trebleD <= -2) tags.push("묵직 vs 산뜻");
    if (bassD <= -2 && trebleD >= 2) tags.push("산뜻 vs 묵직");
    $("#verdictTags").innerHTML = tags.map((t) => `<span class="tag">${t}</span>`).join("");
  }

  function renderBands(stats) {
    const host = $("#bandRows");
    const unit = 8; // dB full scale of half bar
    host.innerHTML = stats.map((s) => {
      const w = clamp(Math.abs(s.d) / unit, 0, 1) * 50;
      const isA = s.d >= 0;
      const flat = Math.abs(s.d) < 0.6;
      const bar = flat ? "" :
        isA
          ? `<span class="bar a" style="width:${w}%"></span>`
          : `<span class="bar b" style="width:${w}%"></span>`;
      const cls = flat ? "flat" : isA ? "up" : "down";
      const who = flat ? "거의 같음" : isA ? "A가 높음" : "B가 높음";
      const scale = [1, 2, 3, 4].map((i) => `<i style="left:${50 + i * 12.5}%;opacity:.35"></i><i style="left:${50 - i * 12.5}%;opacity:.35"></i>`).join("");
      return `
        <div class="band-row">
          <div class="band-name">
            <b>${s.name}</b>
            <span>${s.lo < 1000 ? s.lo : s.lo / 1000 + "k"}–${s.hi < 1000 ? s.hi : s.hi / 1000 + "k"}Hz</span>
            <span class="band-vals">A ${fmtDb(s.a)} · B ${fmtDb(s.b)}</span>
          </div>
          <div class="band-meter"><span class="scale">${scale}</span><span class="axis"></span>${bar}</div>
          <div class="band-delta ${cls}">${flat ? "±0.5" : Math.abs(s.d).toFixed(1) + " dB"}<span class="who">${who}</span></div>
        </div>`;
    }).join("");
  }

  function renderNotes(stats) {
    const A = MODEL_A().name, B = MODEL_B().name;
    const list = $("#noteList");
    const notes = [];
    stats.forEach((s) => {
      if (Math.abs(s.d) >= 1.2) {
        notes.push({ who: s.d > 0 ? "a" : "b", html: sentenceFor(s, s.d, A, B) });
      }
    });
    if (!notes.length) {
      notes.push({ who: "n", html: `다섯 개 대역 모두 차이가 1dB 안쪽이에요. 두 제품은 사실상 같은 계열의 소리입니다.` });
    }
    const axisNote = state.norm === "diff"
      ? "지금은 하만 타겟 대비 편차를 보고 있어요(0dB = 타겟에 정확히 일치)."
      : state.norm === "mid"
        ? "세로축은 200Hz~2kHz 평균을 0dB로 맞춘 상대 음압이에요."
        : "세로축은 1kHz를 0dB로 맞춘 상대 음압이에요.";
    notes.push({
      who: "n",
      html: `${axisNote} 같은 711 커플러 측정이지만 측정자·이어팁에 따라 2kHz 이상은 ±2dB 정도 차이가 날 수 있습니다.`,
    });
    list.innerHTML = notes.map((n) => `
      <li class="${n.who}">
        <span class="ic">${n.who === "a" ? "A" : n.who === "b" ? "B" : "i"}</span>
        <span>${n.html}</span>
      </li>`).join("");
  }

  function characterBullets(m, A, B) {
    const rel = targetRel(m);
    const r = Object.fromEntries(BANDS.map((b, i) => [b.key, rel[i]]));
    const bassRel = r.bass * 0.7 + r.sub * 0.3;
    const out = [];

    // 1) 전체 성향 한 줄
    const trebleRel = r.presence * 0.6 + r.air * 0.4;
    if (bassRel >= 2 && trebleRel <= -1) out.push(`저음은 넉넉하고 고음은 부드러운 <b>따뜻한 성향</b>이에요.`);
    else if (bassRel >= 2 && trebleRel >= 1) out.push(`저음과 고음이 모두 강조된 <b>V자형 성향</b>이에요.`);
    else if (bassRel <= 1 && r.air >= 1 && r.presence <= 0) out.push(`저음은 절제되고 고음 끝이 열린 <b>깨끗한 성향</b>이에요.`);
    else if (bassRel <= 1 && trebleRel >= 1.5) out.push(`저음은 절제되고 고음이 살아 있는 <b>산뜻한 성향</b>이에요.`);
    else if (bassRel <= 1 && trebleRel <= -1.5) out.push(`저음과 고음 모두 절제된 <b>중립·모니터 성향</b>이에요.`);
    else if (Math.abs(bassRel) < 1.5 && Math.abs(trebleRel) < 1.5) out.push(`전 대역이 고르게 튜닝된 <b>중립형</b>이에요.`);
    else out.push(`전체적으로 무난한 밸런스의 <b>올라운드 성향</b>이에요.`);

    // 2) 저음량
    if (bassRel >= 5) out.push(`저음이 아주 풍성해요. 하만 타겟보다 <b>${bassRel.toFixed(1)}dB</b> 많아 리듬이 크게 들립니다.`);
    else if (bassRel >= 2) out.push(`저음이 넉넉한 편이에요. 하만 타겟보다 <b>${bassRel.toFixed(1)}dB</b> 많습니다.`);
    else if (bassRel <= -1) out.push(`저음은 절제된 편이에요. 하만 타겟보다 <b>${Math.abs(bassRel).toFixed(1)}dB</b> 적어 깔끔합니다.`);
    else out.push(`저음량은 하만 타겟에 가깝습니다.`);

    if (r.mid >= 1.5) out.push(`보컬을 앞으로 끌어올린 튜닝이에요. 목소리가 가깝고 또렷합니다.`);
    else if (r.mid <= -1) out.push(`보컬은 조금 뒤로 물러나 있어요. 무대가 넓게 느껴집니다.`);

    if (r.presence >= 2.5) out.push(`2~6kHz가 <b>${r.presence.toFixed(1)}dB</b> 높아 심벌과 발음이 날카롭습니다.`);
    else if (r.presence <= -1.5) out.push(`선명도가 부드러워 'ㅅ' 소리 자극이 적습니다.`);

    if (r.air >= 1) out.push(`초고역이 열려 있어 공기감과 무대감이 좋아요.`);
    else if (r.air <= -2) out.push(`고음 끝이 부드럽게 마감돼 장시간 청취에 편합니다.`);

    if (out.length < 3) out.push(`대역별로 크게 튀는 곳이 없어 어떤 장르든 무난하게 소화합니다.`);
    out.push(`측정: ${m.source} · ${m.rig} 커플러`);
    return out;
  }

  function genresFor(m) {
    const rel = targetRel(m);
    const r = Object.fromEntries(BANDS.map((b, i) => [b.key, rel[i]]));
    const bassRel = r.bass * 0.7 + r.sub * 0.3;
    const g = [];
    if (bassRel >= 4) g.push("힙합", "EDM");
    if (bassRel >= 1.5 && bassRel < 4) g.push("팝");
    if (r.presence >= 2) g.push("락", "메탈");
    if (r.air >= 0.5) g.push("클래식", "재즈");
    if (r.mid >= 1) g.push("보컬 발라드");
    if (!g.length) g.push("올라운드", "팟캐스트");
    const uniq = [...new Set(g)].slice(0, 4);
    if (uniq.length < 2) uniq.push("올라운드");
    return uniq;
  }

  function renderTaste() {
    [
      ["#tasteA", MODEL_A()],
      ["#tasteB", MODEL_B()],
    ].forEach(([sel, m]) => {
      const card = $(sel);
      paintPhoto($(".taste-img", card), m);
      $("h3", card).textContent = m.name;
      $(".taste-points", card).innerHTML = characterBullets(m).map((t) => `<li>${t}</li>`).join("");
      $(".chips", card).innerHTML = genresFor(m).map((g) => `<span class="chip">${g}</span>`).join("");
    });
  }

  function renderBuy() {
    const cards = [MODEL_A(), MODEL_B()].map((m, i) => {
      const q = encodeURIComponent(`${m.brand} ${m.name}`);
      const naver = `https://search.shopping.naver.com/search/all?query=${q}`;
      const coupang = `https://www.coupang.com/np/search?q=${q}`;
      return `
        <article class="buy-card" data-slot="${i === 0 ? "a" : "b"}">
          <div class="bc-media"><img src="${photoSrc(m)}" alt="${m.brand} ${m.name} 제품 사진" loading="lazy" width="720" height="540"></div>
          <div class="bc-head">
            <div>
              <h3>${m.name}</h3>
              <p class="bc-sub">${m.brand} · ${m.group}</p>
            </div>
            <span class="price">${m.priceBand}</span>
          </div>
          <div class="pick-tags">${m.tags.map((t) => `<span class="tag">${t}</span>`).join("")}</div>
          <div class="buy-links">
            <a class="buy-btn naver" href="${naver}" target="_blank" rel="noopener noreferrer sponsored">네이버쇼핑 검색</a>
            <a class="buy-btn coupang" href="${coupang}" target="_blank" rel="noopener noreferrer sponsored">쿠팡 검색</a>
          </div>
          <p class="buy-note">가격대는 참고용이며 판매처·시기에 따라 달라집니다.</p>
        </article>`;
    });
    $("#buyGrid").innerHTML = cards.join("");
    $$("#buyGrid img").forEach((img) => {
      img.onerror = () => { img.onerror = null; img.src = PLACEHOLDER; };
    });
  }

  function renderSourceTable() {
    $("#sourceTable tbody").innerHTML = DATA.models.map((m) => `
      <tr>
        <td>${m.name}</td>
        <td>${m.group}</td>
        <td>${m.autoeqName}</td>
        <td>${m.source}</td>
        <td>${m.rig}</td>
      </tr>`).join("");
  }

  /* ---------------- hash / presets / theme ---------------- */
  function updateHash() {
    const h = `#a=${encodeURIComponent(state.a)}&b=${encodeURIComponent(state.b)}`;
    history.replaceState(null, "", h);
  }
  function readHash() {
    const p = new URLSearchParams(location.hash.replace(/^#/, ""));
    const a = p.get("a"), b = p.get("b");
    if (a && byId.has(a)) state.a = a;
    if (b && byId.has(b)) state.b = b;
  }

  function renderPresets() {
    $("#presets").innerHTML = PRESETS.map((p) =>
      `<button class="preset" type="button" data-label="${p.label}" data-a="${p.a}" data-b="${p.b}">${p.label}</button>`).join("");
    $$(".preset").forEach((btn) => btn.addEventListener("click", () => {
      state.a = btn.dataset.a;
      state.b = btn.dataset.b;
      renderAll();
      updateHash();
      $("#chartWrap").scrollIntoView({ behavior: "smooth", block: "center" });
    }));
  }

  function initTheme() {
    const saved = localStorage.getItem("hifilab-theme");
    const theme = saved || "dark";
    document.documentElement.dataset.theme = theme;
    syncThemeBtn();
    $("#themeToggle").addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      localStorage.setItem("hifilab-theme", next);
      syncThemeBtn();
      draw();
    });
  }
  function syncThemeBtn() {
    const dark = document.documentElement.dataset.theme === "dark";
    const btn = $("#themeToggle");
    btn.setAttribute("aria-label", dark ? "라이트 모드로 전환" : "다크 모드로 전환");
    btn.setAttribute("aria-pressed", String(!dark));
  }

  function initControls() {
    $$(".segmented button[data-norm]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.norm = btn.dataset.norm;
        $$(".segmented button[data-norm]").forEach((b) => {
          const on = b === btn;
          b.classList.toggle("active", on);
          b.setAttribute("aria-pressed", String(on));
        });
        renderAll();
      });
    });
    $("#targetToggle").addEventListener("change", (e) => {
      state.target = e.target.checked;
      $("#legendTarget").classList.toggle("off", !state.target);
      draw();
    });
    $("#swapBtn").addEventListener("click", () => {
      [state.a, state.b] = [state.b, state.a];
      renderAll();
      updateHash();
    });
    const helpBtn = $("#helpBtn");
    const helpPop = $("#helpPop");
    helpBtn.addEventListener("click", () => {
      const open = helpBtn.getAttribute("aria-expanded") === "true";
      helpBtn.setAttribute("aria-expanded", String(!open));
      helpPop.hidden = open;
    });
  }

  const NORM_NOTE = {
    "1k": "<b>1kHz 기준</b> — 1,000Hz를 0dB로 맞춰 두 곡선의 <b>모양</b>만 견줍니다. 이어폰마다 전체 음량이 달라도 공정하게 비교돼요.",
    mid: "<b>중역 평균</b> — 200Hz~2kHz 평균을 0dB로 맞춥니다. 목소리 대역을 기준으로 <b>저음·고음이 얼마나 더 나오는지</b> 보기 좋아요.",
    diff: "<b>타겟 대비</b> — 하만 타겟에서 벗어난 양을 그립니다. 0dB 선에 가깝게 붙은 곡선이 <b>대중이 가장 좋아하는 균형</b>에 가깝습니다.",
  };
  function renderNormNote() {
    const el = $("#normNote");
    if (el) el.innerHTML = NORM_NOTE[state.norm] || "";
  }

  /* ---------------- master render ---------------- */
  function renderAll() {
    renderPickers();
    renderNormNote();
    renderVerdict(bandStats(MODEL_A(), MODEL_B()));
    renderBands(bandStats(MODEL_A(), MODEL_B()));
    renderNotes(bandStats(MODEL_A(), MODEL_B()));
    renderTaste();
    renderBuy();
    draw();
  }

  async function boot() {
    initTheme();
    try {
      const [resM, resT] = await Promise.all([
        fetch("data/models.json", { cache: "no-cache" }),
        fetch("data/target.json", { cache: "no-cache" }),
      ]);
      if (!resM.ok || !resT.ok) throw new Error("데이터 파일을 불러오지 못했습니다.");
      DATA = await resM.json();
      TARGET = await resT.json();
      byId = new Map(DATA.models.map((m) => [m.id, m]));
    } catch (err) {
      $("#verdictText").textContent = "측정 데이터를 불러오지 못했어요. 새로고침해 주세요.";
      console.error(err);
      return;
    }

    $("#modelCount").textContent = DATA.models.length;
    readHash();
    initSheet();
    renderPresets();
    initControls();
    renderSourceTable();
    $("#legendTarget").classList.toggle("off", !state.target);
    renderAll();
    updateHash();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
