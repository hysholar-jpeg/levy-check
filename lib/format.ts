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

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Date and time on the phone's own clock, as day/month/year and 24-hour time
 * (the Nigerian way), e.g. 19/12/2026, 09:05. Numbers only, so it reads the
 * same in English and Yoruba (many phones have no Yoruba month names).
 */
export function formatDateTime(date: Date): string {
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** A YYYY-MM-DD day as day/month/year, e.g. 26/12/2026. Anything else is left as it is. */
export function formatDay(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : day;
}
