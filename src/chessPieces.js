const PIECE_SHAPES = {
  p: {
    body: `<path d="M35 68c4-5 5-11 5-17-5-3-8-8-8-14 0-10 8-18 18-18s18 8 18 18c0 6-3 11-8 14 0 6 1 12 5 17l7 3H28z" />
      <circle cx="50" cy="24" r="13" />`,
    detail: `<path d="M38 57c7 3 17 3 24 0M36 66h28" />`,
  },
  r: {
    body: `<path d="M31 65c4-7 6-16 6-27V29h26v9c0 11 2 20 6 27l5 4H26z" />
      <path d="M28 29V15h11v8h8v-8h11v8h8v-8h11v14z" />`,
    detail: `<path d="M34 34h32M38 60h24M39 40v16m22-16v16" />`,
  },
  n: {
    body: `<path d="M27 68c5-7 8-15 10-24 2-10 7-20 19-30l3 13 10 5 12 13-7 7c1 6 4 11 9 16l2 4H24z" />`,
    detail: `<path d="M39 47c7 2 12 2 18-1M38 53c7 2 13 2 20-1M55 39c5 1 10 0 14-3" />
      <circle cx="60" cy="38" r="2" fill="#17181d" stroke="none" />`,
  },
  b: {
    body: `<path d="M34 68c5-7 8-14 9-22-7-5-11-12-11-20 0-11 8-19 18-25 10 6 18 14 18 25 0 8-4 15-11 20 1 8 4 15 9 22l6 3H28z" />`,
    detail: `<path d="m41 48 18-21M46 63h8M44 55c4 2 8 2 12 0" />`,
  },
  q: {
    body: `<path d="M34 68c5-7 7-15 7-23l-9-17 13 9 5-16 5 16 13-9-9 17c0 8 2 16 7 23l6 3H28z" />
      <circle cx="32" cy="25" r="5" /><circle cx="50" cy="17" r="5" /><circle cx="68" cy="25" r="5" />`,
    detail: `<path d="M39 59c6 3 16 3 22 0M38 65h24" />`,
  },
  k: {
    body: `<path d="M34 68c5-8 7-16 7-25V33h18v10c0 9 2 17 7 25l6 3H28z" />
      <path d="M46 25V12h8v13h13v8H54v13h-8V33H33v-8z" />`,
    detail: `<path d="M40 60h20M41 52h18M42 43h16" />`,
  },
};

const PIECE_FINISHES = {
  w: {
    stops: ["#5d5e66", "#ffffff", "#d4d4d5", "#85868b", "#f7f7f7", "#a9aaae", "#ffffff", "#696a70"],
    top: ["#ffffff", "#dddddf", "#999a9f", "#f5f5f5"],
    edge: "#6d6e74",
    shine: "#ffffff",
    shadow: "#35363b",
  },
  b: {
    stops: ["#030304", "#67686c", "#28292d", "#08090b", "#54555a", "#17181b", "#85868b", "#020203"],
    top: ["#77787d", "#303135", "#0c0d0f", "#48494d"],
    edge: "#b5b6bd",
    shine: "#f4f4f6",
    shadow: "#000000",
  },
};

export function renderChessPiece(type, color, square) {
  const shape = PIECE_SHAPES[type];
  if (!shape) throw new Error(`Missing chess piece artwork: ${type}`);

  const finish = PIECE_FINISHES[color];
  const id = `${color}-${type}-${square}`;
  const metalId = `metal-${id}`;
  const topId = `top-${id}`;
  const shadowId = `shadow-${id}`;

  return `<svg class="piece ${color === "w" ? "white-piece" : "black-piece"}" viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <linearGradient id="${metalId}" x1="0" y1="0" x2="1" y2="0">
        ${finish.stops.map((stop, index) => `<stop offset="${index / (finish.stops.length - 1)}" stop-color="${stop}" />`).join("")}
      </linearGradient>
      <linearGradient id="${topId}" x1="0" y1="0" x2="0" y2="1">
        ${finish.top.map((stop, index) => `<stop offset="${index / (finish.top.length - 1)}" stop-color="${stop}" />`).join("")}
      </linearGradient>
      <radialGradient id="${shadowId}" cx=".35" cy=".2" r=".9">
        <stop offset="0" stop-color="${finish.shadow}" stop-opacity=".25" />
        <stop offset="1" stop-color="${finish.shadow}" stop-opacity=".9" />
      </radialGradient>
    </defs>
    <ellipse cx="50" cy="91" rx="33" ry="6" fill="url(#${shadowId})" />
    <path d="M18 81c0-6 14-10 32-10s32 4 32 10v4c0 5-14 9-32 9s-32-4-32-9z" fill="url(#${metalId})" stroke="${finish.edge}" stroke-width="1.5" />
    <path d="M20 78c4-4 16-7 30-7s26 3 30 7c-4 4-16 7-30 7s-26-3-30-7z" fill="url(#${topId})" stroke="${finish.edge}" stroke-width="1.2" />
    <path d="M25 73c0-4 11-7 25-7s25 3 25 7v4c0 4-11 7-25 7s-25-3-25-7z" fill="url(#${metalId})" stroke="${finish.edge}" stroke-width="1.4" />
    <path d="M27 70c4-3 13-5 23-5s19 2 23 5c-4 3-13 5-23 5s-19-2-23-5z" fill="url(#${topId})" stroke="${finish.edge}" stroke-width="1" />
    <path d="M29 70c6 2 12 3 21 3s15-1 21-3" fill="none" stroke="${finish.shine}" stroke-opacity=".7" stroke-width="1.2" />
    <g fill="url(#${metalId})" stroke="${finish.edge}" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round">
      ${shape.body}
    </g>
    <g fill="none" stroke="${finish.shine}" stroke-opacity=".78" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">
      ${shape.detail}
    </g>
    <path d="M34 67c4 2 9 3 16 3" fill="none" stroke="${finish.shine}" stroke-opacity=".6" stroke-width="1.4" stroke-linecap="round" />
  </svg>`;
}
