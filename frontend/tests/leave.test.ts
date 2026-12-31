import assert from "node:assert/strict";
import { test } from "node:test";
import { holidayName, lengthOf, restByMonth, restMissing } from "../src/lib/leave.ts";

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

test("un repos à cheval sur deux mois est réparti", () => {
  const months = restByMonth({ leaves: [leave("2027-04-29", "2027-05-03"), leave("2027-05-04", "2027-05-04", false, "leave")] }, "p", 2027);
  assert.deepEqual([months[3], months[4]], [2, 1]);
});

test("deux jours par mois, jusqu'au total annuel", () => {
  const months = Array(12).fill(2);
  months[7] = 0;
  assert.equal(restMissing(months, 7, 22), 0); // 22 jours posés sur onze mois
  assert.equal(restMissing(months, 7, 24), 2);
  assert.equal(restMissing([0.5, ...Array(11).fill(0)], 0, 22), 1.5);
});
