// "Sun, 14 Mar" for the given day of the trip; empty when the trip has no usable start date.
export function getDayDate(startDate: string | undefined, day: number): string {
  const date = new Date(`${startDate?.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return '';
  date.setUTCDate(date.getUTCDate() + day - 1);
  return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
}
