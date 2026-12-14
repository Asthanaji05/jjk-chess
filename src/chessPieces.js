const PIECE_SHAPES = {
  p: {
    body: `<ellipse cx="50" cy="87" rx="31" ry="8" />
      <path d="M22 83h56v7H22zM30 77h40v7H30z" />
      <path d="M34 76c4-5 6-10 5-16-1-8 3-15 11-18 8 3 12 10 11 18-1 6 1 11 5 16z" />
      <circle cx="50" cy="27" r="14" />`,
    detail: `<path d="M29 82h42M39 69c5 3 17 3 22 0" />`,
  },
  r: {
    body: `<ellipse cx="50" cy="87" rx="32" ry="8" />
      <path d="M20 82h60v8H20zM27 76h46v7H27z" />
      <path d="M31 38h38l-3 38H34zM28 22h12v13H28zM44 22h12v13H44zM60 22h12v13H60z" />`,
    detail: `<path d="M34 42h32M36 72h28" />`,
  },
  n: {
    body: `<ellipse cx="50" cy="87" rx="31" ry="8" />
      <path d="M21 82h58v8H21zM29 76h42v7H29z" />
      <path d="M31 75c6-8 8-18 12-29 3-8 9-16 20-23l2 15 11 8-8 9c2 6 4 13 8 20H31z" />`,
    detail: `<path d="m51 43 7 3-7 5z" fill="#171827" stroke="none"/><path d="M49 40c5 2 9 2 14 0" />`,
  },
  b: {
    body: `<ellipse cx="50" cy="87" rx="31" ry="8" />
      <path d="M21 82h58v8H21zM29 76h42v7H29z" />
      <path d="M35 76c4-8 9-15 10-24-8-7-10-17-2-26 3-4 6-9 7-15 2 7 5 11 9 16 7 10 4 19-4 26 1 9 6 16 10 23z" />`,
    detail: `<path d="m39 55 22-21M45 70h10" />`,
  },
  q: {
    body: `<ellipse cx="50" cy="87" rx="32" ry="8" />
      <path d="M19 82h62v8H19zM27 76h46v7H27z" />
      <path d="m30 70 6-27 14 12 14-12 6 27z" />
      <path d="m29 39 7 4 14 12 14-12 7-4-7 29H36z" />
      <circle cx="29" cy="35" r="6"/><circle cx="50" cy="49" r="6"/><circle cx="71" cy="35" r="6"/>
      <circle cx="36" cy="25" r="5"/><circle cx="64" cy="25" r="5"/>`,
    detail: `<path d="m37 45 4 22m22-22-4 22M50 55v12" />`,
  },
  k: {
    body: `<ellipse cx="50" cy="87" rx="32" ry="8" />
      <path d="M19 82h62v8H19zM27 76h46v7H27z" />
      <path d="M35 72c5-9 8-19 8-29h14c0 10 3 20 8 29z" />
      <path d="M46 15h8v13h13v8H54v13h-8V36H33v-8h13z" />`,
    detail: `<path d="M39 68h22M40 60h20M43 32h14" />`,
  },
};

const PIECE_FINISHES = {
  w: {
    highlight: "#ffffff",
    mid: "#d9def2",
    base: "#8c94b8",
    shadow: "#484866",
    edge: "#f5f5ff",
    shine: "#ffffff",
  },
  b: {
    highlight: "#ded3ff",
    mid: "#8a78c0",
    base: "#41345f",
    shadow: "#151323",
    edge: "#c5b2ff",
    shine: "#f6efff",
  },
};

export function renderChessPiece(type, color, square) {
  const shape = PIECE_SHAPES[type];
  if (!shape) throw new Error(`Missing chess piece artwork: ${type}`);

  const finish = PIECE_FINISHES[color];
  const gradientId = `piece-${color}-${type}-${square}`;
  const edgeId = `edge-${color}-${type}-${square}`;

  return `<svg class="piece ${color === "w" ? "white-piece" : "black-piece"}" viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <linearGradient id="${gradientId}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${finish.highlight}" />
        <stop offset=".38" stop-color="${finish.mid}" />
        <stop offset=".72" stop-color="${finish.base}" />
        <stop offset="1" stop-color="${finish.shadow}" />
      </linearGradient>
      <linearGradient id="${edgeId}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="${finish.shadow}" />
        <stop offset=".28" stop-color="${finish.shine}" />
        <stop offset=".7" stop-color="${finish.base}" />
        <stop offset="1" stop-color="${finish.highlight}" />
      </linearGradient>
    </defs>
    <g fill="url(#${gradientId})" stroke="url(#${edgeId})" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">
      ${shape.body}
    </g>
    <g fill="none" stroke="${finish.shine}" stroke-opacity=".72" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      ${shape.detail}
    </g>
  </svg>`;
}
