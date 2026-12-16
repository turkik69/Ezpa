/* EZPA Identity v3 enhancer — presentation only.
   Reads the score selects already rendered by the app; never writes data,
   never touches tournament logic, Supabase, auth or rankings.
   Adds: match state chip (قادمة/جارية/انتهت), winner highlight,
   momentum bar, standings zone legend, and a one-time "شنو الجديد؟" sheet. */
(() => {
  "use strict";
  const SEEN_KEY = "ezpa-identity-v3-seen";

  function scoreValues(row) {
    const selects = row.querySelectorAll(".score-select");
    if (selects.length < 2) return null;
    const read = (el) => {
      const v = el.tagName === "SELECT" ? el.value : el.textContent.trim();
      if (v === "" || v === "-" || v == null) return null;
      const n = Number(v);
      return Number.isFinite(n) ? n : null;
    };
    return [read(selects[0]), read(selects[1])];
  }

  function enhanceRow(row) {
    if (row.closest(".penalty-shootout-box")) return;
    const scores = scoreValues(row);
    if (!scores) return;
    const [a, b] = scores;
    const played = a != null && b != null;
    const live = (a != null) !== (b != null);

    row.classList.toggle("ez3-played", played);
    row.classList.toggle("ez3-live", live);
    row.classList.toggle("ez3-winner-a", played && a > b);
    row.classList.toggle("ez3-winner-b", played && b > a);
    const names = row.querySelectorAll(":scope > .match-name");
    if (names.length >= 2) {
      names[0].classList.toggle("ez3-winner-name", played && a > b);
      names[0].classList.toggle("ez3-loser-name", played && b > a);
      names[1].classList.toggle("ez3-winner-name", played && b > a);
      names[1].classList.toggle("ez3-loser-name", played && a > b);
    }

    let chip = row.querySelector(":scope > .ez3-state");
    if (!chip) {
      chip = document.createElement("span");
      chip.className = "ez3-state";
      row.appendChild(chip);
    }
    const label = played ? "انتهت" : live ? "جارية" : "قادمة";
    if (chip.textContent !== label) chip.textContent = label;

    let bar = row.querySelector(":scope > .ez3-momentum");
    if (!bar) {
      bar = document.createElement("span");
      bar.className = "ez3-momentum";
      bar.setAttribute("aria-hidden", "true");
      bar.innerHTML = "<i></i><s></s>";
      row.appendChild(bar);
    }
    const total = played ? a + b : 0;
    const shareA = total > 0 ? Math.round((a / total) * 100) : 50;
    bar.children[0].style.width = shareA + "%";
    bar.children[1].style.width = (100 - shareA) + "%";
    bar.style.opacity = played && total > 0 ? "1" : "0.35";
  }

  function enhanceLegends() {
    document.querySelectorAll(".standings-wrap").forEach((wrap) => {
      if (wrap.querySelector(".ez3-zone-legend")) return;
      const legend = document.createElement("div");
      legend.className = "ez3-zone-legend";
      legend.innerHTML =
        '<span class="z-gold"><i></i>منطقة التأهل</span>' +
        '<span class="z-green"><i></i>المنافسة على العبور</span>';
      wrap.appendChild(legend);
    });
  }

  let scheduled = false;
  function enhance() {
    scheduled = false;
    document.querySelectorAll(".match-row").forEach(enhanceRow);
    enhanceLegends();
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(enhance);
  }

  function whatsNew() {
    try {
      if (localStorage.getItem(SEEN_KEY)) return;
    } catch (e) { /* private mode: still show once per load */ }
    const backdrop = document.createElement("div");
    backdrop.className = "ez3-whatsnew-backdrop";
    backdrop.innerHTML =
      '<div class="ez3-whatsnew" role="dialog" aria-modal="true" aria-label="شنو الجديد في EZPA">' +
      "<h2>شنو الجديد؟ 🏆</h2>" +
      "<p>هوية «ليلة الأبطال» وصلت إلى دوري أبطال العزبة.</p>" +
      "<ul>" +
      "<li><i>🎨</i>ألوان منضبطة: كحلي الملعب وذهب البطولة وأخضر التأهل</li>" +
      "<li><i>📺</i>بطاقة مباراة بأسلوب البث: حالة المباراة وشريط زخم وتوهّج الفائز</li>" +
      "<li><i>🔢</i>أرقام عريضة ثابتة ومناطق تأهل ملوّنة في الترتيب</li>" +
      "</ul>" +
      '<button type="button">يلا نبدأ الليلة</button>' +
      "</div>";
    const close = () => {
      try { localStorage.setItem(SEEN_KEY, "1"); } catch (e) {}
      backdrop.remove();
    };
    backdrop.querySelector("button").addEventListener("click", close);
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
    document.body.appendChild(backdrop);
  }

  function start() {
    enhance();
    new MutationObserver(schedule).observe(document.body, {
      childList: true, subtree: true,
    });
    document.addEventListener("change", schedule, true);
    setTimeout(whatsNew, 900);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
