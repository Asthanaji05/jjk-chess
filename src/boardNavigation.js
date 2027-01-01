const arrowOffsets = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

export function squareInArrowDirection(square, key, flipped) {
  if (!Object.hasOwn(arrowOffsets, key)) return null;
  const [fileOffset, rankOffset] = arrowOffsets[key];
  const direction = flipped ? -1 : 1;
  const file = square.charCodeAt(0) - 97 + direction * fileOffset;
  const rank = Number(square[1]) + direction * rankOffset;
  if (file < 0 || file > 7 || rank < 1 || rank > 8) return null;
  return `${String.fromCharCode(97 + file)}${rank}`;
}
