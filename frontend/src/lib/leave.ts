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

/** Jours posés pour chacun des douze mois, repos ou congés. */
export function daysByMonth(data: Pick<Data, "leaves">, personId: string, year: number, kind: Leave["kind"]) {
  const months = Array<number>(12).fill(0);
  for (const leave of data.leaves) {
    if (leave.personId !== personId || leave.kind !== kind) continue;
    const { days, value } = countedDays(leave);
    for (const d of days) if (Number(d.slice(0, 4)) === year) months[Number(d.slice(5, 7)) - 1] += value;
  }
  return months;
}

export const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);

const round = (n: number) => Math.round(n * 2) / 2;

/**
 * Repos encore dus à la fin d'un mois (0 = janvier). Deux jours par mois depuis le début du suivi,
 * sans dépasser le total annuel. Ce qui n'est pas posé est reporté, y compris d'une année à l'autre.
 */
export function restDue(data: Pick<Data, "leaves">, person: Pick<Person, "id" | "restDays">, since: string, year: number, month: number) {
  const [startYear, startMonth] = since.split("-").map(Number);
  let due = 0;
  for (let y = startYear; y <= year; y++) {
    const from = y === startYear ? startMonth - 1 : 0;
    const to = y === year ? month : 11;
    if (to < from) return 0;
    const posted = daysByMonth(data, person.id, y, "rest").slice(from, to + 1);
    due = Math.max(0, due + Math.min(REST_PER_MONTH * (to - from + 1), person.restDays) - sum(posted));
  }
  return round(due);
}

export type RestStatus = { person: Person; late: number; month: number };

/** Repos à poser pour le mois d'une date : le retard des mois précédents, puis la part du mois. */
export function restStatus(data: Data, date: string): RestStatus[] {
  const [year, month] = date.split("-").map(Number);
  const { restSince } = data.settings;
  return data.people.filter((p) => p.restDays > 0).map((person) => {
    const total = restDue(data, person, restSince, year, month - 1);
    const before = month === 1 ? restDue(data, person, restSince, year - 1, 11) : restDue(data, person, restSince, year, month - 2);
    // Les jours posés ce mois-ci rattrapent d'abord le retard.
    const late = Math.min(total, Math.max(0, before - daysByMonth(data, person.id, year, "rest")[month - 1]));
    return { person, late: round(late), month: round(total - late) };
  }).filter((x) => x.late + x.month > 0);
}

/** Prochains jours libres pour imposer un nombre de jours à une personne. */
export function suggestRest(data: Pick<Data, "leaves">, personId: string, count: number, after: string) {
  const free = (d: string) => isWorked(d) && !leaveOn(data, personId, d);
  let startOn = addDays(after, 1);
  while (!free(startOn)) startOn = addDays(startOn, 1);
  let endOn = startOn;
  for (let left = Math.floor(count) - 1, d = addDays(startOn, 1); left > 0; d = addDays(d, 1)) {
    if (leaveOn(data, personId, d)) break;
    if (isWorked(d)) { endOn = d; left--; }
  }
  return { personId, kind: "rest" as const, startOn, endOn, half: count === 0.5 };
}

/** Période de congés payés contenant une date : du 1er juin au 31 mai. */
export function leavePeriod(date: string) {
  const [year, month] = date.split("-").map(Number);
  const start = month >= 6 ? year : year - 1;
  return { start, startOn: `${start}-06-01`, endOn: `${start + 1}-05-31` };
}

/** Congés payés posés sur la période contenant une date. */
export function paidLeaveTaken(data: Pick<Data, "leaves">, personId: string, date: string) {
  const { start } = leavePeriod(date);
  return sum(daysByMonth(data, personId, start, "leave").slice(5)) + sum(daysByMonth(data, personId, start + 1, "leave").slice(0, 5));
}

export const leaveOn = (data: Pick<Data, "leaves">, personId: string, date: string) =>
  data.leaves.find((l) => l.personId === personId && l.startOn <= date && l.endOn >= date);

export const formatDays = (n: number) => `${n.toLocaleString("fr-FR")} ${n >= 2 ? "jours" : "jour"}`;
