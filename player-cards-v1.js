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
      imgSrc: window.EzpaPlayerStage?.entryFor(name)?.photo || img?.getAttribute("src") || "",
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

  function openModal(p) {
    if (window.EzpaPlayerStage?.show(p)) return;
    const backdrop = document.createElement("div");
    backdrop.className = "ezpc-backdrop";
    backdrop.innerHTML =
      `<div class="ezpc-modal"><div class="ezpc-card ${p.tier.cls}">${cardHtml(p)}</div>` +
      '<button type="button" class="ezpc-close">إغلاق</button></div>';
    const close = () => backdrop.remove();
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
