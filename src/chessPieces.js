const pieceArt = import.meta.glob("./assets/chess-pieces/*/*.png", {
  eager: true,
  query: "?url",
  import: "default",
});
const pieceTypes = new Set(["p", "r", "n", "b", "q", "k"]);
const pieceStyles = new Set(["neo", "wood", "3d-staunton"]);

export function renderChessPiece(type, color, style = "neo", restingStyle = style) {
  if (!pieceTypes.has(type)) {
    throw new Error(`Missing chess piece artwork: ${type}`);
  }
  if (color !== "w" && color !== "b") throw new Error(`Missing chess piece style: ${color}`);
  if (!pieceStyles.has(style)) throw new Error(`Missing chess piece set: ${style}`);

  const source = pieceArt[`./assets/chess-pieces/${style}/${color}${type}.png`];
  if (!source) throw new Error(`Missing ${color === "w" ? "white" : "black"} ${type} image.`);
  const restingSource = restingStyle !== style && pieceArt[`./assets/chess-pieces/${restingStyle}/${color}${type}.png`];
  return `<img class="piece piece-${type} ${style === "3d-staunton" ? "piece-three-d" : ""} ${color === "w" ? "white-piece" : "black-piece"}" src="${source}"${restingSource ? ` data-resting-src="${restingSource}"` : ""} alt="" aria-hidden="true" draggable="false">`;
}
