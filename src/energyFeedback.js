export function cursedEnergyChange(previous, current) {
  const amount = previous === undefined ? 0 : current - previous;
  const label = amount > 0 ? `+${amount}` : amount < 0 ? `−${-amount}` : "";
  return { amount, label };
}
