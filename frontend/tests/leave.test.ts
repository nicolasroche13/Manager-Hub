import assert from "node:assert/strict";
import { test } from "node:test";
import { daysByMonth, firstMonth, holidayName, lengthOf, restDue } from "../src/lib/leave.ts";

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

test("un repos non posé est reporté sur le mois suivant", () => {
  const months = [0.5, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  assert.deepEqual([0, 1, 2, 3].map((m) => restDue(months, m, 22)), [1.5, 3.5, 2.5, 4.5]);
});

test("un repos posé d'avance compte pour la suite", () => {
  assert.deepEqual([0, 1, 2].map((m) => restDue([4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], m, 22)), [0, 0, 2]);
});

test("jamais plus que le total annuel", () => {
  assert.equal(restDue(Array(12).fill(0), 10, 22), 22);
  assert.equal(restDue(Array(12).fill(0), 11, 22), 22);
});

test("rien n'est réclamé avant le début du suivi", () => {
  const none = Array<number>(12).fill(0);
  assert.equal(firstMonth(2026, "2027-01-01"), 12);
  assert.equal(restDue(none, 11, 22, firstMonth(2026, "2027-01-01")), 0);
  assert.equal(restDue(none, 4, 22, firstMonth(2027, "2027-04-01")), 4);
});
