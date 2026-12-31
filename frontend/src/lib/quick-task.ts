/**
 * Saisie d'une tâche en une phrase, par exemple :
 * « Remplir fichier macro pour le 24 octobre !P1 @urgent #Run »
 */
import { addDays, addMonth, today } from "./dates.ts";
import type { Priority, Repeat } from "./types.ts";

export type QuickTask = { title: string; due: string; priority: Priority; tags: string[]; category: string; repeat: Repeat };

const MONTHS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];
const DAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const PRIORITY: Record<string, Priority> = { "1": "high", "2": "normal", "3": "low", "4": "low" };

const fold = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const pad = (n: number) => String(n).padStart(2, "0");

/** Date réelle ou vide. Sans année, prend la prochaine occurrence. */
function makeDate(day: number, month: number, year: number | undefined, now: string): string {
  const build = (y: number) => {
    const d = new Date(y, month - 1, day);
    return d.getMonth() === month - 1 && d.getDate() === day ? `${y}-${pad(month)}-${pad(day)}` : "";
  };
  if (year !== undefined) return build(year < 100 ? 2000 + year : year);
  const current = Number(now.slice(0, 4));
  const date = build(current);
  return date && date >= now ? date : build(current + 1);
}

function nextWeekday(name: string, now: string, orToday = false) {
  const [y, m, d] = now.split("-").map(Number);
  const gap = (DAYS.indexOf(name) - new Date(y, m - 1, d).getDay() + 7) % 7;
  return addDays(now, gap || (orToday ? 0 : 7));
}

function endOfMonth(now: string) {
  const [y, m] = now.split("-").map(Number);
  return `${y}-${pad(m)}-${pad(new Date(y, m, 0).getDate())}`;
}

// Mots qui introduisent une échéance. « du 24 octobre » décrit la tâche, ce n'est pas une échéance.
const LEAD = "(?:(?:pour|avant|d'ici|des|a partir de)\\s+)?(?:(?:le|ce|la|l')\\s*)?";
const START = "(?<![\\p{L}\\p{N}])(?<!\\b(?:du|de|depuis)\\s+(?:le\\s+)?)";
const END = "(?![\\p{L}\\p{N}])";
const DAY = DAYS.join("|");

type Rule = [string, (m: RegExpMatchArray, now: string) => { due: string; repeat?: Repeat }];
const RULES: Rule[] = [
  [`(?:chaque|tous les)\\s+(${DAY})s?`, (m, now) => ({ due: nextWeekday(m[1], now, true), repeat: "weekly" })],
  ["(?:chaque jour|tous les jours)", (_, now) => ({ due: now, repeat: "daily" })],
  ["(?:chaque semaine|toutes les semaines)", (_, now) => ({ due: now, repeat: "weekly" })],
  ["(?:chaque mois|tous les mois)", (_, now) => ({ due: now, repeat: "monthly" })],
  [`${LEAD}(?:(?:${DAY})\\s+)?(\\d{1,2})(?:er)?\\s+(${MONTHS.join("|")})(?:\\s+(\\d{4}))?`, (m, now) => ({ due: makeDate(Number(m[1]), MONTHS.indexOf(m[2]) + 1, m[3] ? Number(m[3]) : undefined, now) })],
  [`${LEAD}(?:(?:${DAY})\\s+)?(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?`, (m, now) => ({ due: makeDate(Number(m[1]), Number(m[2]), m[3] ? Number(m[3]) : undefined, now) })],
  [`${LEAD}apres[- ]demain`, (_, now) => ({ due: addDays(now, 2) })],
  [`${LEAD}demain`, (_, now) => ({ due: addDays(now, 1) })],
  [`${LEAD}aujourd'hui`, (_, now) => ({ due: now })],
  ["dans\\s+(\\d{1,3}|une?)\\s+(jours?|semaines?|mois)", (m, now) => {
    const n = /^un/.test(m[1]) ? 1 : Number(m[1]);
    if (m[2] === "mois") {
      let due = now;
      for (let i = 0; i < n; i++) due = addMonth(due);
      return { due };
    }
    return { due: addDays(now, n * (m[2].startsWith("semaine") ? 7 : 1)) };
  }],
  [`${LEAD}semaine prochaine`, (_, now) => ({ due: nextWeekday("lundi", now) })],
  [`${LEAD}(?:la\\s+)?fin (?:du|de) mois`, (_, now) => ({ due: endOfMonth(now) })],
  [`${LEAD}(${DAY})(?:\\s+prochain)?`, (m, now) => ({ due: nextWeekday(m[1], now) })],
];

export function parseTask(input: string, categories: string[], now = today()): QuickTask {
  const result: QuickTask = { title: "", due: "", priority: "normal", tags: [], category: "", repeat: "none" };
  let text = input.normalize("NFC").replace(/’/g, "'");

  text = text.replace(/(^|\s)!\s?p?([1-4])(?=\s|$)/gi, (_, before, n) => { result.priority = PRIORITY[n]; return before; });
  text = text.replace(/(^|\s)@([\p{L}\p{N}_-]+)/gu, (_, before, tag) => { if (!result.tags.includes(tag)) result.tags.push(tag); return before; });
  text = text.replace(/(^|\s)#([\p{L}\p{N}_-]+)/gu, (_, before, name) => {
    result.category = categories.find((c) => fold(c).replace(/\s+/g, "-") === fold(name)) ?? name[0].toUpperCase() + name.slice(1);
    return before;
  });

  // Les accents retirés un à un gardent la même longueur : les positions restent valables.
  const plain = Array.from(text, (c) => { const f = fold(c); return f.length === c.length ? f : c; }).join("");
  for (const [pattern, read] of RULES) {
    const match = plain.match(new RegExp(START + pattern + END, "u"));
    if (!match) continue;
    const { due, repeat } = read(match, now);
    if (!due) continue;
    result.due = due;
    result.repeat = repeat ?? "none";
    text = text.slice(0, match.index) + text.slice(match.index! + match[0].length);
    break;
  }
  result.title = text.replace(/\s+/g, " ").replace(/\s+([,.])/g, "$1").replace(/^[\s,;:-]+|[\s,;:-]+$/g, "");
  return result;
}
