import assert from "node:assert/strict";
import { test } from "node:test";
import { daysByMonth, holidayName, leavePeriod, lengthOf, paidLeaveTaken, restDue, restStatus, suggestRest } from "../src/lib/leave.ts";

const leave = (startOn: string, endOn = startOn, half = false, kind = "rest") => ({ id: startOn, personId: "p", kind: kind as "rest", startOn, endOn, half });

test("jours fériés mobiles", () => {
  assert.equal(holidayName("2027-03-29"), "Lundi de Pâques");
  assert.equal(holidayName("2027-05-06"), "Ascension");
  assert.equal(holidayName("2026-05-25"), "Lundi de Pentecôte");
});

test("week-ends et fériés ne comptent pas", () => {
  assert.equal(lengthOf(leave("2027-01-01", "2027-01-05")), 2);
  assert.equal(lengthOf(leave("2027-01-04", "2027-01-04", true)), 0.5);
  assert.equal(lengthOf(leave("2027-01-02", "2027-01-03")), 0);
});

test("une absence à cheval sur deux mois est répartie, repos et congés séparés", () => {
  const data = { leaves: [leave("2027-04-29", "2027-05-03"), leave("2027-05-04", "2027-05-04", false, "leave")] };
  const rest = daysByMonth(data, "p", 2027, "rest");
  assert.deepEqual([rest[3], rest[4]], [2, 1]);
  assert.equal(daysByMonth(data, "p", 2027, "leave")[4], 1);
});

const person = { id: "p", restDays: 22 };
const due = (leaves: ReturnType<typeof leave>[], year: number, month: number, since = "2027-01-01") => restDue({ leaves }, person, since, year, month);

test("un repos non posé est reporté sur le mois suivant", () => {
  const leaves = [leave("2027-01-04", "2027-01-04", true), leave("2027-03-01", "2027-03-03")];
  assert.deepEqual([0, 1, 2, 3].map((m) => due(leaves, 2027, m)), [1.5, 3.5, 2.5, 4.5]);
});

test("un repos posé d'avance compte pour la suite", () => {
  assert.deepEqual([0, 1, 2].map((m) => due([leave("2027-01-04", "2027-01-07")], 2027, m)), [0, 0, 2]);
});

test("jamais plus que le total annuel, et le reste passe à l'année suivante", () => {
  assert.equal(due([], 2027, 10), 22);
  assert.equal(due([], 2027, 11), 22);
  assert.equal(due([], 2028, 0), 24);
});

test("un excédent ne réduit pas l'année suivante", () => {
  assert.equal(due([leave("2027-06-01", "2027-07-15")], 2028, 0), 2);
});

test("rien n'est réclamé avant le début du suivi", () => {
  assert.equal(due([], 2026, 11), 0);
  assert.equal(due([], 2027, 2, "2027-04-01"), 0);
  assert.equal(due([], 2027, 4, "2027-04-01"), 4);
});

test("le retard est séparé de la part du mois, et rattrapé en premier", () => {
  const status = (leaves: ReturnType<typeof leave>[]) => restStatus({ leaves, people: [person], settings: { restSince: "2027-01-01" } } as never, "2027-02-10").map(({ late, month }) => [late, month]);
  assert.deepEqual(status([]), [[2, 2]]);
  assert.deepEqual(status([leave("2027-02-01")]), [[1, 2]]);
  assert.deepEqual(status([leave("2027-02-01", "2027-02-03")]), [[0, 1]]);
  assert.deepEqual(status([leave("2027-02-01", "2027-02-04")]), []);
});

test("la proposition évite week-ends, fériés et absences", () => {
  const taken = { leaves: [leave("2027-03-25", "2027-03-25", false, "leave")] };
  const { startOn, endOn } = suggestRest(taken, "p", 2, "2027-03-24");
  assert.deepEqual([startOn, endOn], ["2027-03-26", "2027-03-30"]); // week-end et lundi de Pâques sautés
  assert.equal(suggestRest(taken, "p", 0.5, "2027-01-03").half, true);
});

test("les congés payés vont de juin à mai", () => {
  assert.equal(leavePeriod("2027-05-31").start, 2026);
  assert.equal(leavePeriod("2027-06-01").start, 2027);
  const data = { leaves: [leave("2027-05-31", "2027-06-01", false, "leave"), leave("2026-12-28", "2027-01-04", false, "leave")] };
  assert.deepEqual([paidLeaveTaken(data, "p", "2027-01-15"), paidLeaveTaken(data, "p", "2027-07-01")], [6, 1]);
});
