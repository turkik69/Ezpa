/* EZPA Effects v1 — presentation only, no data writes.
   Embers, goal bursts on score increase, champion confetti,
   tab entrance + button ripples. */
(function () {
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* --- Sunset embers --- */
  if (!reduced && !document.querySelector(".ezfx-embers")) {
    var layer = document.createElement("div");
    layer.className = "ezfx-embers";
    layer.setAttribute("aria-hidden", "true");
    for (var i = 0; i < 26; i++) {
      var e = document.createElement("i");
      var size = 3 + Math.random() * 6;
      e.style.width = e.style.height = size + "px";
      e.style.left = Math.random() * 100 + "vw";
      e.style.setProperty("--drift", (Math.random() * 90 - 45) + "px");
      e.style.animationDuration = 9 + Math.random() * 11 + "s";
      e.style.animationDelay = -Math.random() * 16 + "s";
      layer.appendChild(e);
    }
    document.body.appendChild(layer);
  }

  /* --- Goal burst when a score goes up --- */
  var lastScores = new WeakMap();
  document.addEventListener("focusin", function (ev) {
    var el = ev.target;
    if (el && el.classList && el.classList.contains("score-select")) {
      lastScores.set(el, el.value === "" ? null : Number(el.value));
    }
  }, true);

  document.addEventListener("change", function (ev) {
    var el = ev.target;
    if (!el || !el.classList || !el.classList.contains("score-select")) return;
    var before = lastScores.get(el);
    var after = el.value === "" ? null : Number(el.value);
    lastScores.set(el, after);
    if (before === null || before === undefined || after === null || after <= before) return;

    var row = el.closest(".match-row, .knockout-match-card");
    if (row) {
      row.classList.remove("ezfx-flash");
      void row.offsetWidth;
      row.classList.add("ezfx-flash");
    }
    if (reduced) return;
    var r = el.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;

    var label = document.createElement("div");
    label.className = "ezfx-goal";
    label.textContent = "هدددف! ⚽🔥";
    label.style.left = cx + "px";
    label.style.top = cy + "px";
    document.body.appendChild(label);
    setTimeout(function () { label.remove(); }, 1300);

    var colors = ["#ff8a5c", "#ffb26b", "#3ddc97", "#f2d5a7", "#c77dff"];
    for (var i = 0; i < 18; i++) {
      var s = document.createElement("span");
      s.className = "ezfx-spark";
      var ang = Math.random() * Math.PI * 2, dist = 46 + Math.random() * 84;
      s.style.left = cx + "px"; s.style.top = cy + "px";
      s.style.background = colors[i % colors.length];
      s.style.setProperty("--dx", Math.cos(ang) * dist + "px");
      s.style.setProperty("--dy", Math.sin(ang) * dist - 34 + "px");
      document.body.appendChild(s);
      (function (node) { setTimeout(function () { node.remove(); }, 900); })(s);
    }
    if (navigator.vibrate) navigator.vibrate(35);
  }, true);

  /* --- Champion confetti --- */
  var confettiFiredFor = "";
  function confetti() {
    if (reduced) return;
    var canvas = document.createElement("canvas");
    canvas.className = "ezfx-confetti";
    canvas.width = innerWidth; canvas.height = innerHeight;
    document.body.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    var colors = ["#ff8a5c", "#ffb26b", "#3ddc97", "#f2d5a7", "#c77dff", "#ffe9d6"];
    var parts = [];
    for (var i = 0; i < 170; i++) {
      parts.push({
        x: Math.random() * canvas.width, y: -30 - Math.random() * canvas.height * 0.35,
        w: 6 + Math.random() * 7, h: 9 + Math.random() * 9,
        vy: 2.2 + Math.random() * 3.4, vx: -1.6 + Math.random() * 3.2,
        rot: Math.random() * Math.PI, vr: -0.14 + Math.random() * 0.28,
        color: colors[i % colors.length]
      });
    }
    var start = performance.now();
    (function frame(now) {
      var t = now - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      parts.forEach(function (p) {
        p.x += p.vx + Math.sin((t / 380) + p.rot) * 1.1;
        p.y += p.vy; p.rot += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.globalAlpha = t > 3400 ? Math.max(0, 1 - (t - 3400) / 900) : 1;
        ctx.fillStyle = p.color; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      if (t < 4400) requestAnimationFrame(frame);
      else canvas.remove();
    })(start);
  }

  function watchChampion() {
    var banner = document.querySelector(
      ".celebration-overlay, .champion-banner"
    );
    if (!banner) return;
    var key = (banner.textContent || "").trim().slice(0, 80);
    if (key && key !== confettiFiredFor) {
      confettiFiredFor = key;
      confetti();
    }
  }
  new MutationObserver(function () { watchChampion(); })
    .observe(document.body, { childList: true, subtree: true });
  watchChampion();

  /* --- Tab entrance + ripples --- */
  document.addEventListener("click", function (ev) {
    var tab = ev.target.closest && ev.target.closest(".tab-btn");
    if (tab) {
      document.body.classList.remove("ezfx-enter");
      void document.body.offsetWidth;
      document.body.classList.add("ezfx-enter");
      setTimeout(function () { document.body.classList.remove("ezfx-enter"); }, 900);
    }
    var btn = ev.target.closest && ev.target.closest(".cta-btn,.spin-btn,.tab-btn,.primary-btn");
    if (btn && !reduced) {
      var r = btn.getBoundingClientRect();
      var ripple = document.createElement("span");
      ripple.className = "ezfx-ripple";
      var size = Math.max(r.width, r.height);
      ripple.style.width = ripple.style.height = size + "px";
      ripple.style.left = (ev.clientX - r.left) + "px";
      ripple.style.top = (ev.clientY - r.top) + "px";
      btn.appendChild(ripple);
      setTimeout(function () { ripple.remove(); }, 650);
    }
  }, true);

  /* --- One-time what's-new --- */
  try {
    if (!localStorage.getItem("ezpa-effects-v1-seen")) {
      setTimeout(function () {
        if (document.querySelector(".ezfx-whatsnew")) return;
        var sheet = document.createElement("div");
        sheet.className = "ezfx-whatsnew";
        sheet.innerHTML =
          "<h2>المؤثرات وصلت ✨</h2>" +
          "<p>جمر الغروب يطفو في الخلفية، وكل هدف ينفجر احتفالًا، ولحظة التتويج تمطر كونفيتي. جرّب تسجّل هدفًا!</p>" +
          "<button type='button'>يلا نشوف 🔥</button>";
        sheet.querySelector("button").addEventListener("click", function () {
          localStorage.setItem("ezpa-effects-v1-seen", "1");
          sheet.remove();
          confetti();
        });
        document.body.appendChild(sheet);
      }, 1400);
    }
  } catch (e) { /* private mode */ }
})();
