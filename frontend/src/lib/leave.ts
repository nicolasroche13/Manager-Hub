/** Calcul des congés et des repos obligatoires. Jours ouvrés français, du lundi au vendredi. */
import { addDays } from "./dates.ts";
import type { Data, Leave, Person } from "./types.ts";

/** Repos à poser chaque mois par les personnes concernées. */
export const REST_PER_MONTH = 2;

const pad = (n: number) => String(n).padStart(2, "0");
const cache = new Map<number, Map<string, string>>();

/** Jours fériés de métropole, avec Pâques selon l'algorithme de Meeus. */
export function holidays(year: number) {
  const known = cache.get(year);
  if (known) return known;
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  const easter = `${year}-${pad(Math.floor(n / 31))}-${pad((n % 31) + 1)}`;
  const days = new Map([
    [`${year}-01-01`, "Jour de l’An"], [addDays(easter, 1), "Lundi de Pâques"], [`${year}-05-01`, "Fête du Travail"],
    [`${year}-05-08`, "Victoire 1945"], [addDays(easter, 39), "Ascension"], [addDays(easter, 50), "Lundi de Pentecôte"],
    [`${year}-07-14`, "Fête nationale"], [`${year}-08-15`, "Assomption"], [`${year}-11-01`, "Toussaint"],
    [`${year}-11-11`, "Armistice 1918"], [`${year}-12-25`, "Noël"],
  ]);
  cache.set(year, days);
  return days;
}

export const holidayName = (date: string) => holidays(Number(date.slice(0, 4))).get(date);

export function isWorked(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  const day = new Date(y, m - 1, d).getDay();
  return day !== 0 && day !== 6 && !holidayName(date);
}

/** Jours réellement décomptés. */
export function countedDays(leave: Pick<Leave, "startOn" | "endOn" | "half">) {
  const days: string[] = [];
  for (let d = leave.startOn; d <= leave.endOn; d = addDays(d, 1)) if (isWorked(d)) days.push(d);
  return { days, value: leave.half ? 0.5 : 1 };
}

export const lengthOf = (leave: Pick<Leave, "startOn" | "endOn" | "half">) => {
  const { days, value } = countedDays(leave);
  return days.length * value;
};

/** Repos posés pour chacun des douze mois. */
export function restByMonth(data: Pick<Data, "leaves">, personId: string, year: number) {
  const months = Array<number>(12).fill(0);
  for (const leave of data.leaves) {
    if (leave.personId !== personId || leave.kind !== "rest") continue;
    const { days, value } = countedDays(leave);
    for (const d of days) if (Number(d.slice(0, 4)) === year) months[Number(d.slice(5, 7)) - 1] += value;
  }
  return months;
}

/** Ce qu'il manque pour un mois. Rien ne manque une fois le total annuel posé. */
export function restMissing(months: number[], month: number, yearly: number) {
  const total = months.reduce((a, b) => a + b, 0);
  return Math.max(0, Math.min(REST_PER_MONTH - months[month], yearly - total));
}

export const leaveOn = (data: Pick<Data, "leaves">, personId: string, date: string) =>
  data.leaves.find((l) => l.personId === personId && l.startOn <= date && l.endOn >= date);

/** Personnes qui doivent encore poser du repos pour le mois de cette date. */
export function restToPlan(data: Data, date: string): { person: Person; missing: number }[] {
  const [year, month] = date.split("-").map(Number);
  return data.people
    .filter((p) => p.restDays > 0)
    .map((person) => ({ person, missing: restMissing(restByMonth(data, person.id, year), month - 1, person.restDays) }))
    .filter((x) => x.missing > 0);
}

export const formatDays = (n: number) => `${n.toLocaleString("fr-FR")} ${n >= 2 ? "jours" : "jour"}`;
