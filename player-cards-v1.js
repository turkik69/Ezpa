/* EZPA Player Cards v1 — builds FUT-style cards from the rendered
   player-ratings list (.rating-row). Presentation only: reads DOM text,
   never writes data or changes rating/tournament logic.
   Tiers follow the app's own levels:
   مبتدئ = برونزية · متوسط = فضية · متقدم = ذهبية · نخبة = أسطورية.
   Overall converts the 1000-based rating to a familiar 60–99 scale;
   the exact rating stays on the card footer. */
(() => {
  "use strict";
  const SEEN_KEY = "ezpa-player-cards-v1-seen";
  const TIERS = {
    rookie:   { cls: "tier-bronze", label: "برونزية" },
    regular:  { cls: "tier-silver", label: "فضية" },
    advanced: { cls: "tier-gold",   label: "ذهبية" },
    elite:    { cls: "tier-legend", label: "أسطورية" },
  };

  const overallFor = (rating) =>
    Math.max(60, Math.min(99, Math.round(75 + (rating - 1000) / 5)));

  function parseRow(row) {
    const position = row.querySelector(".rating-position")?.textContent.trim();
    const nameEl = row.querySelector(".rating-person strong");
    const name = nameEl?.textContent.trim();
    const detail = row.querySelector(".rating-person small")?.textContent || "";
    const rating = Number(row.querySelector(".rating-result strong")?.textContent);
    const levelEl = row.querySelector(".rating-level");
    const tone = [...(levelEl?.classList || [])].find((c) => TIERS[c]) || "regular";
    const deltaEl = row.querySelector(".rating-result small");
    const img = row.querySelector(".rating-avatar img");
    if (!name || !Number.isFinite(rating)) return null;
    const nums = (detail.match(/\d+/g) || []).map(Number);
    return {
      position: Number(position) || null,
      name,
      nameHtml: nameEl.innerHTML,
      club: "",
      w: nums[0] ?? 0, d: nums[1] ?? 0, l: nums[2] ?? 0,
      appearances: nums[3] ?? null,
      rating,
      overall: overallFor(rating),
      tier: TIERS[tone],
      levelName: levelEl?.textContent.trim() || "",
      deltaText: deltaEl?.textContent.trim() || "",
      deltaClass: deltaEl?.classList.contains("up") ? "up"
        : deltaEl?.classList.contains("down") ? "down" : "",
      imgSrc: img?.getAttribute("src") || "",
      imgAlt: img?.getAttribute("alt") || "",
    };
  }

  function cardHtml(p) {
    const avatar = p.imgSrc
      ? `<img src="${p.imgSrc}" alt="${p.imgAlt.replace(/"/g, "&quot;")}">`
      : `<span>${p.name.charAt(0)}</span>`;
    const crown = p.position === 1 ? '<div class="ezpc-crown" aria-hidden="true">👑</div>' : "";
    return `
      <div class="ezpc-top">
        <div><div class="ezpc-overall">${p.overall}</div>
        <div class="ezpc-tier">${p.levelName} · ${p.tier.label}</div></div>
        <div><div class="ezpc-rank">#${p.position ?? "–"}</div>${crown}</div>
      </div>
      <div class="ezpc-avatar">${avatar}</div>
      <div class="ezpc-name">${p.nameHtml}</div>
      <div class="ezpc-club">${p.appearances ? `آخر ${Math.min(p.appearances, 10)} مشاركات رسمية` : ""}</div>
      <div class="ezpc-divider"></div>
      <div class="ezpc-stats">
        <div><b>${p.w}</b><span>فوز</span></div>
        <div><b>${p.d}</b><span>تعادل</span></div>
        <div><b>${p.l}</b><span>خسارة</span></div>
      </div>
      <div class="ezpc-foot">
        <span>التصنيف ${p.rating}</span>
        <span class="ezpc-delta ${p.deltaClass}">${p.deltaText}</span>
      </div>`;
  }

  const TIER_ART = {
    "tier-bronze": { a: "#8a5a2b", b: "#c98d4b", ink: "#fff4e6", soft: "rgba(255,244,230,.82)", edge: "#e0aa6e" },
    "tier-silver": { a: "#8d9cae", b: "#e6edf5", ink: "#16222f", soft: "rgba(22,34,47,.75)", edge: "#ffffff" },
    "tier-gold":   { a: "#b97a12", b: "#ffd36b", ink: "#2a1a04", soft: "rgba(42,26,4,.75)", edge: "#ffe9a8" },
    "tier-legend": { a: "#2b1230", b: "#4a1e4d", ink: "#ffd9b0", soft: "rgba(255,217,176,.82)", edge: "#ff8a5c" },
  };

  async function exportPng(p) {
    const W = 1080, H = 1350;
    const canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    const g = canvas.getContext("2d");
    if (!g) return;
    const art = TIER_ART[p.tier.cls] || TIER_ART["tier-silver"];
    // Sunset backdrop
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#2b1230"); bg.addColorStop(1, "#160a1e");
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const glow = g.createRadialGradient(W / 2, -80, 60, W / 2, -80, 720);
    glow.addColorStop(0, "rgba(255,138,92,.45)"); glow.addColorStop(1, "rgba(255,138,92,0)");
    g.fillStyle = glow; g.fillRect(0, 0, W, 760);
    // Card body
    const grad = g.createLinearGradient(0, 90, W, H - 90);
    grad.addColorStop(0, art.b); grad.addColorStop(1, art.a);
    g.fillStyle = grad;
    g.strokeStyle = art.edge; g.lineWidth = 4;
    g.beginPath(); g.roundRect(90, 90, W - 180, H - 180, 64); g.fill(); g.stroke();
    g.textBaseline = "middle";
    const text = (t, x, y, size, color, align = "center", dir = "rtl") => {
      g.direction = dir; g.textAlign = align; g.fillStyle = color;
      g.font = "900 " + size + "px Cairo, Tajawal, Arial, sans-serif";
      g.fillText(t, x, y, W - 280);
    };
    text(String(p.overall), W - 250, 265, 150, art.ink, "center", "ltr");
    text(p.levelName + " · " + p.tier.label, W - 250, 375, 42, art.soft);
    text("#" + (p.position ?? "–"), 250, 240, 72, art.ink, "center", "ltr");
    if (p.position === 1) text("👑", 250, 345, 72, art.ink);
    // Avatar medallion
    const cx = W / 2, cy = 600, r = 150;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fillStyle = "rgba(22,10,30,.28)"; g.fill();
    g.strokeStyle = art.edge; g.lineWidth = 5; g.stroke();
    let drewImg = false;
    if (p.imgSrc) {
      try {
        const img = await new Promise((resolve, reject) => {
          const i = new Image();
          i.onload = () => resolve(i); i.onerror = reject; i.src = p.imgSrc;
        });
        g.save();
        g.beginPath(); g.arc(cx, cy, r - 8, 0, Math.PI * 2); g.clip();
        g.drawImage(img, cx - r, cy - r, r * 2, r * 2);
        g.restore();
        drewImg = true;
      } catch (e) { /* fall back to initial */ }
    }
    if (!drewImg) text(p.name.charAt(0), cx, cy + 6, 150, art.ink);
    text(p.name, cx, 845, 88, art.ink);
    if (p.appearances) text("آخر " + Math.min(p.appearances, 10) + " مشاركات رسمية", cx, 925, 38, art.soft);
    g.strokeStyle = art.soft; g.lineWidth = 2;
    g.beginPath(); g.moveTo(200, 985); g.lineTo(W - 200, 985); g.stroke();
    const stats = [[p.w, "فوز"], [p.d, "تعادل"], [p.l, "خسارة"]];
    stats.forEach(([v, label], i) => {
      const x = W - 280 - i * 260;
      text(String(v), x, 1065, 76, art.ink, "center", "ltr");
      text(label, x, 1140, 36, art.soft);
    });
    text("التصنيف " + p.rating, cx, 1225, 42, art.soft);
    text("دوري أبطال العزبة 🌅", cx, H - 48, 34, "#ffb26b");

    const blob = await new Promise((resolve) => {
      try { canvas.toBlob(resolve, "image/png"); } catch (e) { resolve(null); }
    });
    if (!blob) return;
    const file = new File([blob], "ezpa-card-" + p.name + ".png", { type: "image/png" });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "بطاقة " + p.name + " | دوري أبطال العزبة",
          text: "🃏 بطاقتي في دوري أبطال العزبة: " + p.overall + " · " + p.tier.label });
        return;
      }
      throw new Error("file-share-unsupported");
    } catch (error) {
      if (error && error.name === "AbortError") return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = file.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
  }

  function openModal(p) {
    const backdrop = document.createElement("div");
    backdrop.className = "ezpc-backdrop";
    backdrop.innerHTML =
      `<div class="ezpc-modal"><div class="ezpc-card ${p.tier.cls}">${cardHtml(p)}</div>` +
      '<button type="button" class="ezpc-export">📸 تصدير PNG</button>' +
      '<button type="button" class="ezpc-close">إغلاق</button></div>';
    const close = () => backdrop.remove();
    backdrop.querySelector(".ezpc-export").addEventListener("click", () => exportPng(p));
    backdrop.querySelector(".ezpc-close").addEventListener("click", close);
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
    document.body.appendChild(backdrop);
    if (navigator.vibrate) navigator.vibrate(12);
  }

  let lastSignature = "";
  function build() {
    const list = document.querySelector(".rating-list");
    if (!list) { lastSignature = ""; return; }
    const players = [...list.querySelectorAll(".rating-row")].map(parseRow).filter(Boolean);
    if (!players.length) return;
    const signature = players.map((p) => `${p.name}:${p.rating}:${p.w}-${p.d}-${p.l}`).join("|");
    if (signature === lastSignature && document.querySelector(".ezpc-grid")) return;
    lastSignature = signature;

    document.querySelector(".ezpc-grid")?.remove();
    list.classList.add("ezpc-source");
    const grid = document.createElement("div");
    grid.className = "ezpc-grid";
    players.forEach((p) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = `ezpc-card ${p.tier.cls}`;
      card.setAttribute("aria-label", `بطاقة ${p.name}، تقييم ${p.overall}، ${p.tier.label}`);
      card.innerHTML = cardHtml(p);
      card.addEventListener("click", () => openModal(p));
      grid.appendChild(card);
    });
    list.after(grid);
  }

  function whatsNew() {
    try { if (localStorage.getItem(SEEN_KEY)) return; } catch (e) {}
    if (!document.querySelector(".ezpc-grid")) return;
    const backdrop = document.createElement("div");
    backdrop.className = "ez3-whatsnew-backdrop";
    backdrop.innerHTML =
      '<div class="ez3-whatsnew" role="dialog" aria-modal="true" aria-label="بطاقات اللاعبين وصلت">' +
      "<h2>بطاقات اللاعبين وصلت 🃏</h2>" +
      "<p>تصنيف اللاعبين صار بطاقات على طريقة ألعاب كرة القدم.</p>" +
      "<ul>" +
      "<li><i>🥉</i>برونزية وفضية وذهبية… والأسطورية للنخبة فقط</li>" +
      "<li><i>🔢</i>تقييم عام من 60 إلى 99، والتصنيف الدقيق أسفل البطاقة</li>" +
      "<li><i>👑</i>اضغط أي بطاقة لتكبيرها، والتاج لصاحب الصدارة</li>" +
      "</ul>" +
      '<button type="button">شوف بطاقتي</button></div>';
    const close = () => {
      try { localStorage.setItem(SEEN_KEY, "1"); } catch (e) {}
      backdrop.remove();
    };
    backdrop.querySelector("button").addEventListener("click", close);
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
    document.body.appendChild(backdrop);
  }

  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; build(); });
  }

  function start() {
    build();
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    setTimeout(whatsNew, 1100);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
