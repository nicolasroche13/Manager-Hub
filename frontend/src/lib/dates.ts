/** Dates sans heure, au format AAAA-MM-JJ, toujours dans le fuseau local. */
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (value: string) => {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const today = () => iso(new Date());

export function addDays(value: string, days: number) {
  const d = parse(value);
  d.setDate(d.getDate() + days);
  return iso(d);
}

export function addMonth(value: string) {
  const d = parse(value);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + 1);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return iso(d);
}

/** Le prochain lundi, jamais aujourd'hui. */
export function nextMonday() {
  const day = new Date().getDay();
  return addDays(today(), (8 - day) % 7 || 7);
}

/** Nombre de jours entre aujourd'hui et la date (négatif = passé). */
export const daysUntil = (value: string) =>
  Math.round((parse(value).getTime() - parse(today()).getTime()) / 86_400_000);

export const longDate = (value: string) =>
  parse(value).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });

export function shortDate(value: string) {
  const d = parse(value);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

export function relativeDate(value: string) {
  const n = daysUntil(value);
  if (n === 0) return "Aujourd’hui";
  if (n === 1) return "Demain";
  if (n === -1) return "Hier";
  if (n < 0 && n >= -30) return `Il y a ${-n} jours`;
  if (n > 1 && n < 7) return parse(value).toLocaleDateString("fr-FR", { weekday: "long" }).replace(/^./, (c) => c.toUpperCase());
  return shortDate(value);
}
