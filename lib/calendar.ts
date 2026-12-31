import NepaliDate from "nepali-date-converter";

export function shift(day: Date, delta: number) {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate()+delta, 12);
}

export function bs(day: Date) {
  try { return new NepaliDate(day) }
  catch { return null } // The converter has a finite table of month lengths.
}

export function monthDays(day: Date, nepali: boolean) {
  const n = nepali ? bs(day) : null;
  const first = shift(day, 1 - (n?.getBS().date ?? day.getDate()));
  const days = [first];
  for (let i=1; i<=32; i++) {
    const next = shift(first,i);
    if (n ? bs(next)?.getBS().month !== n.getBS().month : next.getMonth() !== first.getMonth()) break;
    days.push(next);
  }
  return days;
}
