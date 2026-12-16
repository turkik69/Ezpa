/* EZPA Display Mode v1 — مجلس / TV screen.
   Rotating fullscreen scenes (10s each) built from data already rendered
   in the app: featured match, standings top 5, top-rated players, join QR.
   Presentation only: reads DOM, never writes data or changes logic.
   Open with the floating "وضع العرض" button; tap scene to advance,
   exit button or Esc to leave. */
(() => {
  "use strict";
  const SCENE_MS = 10000;
  let stage = null, timer = null, sceneIndex = 0, scenes = [];

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function readMatches() {
    return [...document.querySelectorAll(".match-row")]
      .filter((row) => !row.closest(".penalty-shootout-box"))
      .map((row) => {
        const names = [...row.querySelectorAll(":scope > .match-name")];
        const selects = row.querySelectorAll(".score-select");
        if (names.length < 2 || selects.length < 2) return null;
        const read = (el) => {
          const v = el.tagName === "SELECT" ? el.value : el.textContent.trim();
          const n = Number(v);
          return v !== "" && v !== "-" && Number.isFinite(n) ? n : null;
        };
        const imgOf = (nameEl) => nameEl.querySelector("img")?.getAttribute("src") || "";
        return {
          a: names[0].textContent.trim(), b: names[1].textContent.trim(),
          aImg: imgOf(names[0]), bImg: imgOf(names[1]),
          scoreA: read(selects[0]), scoreB: read(selects[1]),
        };
      })
      .filter((m) => m && m.a && m.b);
  }

  function readStandings() {
    const table = document.querySelector("table.score-table tbody");
    if (!table) return [];
    return [...table.querySelectorAll("tr")].slice(0, 5).map((tr, i) => {
      const cells = [...tr.querySelectorAll("td")];
      const name = cells[1]?.textContent.trim() || "";
      const pts = tr.querySelector(".pts-pill")?.textContent.trim()
        || cells[cells.length - 1]?.textContent.trim() || "";
      return { pos: i + 1, name, pts };
    }).filter((r) => r.name);
  }

  function readStars() {
    const rows = [...document.querySelectorAll(".rating-row")].slice(0, 3);
    return rows.map((row, i) => {
      const name = row.querySelector(".rating-person strong")?.textContent.trim() || "";
      const rating = Number(row.querySelector(".rating-result strong")?.textContent);
      const img = row.querySelector(".rating-avatar img")?.getAttribute("src") || "";
      const overall = Number.isFinite(rating)
        ? Math.max(60, Math.min(99, Math.round(75 + (rating - 1000) / 5))) : null;
      return { pos: i + 1, name, rating, overall, img };
    }).filter((s) => s.name && s.overall);
  }

  function crest(name, img) {
    return img
      ? `<div class="ezdm-crest"><img src="${esc(img)}" alt=""></div>`
      : `<div class="ezdm-crest">${esc(name.charAt(0))}</div>`;
  }

  function matchScene(matches) {
    const played = matches.filter((m) => m.scoreA != null && m.scoreB != null);
    const upcoming = matches.filter((m) => m.scoreA == null || m.scoreB == null);
    const m = played[played.length - 1] || upcoming[0];
    if (!m) return null;
    const done = m.scoreA != null && m.scoreB != null;
    const aWin = done && m.scoreA > m.scoreB, bWin = done && m.scoreB > m.scoreA;
    return {
      kicker: done ? "⚽ آخر نتيجة" : "⚽ المباراة القادمة",
      html: `<div class="ezdm-match">
        <div class="ezdm-side ${aWin ? "winner" : bWin ? "loser" : ""}">${crest(m.a, m.aImg)}<div class="ezdm-name">${esc(m.a)}</div></div>
        ${done ? `<div class="ezdm-score">${m.scoreA}–${m.scoreB}</div>` : '<div class="ezdm-vs">ضد</div>'}
        <div class="ezdm-side ${bWin ? "winner" : aWin ? "loser" : ""}">${crest(m.b, m.bImg)}<div class="ezdm-name">${esc(m.b)}</div></div>
      </div>
      <div class="ezdm-sub">${done ? (aWin || bWin ? `الفائز: ${esc(aWin ? m.a : m.b)} 🏆` : "انتهت بالتعادل") : "استعدوا… صافرة البداية قريبة"}</div>`,
      headline: done ? `آخر نتيجة: ${m.a} ${m.scoreA}–${m.scoreB} ${m.b}` : `المباراة القادمة: ${m.a} ضد ${m.b}`,
    };
  }

  function standingsScene(rows) {
    if (!rows.length) return null;
    return {
      kicker: "📊 الترتيب المباشر",
      html: `<div class="ezdm-table">${rows.map((r) => `
        <div class="ezdm-row ${r.pos === 1 ? "first" : ""}">
          <span class="ezdm-pos">${r.pos === 1 ? "👑" : r.pos}</span>
          <span>${esc(r.name)}</span>
          <span class="ezdm-pts">${esc(r.pts)}<small>نقطة</small></span>
        </div>`).join("")}</div>`,
      headline: `المتصدر: ${rows[0].name} بـ${rows[0].pts} نقطة`,
    };
  }

  function starsScene(stars) {
    if (!stars.length) return null;
    const order = stars.length === 3 ? [stars[1], stars[0], stars[2]] : stars;
    return {
      kicker: "🃏 نجوم التصنيف",
      html: `<div class="ezdm-podium">${order.map((s) => `
        <div class="ezdm-star ${s.pos === 1 ? "first" : ""}">
          ${s.pos === 1 ? '<div style="font-size:34px">👑</div>' : ""}
          ${crest(s.name, s.img)}
          <div class="ezdm-overall">${s.overall}</div>
          <div class="ezdm-name">${esc(s.name)}</div>
          <div class="ezdm-sub">التصنيف ${s.rating}</div>
        </div>`).join("")}</div>`,
      headline: `أعلى تصنيف: ${stars[0].name} (${stars[0].overall})`,
    };
  }

  function joinScene() {
    const url = location.href.split("#")[0];
    const qr = "https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=8&data="
      + encodeURIComponent(url);
    return {
      kicker: "📱 انضم إلى الليلة",
      html: `<div class="ezdm-qr"><img src="${qr}" alt="رمز الدخول إلى دوري أبطال العزبة"></div>
        <div class="ezdm-sub">امسح الرمز وادخل دوري أبطال العزبة</div>
        <div class="ezdm-url">${esc(url)}</div>`,
      headline: "امسح رمز QR وادخل دوري أبطال العزبة",
    };
  }

  function buildScenes() {
    const built = [
      matchScene(readMatches()),
      standingsScene(readStandings()),
      starsScene(readStars()),
      joinScene(),
    ].filter(Boolean);
    return built.length ? built : [joinScene()];
  }

  function clockText() {
    try {
      return new Intl.DateTimeFormat("ar-OM", {
        timeZone: "Asia/Muscat", hour: "numeric", minute: "2-digit",
      }).format(new Date());
    } catch (e) { return ""; }
  }

  function render() {
    if (!stage) return;
    scenes = buildScenes();
    sceneIndex = sceneIndex % scenes.length;
    const scene = scenes[sceneIndex];
    const headlines = scenes.map((s) => s.headline).filter(Boolean).join("  🏆  ");
    stage.innerHTML = `
      <div class="ezdm-head">
        <div class="ezdm-brand">🏆 دوري أبطال <b>العزبة</b></div>
        <div class="ezdm-clock">${esc(clockText())}</div>
        <button type="button" class="ezdm-exit">خروج ✕</button>
      </div>
      <div class="ezdm-scene">
        <div>
          <div class="ezdm-kicker">${scene.kicker}</div>
          ${scene.html}
        </div>
      </div>
      <div class="ezdm-foot">
        <div class="ezdm-dots">${scenes.map((_, i) =>
          `<i class="${i === sceneIndex ? "on" : ""}"></i>`).join("")}</div>
        <div class="ezdm-ticker"><span>${esc(headlines)}  🏆  </span></div>
      </div>`;
    stage.querySelector(".ezdm-exit").addEventListener("click", (e) => {
      e.stopPropagation(); close();
    });
  }

  function advance() {
    sceneIndex = (sceneIndex + 1) % Math.max(scenes.length, 1);
    render();
    restartTimer();
  }
  function restartTimer() {
    clearInterval(timer);
    timer = setInterval(advance, SCENE_MS);
  }

  function open() {
    if (stage) return;
    stage = document.createElement("div");
    stage.className = "ezdm-stage";
    stage.setAttribute("role", "dialog");
    stage.setAttribute("aria-label", "وضع شاشة العرض");
    stage.addEventListener("click", advance);
    document.body.appendChild(stage);
    sceneIndex = 0;
    render();
    restartTimer();
    if (stage.requestFullscreen) stage.requestFullscreen().catch(() => {});
    document.addEventListener("keydown", onKey);
  }

  function close() {
    clearInterval(timer);
    document.removeEventListener("keydown", onKey);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    stage?.remove();
    stage = null;
  }
  function onKey(e) {
    if (e.key === "Escape") close();
    if (e.key === " " || e.key === "ArrowLeft") { e.preventDefault(); advance(); }
  }

  function start() {
    if (document.querySelector(".ezdm-launch")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ezdm-launch";
    btn.textContent = "📺 وضع العرض";
    btn.setAttribute("aria-label", "فتح وضع شاشة العرض للمجلس والتلفزيون");
    btn.addEventListener("click", open);
    document.body.appendChild(btn);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
