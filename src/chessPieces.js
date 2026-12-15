const PIECE_SHAPES = {
  p: {
    body: `<path d="M38 82c5-8 7-17 7-27-5-2-8-5-8-9 0-4 5-7 13-7s13 3 13 7c0 4-3 7-8 9 0 10 2 19 7 27z" />
      <circle cx="50" cy="34" r="11" />`,
    detail: `<path d="M43 56c4 2 10 2 14 0M47 31a5 5 0 0 1 5-4M41 78c5 2 13 2 18 0" />`,
  },
  r: {
    body: `<path d="M31 34V20h8v7h7v-7h8v7h7v-7h8v14c0 4-3 7-8 8l2 18c1 9 4 16 9 22H28c5-6 8-13 9-22l2-18c-5-1-8-4-8-8z" />`,
    detail: `<path d="M35 35c8 2 22 2 30 0M39 62c7 2 15 2 22 0M42 43l1 14m14-14-1 14" />`,
  },
  n: {
    body: `<path d="M28 82c6-8 10-17 10-26-5-4-7-9-6-14l8 4 1-10 8 5 4-11 8 6 6-2 6 9 8 4-7 6c5 1 8 4 8 7-3 6-9 9-17 10 0 5 4 9 10 12l4 4z" />`,
    detail: `<path d="M39 51c4-5 6-11 7-17m1 22c7 2 13 1 19-2m-13-15c5 2 10 2 15 0" />
      <circle cx="67" cy="42" r="1.8" fill="#141620" stroke="none" />`,
  },
  b: {
    body: `<path d="M34 82c6-9 9-19 10-29-7-4-11-10-11-17 0-9 7-17 17-24 10 7 17 15 17 24 0 7-4 13-11 17 1 10 4 20 10 29z" />`,
    detail: `<path d="m43 47 16-22M46 54c3 2 5 2 8 0M40 78c6 2 14 2 20 0" />`,
  },
  q: {
    body: `<path d="M34 38 41 31 46 38 50 23 55 38 61 31 68 38c-1 7-5 11-11 15-1 9 2 19 9 29H34c7-10 10-20 9-29-5-4-8-8-9-15z" />
      <circle cx="34" cy="26" r="4" /><circle cx="44" cy="20" r="4" />
      <circle cx="56" cy="20" r="4" /><circle cx="68" cy="26" r="4" />`,
    detail: `<path d="M40 61c6 3 14 3 20 0M38 78c8 2 16 2 24 0" />`,
  },
  k: {
    body: `<path d="M38 82c5-8 7-17 7-27-6-3-9-7-9-13 0-7 6-12 14-12s14 5 14 12c0 6-3 10-9 13 0 10 2 19 7 27z" />
      <path d="M47 30V18h-8v-6h8V4h6v8h8v6h-8v12z" />`,
    detail: `<path d="M43 55c4 2 10 2 14 0M40 78c7 2 13 2 20 0" />`,
  },
};

const PIECE_STYLES = {
  w: {
    fill: "#f4f1e9",
    outline: "#11131e",
    detail: "#575661",
  },
  b: {
    fill: "#111319",
    outline: "#bfc0c8",
    detail: "#e7e7ec",
  },
};

const PEDESTAL = `<path d="M28 84c0-4 10-6 22-6s22 2 22 6v3c0 3-10 5-22 5s-22-2-22-5z" />
  <path d="M24 89c0-4 12-6 26-6s26 2 26 6v3c0 3-12 5-26 5s-26-2-26-5z" />`;

export function renderChessPiece(type, color, square) {
  const shape = PIECE_SHAPES[type];
  if (!shape) throw new Error(`Missing chess piece artwork: ${type}`);

  const style = PIECE_STYLES[color];
  if (!style) throw new Error(`Missing chess piece style: ${color}`);

  return `<svg class="piece ${color === "w" ? "white-piece" : "black-piece"}" viewBox="0 0 100 100" data-square="${square}" aria-hidden="true">
    <g fill="${style.fill}" stroke="${style.outline}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
      ${PEDESTAL}
      ${shape.body}
    </g>
    <g fill="none" stroke="${style.detail}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="${color === "w" ? ".68" : ".72"}">
      ${shape.detail}
    </g>
  </svg>`;
}
