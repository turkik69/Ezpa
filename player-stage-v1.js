/* EZPA Player Stage v1 — animated warm-up stage for player cards.
   Photos are registered by name in EZPA_PLAYER_PHOTOS below. When a
   player has a photo, their rating card shows it, and tapping the card
   opens a stage where the player's face sits on an animated body in
   their team kit, doing warm-up exercises (jumping jacks, arm circles,
   leg swings, high knees). Presentation only, no data writes.
   To add a player: drop the photo in players/ and add an entry:
   "اسم اللاعب": { photo: "players/name.jpg", number: 10,
                   kit: { shirt:"#c8102e", shorts:"#ffffff",
                          socks:"#c8102e", trim:"#ffffff" } } */
(() => {
  "use strict";
  const PHOTOS = {
    // تُضاف صور اللاعبين هنا بأسمائهم كما تظهر في التصنيف
  };
  window.EZPA_PLAYER_PHOTOS = PHOTOS;
  const entryFor = (name) => PHOTOS[String(name || "").trim()] || null;

  function stageSvg(p, entry) {
    const kit = Object.assign(
      { shirt: "#ff8a5c", shorts: "#2b1238", socks: "#ff8a5c", trim: "#ffe9d6" },
      entry.kit || {}
    );
    const number = entry.number ?? p.overall;
    return `
    <svg class="ezps-body" viewBox="0 0 300 380" role="img" aria-label="${p.name} يتحمى">
      <ellipse class="ezps-shadow" cx="150" cy="356" rx="72" ry="12"/>
      <g class="ezps-figure">
        <g class="ezps-leg ezps-leg-l">
          <rect x="126" y="238" width="20" height="58" rx="9" fill="#c98d64"/>
          <rect x="126" y="286" width="20" height="42" rx="8" fill="${kit.socks}"/>
          <path d="M122 328 h34 a8 8 0 0 1 8 8 v4 h-42 z" fill="#1c1c22"/>
        </g>
        <g class="ezps-leg ezps-leg-r">
          <rect x="154" y="238" width="20" height="58" rx="9" fill="#c98d64"/>
          <rect x="154" y="286" width="20" height="42" rx="8" fill="${kit.socks}"/>
          <path d="M150 328 h34 a8 8 0 0 1 8 8 v4 h-42 z" fill="#1c1c22"/>
        </g>
        <path d="M112 196 h76 l6 52 h-34 l-10-26 -10 26 h-34 z" fill="${kit.shorts}"/>
        <g class="ezps-arm ezps-arm-l">
          <path d="M116 122 L78 176 a10 10 0 1 0 16 12 L126 140 z" fill="#c98d64"/>
          <path d="M118 116 L94 148 l20 14 14-24 z" fill="${kit.shirt}"/>
        </g>
        <g class="ezps-arm ezps-arm-r">
          <path d="M184 122 L222 176 a10 10 0 1 1 -16 12 L174 140 z" fill="#c98d64"/>
          <path d="M182 116 L206 148 l-20 14 -14-24 z" fill="${kit.shirt}"/>
        </g>
        <path d="M112 108 q38 -16 76 0 l8 92 q-46 12 -92 0 z" fill="${kit.shirt}"/>
        <path d="M112 108 q38 -16 76 0 l2 18 q-40 -14 -80 0 z" fill="${kit.trim}" opacity=".85"/>
        <text x="150" y="176" text-anchor="middle" class="ezps-number" fill="${kit.trim}">${number}</text>
        <rect x="140" y="86" width="20" height="22" rx="8" fill="#c98d64"/>
        <clipPath id="ezps-face-clip"><circle cx="150" cy="58" r="34"/></clipPath>
        <image href="${entry.photo}" x="104" y="12" width="92" height="92"
               preserveAspectRatio="xMidYMid slice" clip-path="url(#ezps-face-clip)"/>
        <circle cx="150" cy="58" r="34" fill="none" stroke="${kit.trim}" stroke-width="3"/>
      </g>
      <g class="ezps-ball">
        <circle cx="228" cy="338" r="17" fill="#fff"/>
        <path d="M228 326 l7 6 -3 9 h-8 l-3-9 z M215 334 l6 2 M241 334 l-6 2 M222 350 l4-6 M234 350 l-4-6" stroke="#222" stroke-width="2.4" fill="none"/>
      </g>
    </svg>`;
  }

  function show(p) {
    const entry = entryFor(p.name);
    if (!entry) return false;
    const backdrop = document.createElement("div");
    backdrop.className = "ezps-backdrop";
    backdrop.innerHTML =
      '<div class="ezps-stage" role="dialog" aria-modal="true" aria-label="مسرح ' + p.name + '">' +
      '<div class="ezps-lights" aria-hidden="true"></div>' +
      '<p class="ezps-kicker">يتحمى للمباراة 🔥</p>' +
      stageSvg(p, entry) +
      '<h2 class="ezps-name">' + p.nameHtml + "</h2>" +
      '<p class="ezps-meta">التقييم ' + p.overall + " · " + p.levelName + " · التصنيف " + p.rating + "</p>" +
      '<div class="ezps-stats"><span>' + p.w + " فوز</span><span>" + p.d + " تعادل</span><span>" + p.l + " خسارة</span></div>" +
      '<button type="button" class="ezps-close">إغلاق</button></div>';
    const close = () => backdrop.remove();
    backdrop.querySelector(".ezps-close").addEventListener("click", close);
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
    document.body.appendChild(backdrop);
    if (navigator.vibrate) navigator.vibrate(12);
    return true;
  }

  window.EzpaPlayerStage = Object.freeze({ show, entryFor });
})();
