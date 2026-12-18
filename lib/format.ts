// Display formats. Pure module.

/**
 * Naira as "N" plus digits with thousands separators, e.g. N1,500.
 * The ₦ glyph is avoided: it may not render on old phones.
 */
export function formatNaira(amount: number): string {
  const [whole, kobo] = amount.toFixed(2).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return kobo === "00" ? `N${grouped}` : `N${grouped}.${kobo}`;
}
