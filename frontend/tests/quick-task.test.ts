import assert from "node:assert/strict";
import { test } from "node:test";
import { parseTask } from "../src/lib/quick-task.ts";

const NOW = "2026-12-31"; // un jeudi
const parse = (text: string) => parseTask(text, ["Run", "Sécurité"], NOW);

test("l'exemple de référence", () => {
  assert.deepEqual(parse("Remplir fichier macro pour le 24 octobre !P1 @urgent"), {
    title: "Remplir fichier macro", due: "2027-10-24", priority: "high", tags: ["urgent"], category: "", repeat: "none",
  });
});

test("les dates", () => {
  const cases: [string, string, string][] = [
    ["Appeler demain", "Appeler", "2027-01-01"],
    ["Appeler après-demain", "Appeler", "2027-01-02"],
    ["Appeler aujourd’hui", "Appeler", "2026-12-31"],
    ["Relire lundi", "Relire", "2027-01-04"],
    ["Relire avant vendredi prochain", "Relire", "2027-01-01"],
    ["Relire jeudi", "Relire", "2027-01-07"],
    ["Envoyer le 1er février", "Envoyer", "2027-02-01"],
    ["Envoyer le 5 août 2028", "Envoyer", "2028-08-05"],
    ["Envoyer pour le 15/03", "Envoyer", "2027-03-15"],
    ["Envoyer 15/03/28", "Envoyer", "2028-03-15"],
    ["Envoyer lundi 4 janvier", "Envoyer", "2027-01-04"],
    ["Envoyer dans 3 jours", "Envoyer", "2027-01-03"],
    ["Envoyer dans une semaine", "Envoyer", "2027-01-07"],
    ["Envoyer dans 2 mois", "Envoyer", "2027-02-28"],
    ["Envoyer la semaine prochaine", "Envoyer", "2027-01-04"],
    ["Envoyer d'ici la fin du mois", "Envoyer", "2026-12-31"],
    ["Pour le 24 octobre remplir le fichier", "remplir le fichier", "2027-10-24"],
  ];
  for (const [text, title, due] of cases) {
    const task = parse(text);
    assert.deepEqual([task.title, task.due], [title, due], text);
  }
});

test("ce qui n'est pas une échéance reste dans le titre", () => {
  for (const text of ["Relire le compte rendu du 24 octobre", "Préparer le point du lundi", "Payer le 31 février", "Écrire à jean@exemple.fr", "Lire la page 12", "Fixer le demainage"]) {
    const task = parse(text);
    assert.deepEqual([task.title, task.due], [text, ""], text);
  }
});

test("les répétitions", () => {
  assert.deepEqual(["repeat", "due", "title"].map((k) => parse("Point équipe chaque lundi")[k as "due"]), ["weekly", "2027-01-04", "Point équipe"]);
  assert.equal(parse("Vérifier les alertes tous les jours").repeat, "daily");
  assert.equal(parse("Facturer tous les mois").repeat, "monthly");
});

test("priorité, étiquettes et catégorie", () => {
  const task = parse("!2 Patch @équipe @urgent #securite");
  assert.deepEqual([task.title, task.priority, task.tags, task.category], ["Patch", "normal", ["équipe", "urgent"], "Sécurité"]);
  assert.equal(parse("Ranger !p4 #atelier").category, "Atelier");
  assert.equal(parse("Ranger !p4").priority, "low");
  assert.equal(parse("Bravo !").title, "Bravo !");
});
