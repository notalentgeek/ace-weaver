// Writes dates as text.

/** Return the local calendar date of `now` as `YYYY-MM-DD`. */
export function localDate(now) {
  const pad = (n) => String(n).padStart(2, "0");

  const [month, day] = [now.getMonth() + 1, now.getDate()];

  return `${now.getFullYear()}-${pad(month)}-${pad(day)}`;
}
