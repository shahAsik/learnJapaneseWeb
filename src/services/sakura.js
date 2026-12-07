const BLOSSOM_KEY = "jlpt_sakura_blossoms_on";
const LIGHT_COLORS = ["#ffd6e4", "#f9b8ce", "#fce4ec", "#f5a0bd", "#ffe8f0"];
// Vintage Ukiyo-e Dragon & Sakura palette (antique peach-coral & warm parchment gold)
const DARK_COLORS = ["#e89c8a", "#f0b3a2", "#d98472", "#e5a693", "#e8be72"];

function getPalette() {
  const isDark = document.body.classList.contains("dark");
  return isDark
    ? {
        colors: DARK_COLORS,
        stroke: "#8f4a3c",
        center: "#b84a39",
        stamen: "#f5c869",
        opacity: "0.78",
        bark: "#3e271e",
        barkLight: "#59392b",
        bud: "#d97a68"
      }
    : {
        colors: LIGHT_COLORS,
        stroke: "#e28aa6",
        center: "#c93b63",
        stamen: "#f5b841",
        opacity: "0.96",
        bark: "#4d2c36",
        barkLight: "#704250",
        bud: "#ee88a7"
      };
}

// Reusable 5-petal notched Sakura flower group at (x, y) with scale & rotation
function flowerGroup(x, y, scale, rot, fill, pal) {
  const petals = [0, 72, 144, 216, 288].map(deg => `
    <g transform="rotate(${deg})">
      <path d="M0 -2 C-9 -14 -13 -30 -7 -40 C-4 -44 -2 -41 0 -36 C2 -41 4 -44 7 -40 C13 -30 9 -14 0 -2 Z"
            fill="${fill}" stroke="${pal.stroke}" stroke-width="1.1"/>
    </g>
  `).join("");
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${scale})" opacity="${pal.opacity}">
    ${petals}
    <circle cx="0" cy="0" r="6.2" fill="${pal.center}" opacity="0.88"/>
    <line x1="0" y1="0" x2="-6" y2="-9" stroke="${pal.center}" stroke-width="1.2"/>
    <line x1="0" y1="0" x2="6" y2="-9" stroke="${pal.center}" stroke-width="1.2"/>
    <line x1="0" y1="0" x2="9" y2="3" stroke="${pal.center}" stroke-width="1.2"/>
    <line x1="0" y1="0" x2="-9" y2="3" stroke="${pal.center}" stroke-width="1.2"/>
    <line x1="0" y1="0" x2="0" y2="-11" stroke="${pal.center}" stroke-width="1.2"/>
    <circle cx="-6" cy="-9.5" r="1.7" fill="${pal.stamen}"/>
    <circle cx="6" cy="-9.5" r="1.7" fill="${pal.stamen}"/>
    <circle cx="9.5" cy="3" r="1.7" fill="${pal.stamen}"/>
    <circle cx="-9.5" cy="3" r="1.7" fill="${pal.stamen}"/>
    <circle cx="0" cy="-11.5" r="1.7" fill="${pal.stamen}"/>
  </g>`;
}

// Small unopened Sakura flower bud
function budGroup(x, y, rot, pal) {
  return `<g transform="translate(${x} ${y}) rotate(${rot})">
    <path d="M0 0 C-4 -5 -4 -12 0 -15 C4 -12 4 -5 0 0 Z" fill="${pal.bud}" stroke="${pal.stroke}" stroke-width="0.7"/>
    <path d="M-2.5 0 Q0 -4 2.5 0" fill="${pal.bark}" opacity="0.85"/>
  </g>`;
}

function sakuraFlowerSVG(petalColor, pal) {
  return `<svg viewBox="-50 -50 100 100" width="100%" height="100%" fill="none">
    ${flowerGroup(0, 0, 1, 0, petalColor, pal)}
  </svg>`;
}

function sakuraPetalSVG(color, pal) {
  return `<svg viewBox="0 0 28 36" width="100%" height="100%" fill="none">
    <path d="M14 3 C18 7 24 14 22 24 C20 31 16 34 14 29 C12 34 8 31 6 24 C4 14 10 7 14 3 Z"
          fill="${color}" stroke="${pal.stroke}" stroke-width="0.7" opacity="${pal.opacity}"/>
    <path d="M14 8 C14 15 14 22 14 28" stroke="#ffffff" stroke-opacity="0.45" stroke-width="1"/>
  </svg>`;
}

// Sweeping Side Sakura Branch (top-left & mirrored top-right — real branches, twigs & 5-petal flowers!)
function sideTopBranchSVG(pal) {
  const c = pal.colors;
  const flowers = [
    [42, 34, 0.44, 15, c[0]], [72, 48, 0.36, -20, c[1]], [105, 56, 0.48, 8, c[2]],
    [138, 66, 0.40, 32, c[0]], [168, 82, 0.46, -12, c[3]], [205, 102, 0.38, 22, c[1]],
    [234, 122, 0.34, -28, c[4]], [126, 30, 0.34, 10, c[4]], [158, 42, 0.38, -18, c[1]],
    [192, 58, 0.32, 25, c[0]], [84, 86, 0.36, -10, c[2]], [116, 108, 0.42, 18, c[0]],
    [146, 128, 0.34, -22, c[3]], [28, 96, 0.38, 12, c[1]], [52, 134, 0.42, -14, c[0]],
    [82, 162, 0.34, 28, c[2]], [26, 178, 0.36, -8, c[3]], [62, 204, 0.32, 16, c[4]]
  ].map(f => flowerGroup(...f, pal)).join("");

  const buds = [
    [252, 134, 58], [218, 68, 42], [164, 144, 65], [102, 178, 52], [80, 220, 48]
  ].map(b => budGroup(...b, pal)).join("");

  return `<svg viewBox="0 0 320 340" width="100%" height="100%" fill="none">
    <!-- Main sweeping branch + secondary fork + fine twigs -->
    <path d="M-8,14 C55,34 128,58 192,94 C220,110 242,126 262,144" stroke="${pal.bark}" stroke-width="7.5" stroke-linecap="round"/>
    <path d="M78,44 C122,36 164,42 214,66" stroke="${pal.bark}" stroke-width="4.2" stroke-linecap="round"/>
    <path d="M52,36 C86,78 120,112 162,142" stroke="${pal.bark}" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M-6,98 C34,122 68,150 104,182" stroke="${pal.bark}" stroke-width="5.2" stroke-linecap="round"/>
    <path d="M22,122 C44,162 62,196 82,224" stroke="${pal.barkLight}" stroke-width="3" stroke-linecap="round"/>
    <path d="M138,66 C158,52 174,40 192,32" stroke="${pal.barkLight}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M180,88 C196,112 208,128 220,148" stroke="${pal.barkLight}" stroke-width="2.2" stroke-linecap="round"/>
    ${buds}
    ${flowers}
  </svg>`;
}

// Mid-side slender Sakura branch peeking from left/right margin
function sideMidBranchSVG(pal) {
  const c = pal.colors;
  const flowers = [
    [26, 62, 0.36, 12, c[1]], [58, 76, 0.42, -16, c[0]], [92, 92, 0.34, 24, c[2]],
    [122, 114, 0.30, -10, c[4]], [48, 118, 0.34, 18, c[3]], [78, 146, 0.32, -22, c[0]]
  ].map(f => flowerGroup(...f, pal)).join("");
  const buds = [[142, 128, 56], [96, 160, 48], [108, 70, 35]].map(b => budGroup(...b, pal)).join("");

  return `<svg viewBox="0 0 220 240" width="100%" height="100%" fill="none">
    <path d="M-8,52 C38,66 86,86 138,124" stroke="${pal.bark}" stroke-width="5" stroke-linecap="round"/>
    <path d="M36,70 C54,108 72,138 96,162" stroke="${pal.barkLight}" stroke-width="3" stroke-linecap="round"/>
    <path d="M68,82 C84,74 96,70 110,68" stroke="${pal.barkLight}" stroke-width="2.2" stroke-linecap="round"/>
    ${buds}
    ${flowers}
  </svg>`;
}

// Bottom Sakura Trees (real forked trunks, slender branches, twigs & clusters of 5-petal flowers — ZERO round blobs!)
function bottomSakuraTreesSVG(pal) {
  const c = pal.colors;

  function treeCluster(ox, flip = false) {
    const tr = flip ? `translate(${ox} 0) scale(-1 1)` : `translate(${ox} 0)`;
    const fl = [
      [118, 126, 0.42, 10, c[0]], [148, 104, 0.46, -15, c[1]], [184, 96, 0.40, 22, c[2]],
      [218, 114, 0.44, -8, c[0]], [254, 126, 0.36, 18, c[3]], [286, 142, 0.34, -24, c[4]],
      [88, 142, 0.38, 25, c[1]], [58, 134, 0.42, -12, c[0]], [30, 152, 0.36, 14, c[2]],
      [162, 134, 0.36, -20, c[4]], [204, 146, 0.38, 12, c[1]], [238, 158, 0.32, -16, c[0]],
      [126, 86, 0.34, 28, c[3]], [168, 72, 0.36, -10, c[0]], [210, 80, 0.32, 16, c[4]],
      [318, 168, 0.34, 8, c[1]], [346, 158, 0.30, -18, c[0]], [372, 174, 0.28, 20, c[2]],
      [66, 174, 0.32, -14, c[3]], [102, 168, 0.30, 22, c[4]]
    ].map(f => flowerGroup(...f, pal)).join("");

    const bd = [
      [174, 56, -8], [234, 72, 24], [302, 134, 48], [386, 166, 52],
      [18, 140, -42], [116, 72, -18], [268, 112, 34]
    ].map(b => budGroup(...b, pal)).join("");

    return `<g transform="${tr}">
      <!-- Main gnarled sakura trunk -->
      <path d="M168,262 C170,224 176,198 172,170 C169,148 156,130 138,108" stroke="${pal.bark}" stroke-width="11" stroke-linecap="round"/>
      <!-- Sweeping right bough -->
      <path d="M172,184 C202,158 240,140 298,132" stroke="${pal.bark}" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M222,152 C244,132 260,120 272,108" stroke="${pal.barkLight}" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M196,164 C204,126 212,102 232,72" stroke="${pal.bark}" stroke-width="4.2" stroke-linecap="round"/>
      <!-- Sweeping left bough -->
      <path d="M168,176 C134,154 92,144 22,142" stroke="${pal.bark}" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M112,152 C92,130 74,116 54,106" stroke="${pal.barkLight}" stroke-width="3" stroke-linecap="round"/>
      <!-- Upper crown twigs -->
      <path d="M150,124 C158,98 166,78 174,56" stroke="${pal.bark}" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M144,114 C132,96 124,84 116,72" stroke="${pal.barkLight}" stroke-width="2.6" stroke-linecap="round"/>
      <!-- Secondary slender sapling beside main tree -->
      <path d="M326,262 C328,228 332,204 342,178 C350,164 366,160 386,166" stroke="${pal.bark}" stroke-width="5.2" stroke-linecap="round"/>
      <path d="M334,202 C318,186 306,174 292,166" stroke="${pal.barkLight}" stroke-width="2.8" stroke-linecap="round"/>
      <!-- Small foreground left twig -->
      <path d="M46,262 C50,232 54,208 66,184 M52,216 C36,200 22,190 8,182" stroke="${pal.barkLight}" stroke-width="4.2" stroke-linecap="round"/>
      ${bd}
      ${fl}
    </g>`;
  }

  return `<svg viewBox="0 0 1440 260" preserveAspectRatio="xMidYMax slice" width="100%" height="100%" fill="none">
    ${treeCluster(0, false)}
    ${treeCluster(1440, true)}
  </svg>`;
}

let enabled = localStorage.getItem(BLOSSOM_KEY) !== "false";

export function isSakuraEnabled() {
  return enabled;
}

export function renderSakura() {
  const bg = document.getElementById("sakuraBgLayer");
  const fg = document.getElementById("sakuraFgLayer");
  if (!bg || !fg) return;
  bg.innerHTML = "";
  fg.innerHTML = "";
  if (!enabled) return;

  const pal = getPalette();

  // 1. Full-page slowly FALLING mix of 5-petal Sakura flowers & petals (top → bottom, z-index: 0 behind cards)
  const bgCount = 34;
  for (let i = 0; i < bgCount; i++) {
    const el = document.createElement("div");
    el.className = "sakura-drift";
    const isFlower = i % 3 === 0 || i % 5 === 0;
    const size = isFlower ? (22 + (i % 4) * 6) : (12 + (i % 4) * 4);
    el.style.width = size + "px";
    el.style.height = (isFlower ? size : Math.round(size * 1.25)) + "px";
    el.style.left = ((i * 100 / bgCount) + (i % 4) * 1.6) % 97 + "%";
    el.style.animation = `${i % 2 === 0 ? "sakuraDriftA" : "sakuraDriftB"} ${28 + (i % 6) * 4.8}s linear infinite`;
    el.style.animationDelay = -(i * 1.9) + "s";
    const col = pal.colors[i % pal.colors.length];
    el.innerHTML = isFlower ? sakuraFlowerSVG(col, pal) : sakuraPetalSVG(col, pal);
    bg.appendChild(el);
  }

  // 2. Gentle FALLING margin petals/flowers along outer 0-3% & 95-98% (never over text!)
  for (let j = 0; j < 10; j++) {
    const el = document.createElement("div");
    el.className = "sakura-drift";
    const isFlower = j % 3 === 0;
    const size = isFlower ? 20 : 14;
    el.style.width = size + "px";
    el.style.height = (isFlower ? size : 18) + "px";
    el.style.left = (j % 2 === 0) ? (0.4 + (j % 3) * 0.9) + "%" : (95.2 + (j % 3) * 0.9) + "%";
    el.style.animation = `${j % 2 === 0 ? "sakuraDriftA" : "sakuraDriftB"} ${32 + (j % 4) * 5}s linear infinite`;
    el.style.animationDelay = -(j * 4.2) + "s";
    el.innerHTML = isFlower ? sakuraFlowerSVG(pal.colors[j % pal.colors.length], pal) : sakuraPetalSVG(pal.colors[j % pal.colors.length], pal);
    fg.appendChild(el);
  }
}

export function toggleSakura() {
  enabled = !enabled;
  localStorage.setItem(BLOSSOM_KEY, String(enabled));
  renderSakura();
  return enabled;
}

export function initSakura() {
  renderSakura();
}
