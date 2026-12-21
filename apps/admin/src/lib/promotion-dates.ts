export const PROMOTION_DATE_MIN = "2000-01-01T00:00";
export const PROMOTION_DATE_MAX = "2100-12-31T23:59";

export function parsePromotionDateTime(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match || value < PROMOTION_DATE_MIN || value > PROMOTION_DATE_MAX) return null;

  const [, year, month, day, hour, minute] = match;
  const date = new Date(value);
  if (
    !Number.isFinite(date.getTime()) ||
    date.getFullYear() !== Number(year) ||
    date.getMonth() + 1 !== Number(month) ||
    date.getDate() !== Number(day) ||
    date.getHours() !== Number(hour) ||
    date.getMinutes() !== Number(minute)
  ) {
    return null;
  }

  return date;
}

export function isValidPromotionWindow(startsAt: string, endsAt: string): boolean {
  const start = parsePromotionDateTime(startsAt);
  const end = parsePromotionDateTime(endsAt);
  return Boolean(start && end && end > start);
}
