/** Données entièrement fictives, datées par rapport à aujourd'hui. */
import { addDays, today } from "./dates";
import type { Commitment, Data, Note, Objective, Task, Training } from "./types";

export function seed(): Data {
  const d = (offset: number) => addDays(today(), offset);

  const people: Data["people"] = [
    ["p1", "Camille Renaud", "Ingénieure Endpoint", "Référente du parc Windows et des mises à jour.", ["Intune", "Autopilot", "Windows 11"], 40, "Évoluer vers un rôle d’architecte poste de travail.", [["Animer un atelier Autopilot", true], ["Rédiger un dossier d’architecture", false]]],
    ["p2", "Yanis Belkacem", "Ingénieur Cloud", "Identités, accès conditionnel et groupes.", ["Entra ID", "Accès conditionnel"], 65, "Se spécialiser en sécurité des identités.", [["Préparer la certification identités", false], ["Reprendre la revue des accès", false]]],
    ["p3", "Sophie Marchand", "Ingénieure messagerie", "Exchange Online et règles de flux.", ["Exchange Online", "Teams"], 30, "Garder un rôle technique, transmettre davantage.", [["Documenter les règles de flux", false]]],
    ["p4", "Lucas Ferrand", "Ingénieur SCCM", "Exploitation SCCM et packaging applicatif.", ["SCCM", "Packaging"], 20, "Monter en compétence sur Intune.", [["Suivre le parcours Intune", true], ["Migrer dix applications en binôme", false], ["Prendre un périmètre Intune", false]]],
    ["p5", "Inès Moretti", "Ingénieure collaboration", "Teams, SharePoint et accompagnement des usages.", ["Teams", "SharePoint"], 55, "Piloter un projet transverse.", [["Co-piloter le projet de gouvernance", false]]],
    ["p6", "Thomas Keller", "Ingénieur sécurité poste", "Conformité, chiffrement et protection du poste.", ["Defender", "Intune"], 50, "Rejoindre à terme une équipe cybersécurité.", []],
    ["p7", "Awa Diallo", "Ingénieure automatisation", "Scripts, rapports et industrialisation.", ["PowerShell", "Graph API"], 75, "Développer des outils internes.", [["Présenter la bibliothèque de scripts", false]]],
    ["p8", "Julien Prat", "Ingénieur support N3", "Escalades et incidents majeurs.", ["Windows 11", "SCCM"], 10, "Passer d’une activité Run à davantage de Build.", [["Participer à un lot du projet Autopilot", false]]],
  ].map(([id, name, role, responsibilities, scope, build, aspirations, plan]) => ({
    id, name, role, responsibilities, scope, build, aspirations, touchpointDays: 30, topics: [], restDays: ["p1", "p2", "p4", "p8"].includes(id as string) ? 22 : 0, leaveDays: 25,
    plan: (plan as [string, boolean][]).map(([text, done], i) => ({ id: `${id}-${i}`, text, done })),
  })) as Data["people"];

  const topics = (id: string, ...texts: string[]) => {
    people.find((p) => p.id === id)!.topics = texts.map((text, i) => ({ id: `${id}-s${i}`, text, done: false }));
  };
  topics("p2", "Réponse sur la formation identités", "Répartition de la revue des accès");
  topics("p8", "Calendrier de rotation des escalades");

  const task = (id: string, title: string, due: string, rest: Partial<Task> = {}): Task => ({
    id, title, due, notes: "", priority: "normal", category: "Équipe", status: "todo",
    repeat: "none", subtasks: [], personId: "", objectiveId: "", doneOn: "", tags: [], ...rest,
  });
  const steps = (...items: [string, boolean][]) => items.map(([text, done], i) => ({ id: String(i), text, done }));

  const tasks = [
    task("t1", "Valider le planning d’astreinte du mois", d(0), { priority: "high", category: "Run", repeat: "monthly" }),
    task("t2", "Relire le dossier de migration Autopilot", d(0), { priority: "high", category: "Build", objectiveId: "o1", personId: "p1", subtasks: steps(["Vérifier le périmètre pilote", true], ["Contrôler le plan de retour arrière", false], ["Renvoyer mes remarques", false]) }),
    task("t3", "Demander un devis pour la formation identités", d(-2), { personId: "p2" }),
    task("t4", "Préparer le point hebdomadaire de l’équipe", d(1), { repeat: "weekly", subtasks: steps(["Relever les blocages", false], ["Choisir les deux sujets clés", false]) }),
    task("t5", "Mettre à jour la liste des comptes à privilèges", d(3), { priority: "high", category: "Sécurité", objectiveId: "o3", tags: ["urgent"] }),
    task("t6", "Trouver un suppléant pour la messagerie", d(6), { personId: "p3", objectiveId: "o2" }),
    task("t7", "Consolider le budget formation", d(12), { category: "Administratif" }),
    task("t8", "Obtenir l’accord sur la fenêtre de maintenance", d(2), { status: "waiting", category: "Run", notes: "En attente du retour de la production." }),
    task("t9", "Réserver une salle pour l’atelier Intune", d(9), { status: "waiting", personId: "p4" }),
    task("t10", "Publier la procédure d’escalade", d(-3), { status: "done", category: "Run", doneOn: d(-3), personId: "p8" }),
    task("t11", "Clore la revue des licences", d(-6), { status: "done", category: "Administratif", doneOn: d(-5) }),
  ];

  const commitment = (id: string, kind: Commitment["kind"], title: string, due: string, personId: string, contact: string, log: Commitment["log"], done = false): Commitment => ({ id, kind, title, due, personId, contact, log, done });
  const commitments = [
    commitment("c1", "promise", "Donner une réponse sur la formation identités", d(-1), "p2", "", [{ date: d(-15), text: "Promis en échange individuel." }]),
    commitment("c2", "request", "Fournir la liste des postes non conformes", d(0), "", "Responsable sécurité", [{ date: d(-7), text: "Demande reçue par téléphone." }]),
    commitment("c3", "promise", "Dégager deux jours par mois pour l’automatisation", d(4), "p7", "", [{ date: d(-20), text: "Accord de principe donné." }, { date: d(-6), text: "Relancé : calendrier à confirmer." }]),
    commitment("c4", "decision", "Choisir la date de fin de SCCM", d(8), "", "Direction technique", [{ date: d(-12), text: "Deux scénarios présentés." }]),
    commitment("c5", "request", "Revoir la rotation des escalades", d(5), "p8", "", [{ date: d(-4), text: "Demandé par Julien : charge trop concentrée." }]),
    commitment("c6", "decision", "Arbitrer le télétravail pendant les migrations", d(14), "", "Ressources humaines", []),
    commitment("c7", "promise", "Partager le modèle de dossier d’architecture", d(-8), "p1", "", [{ date: d(-18), text: "Promis." }, { date: d(-8), text: "Envoyé et relu ensemble." }], true),
  ];

  const objectives: Objective[] = [
    { id: "o1", title: "Déployer Autopilot sur les nouveaux postes", indicator: "90 % des postes livrés sans intervention manuelle", personIds: [], due: d(75), progress: 60, updates: [{ date: d(-60), progress: 25, text: "Pilote lancé sur deux sites." }, { date: d(-9), progress: 60, text: "Extension à quatre sites." }] },
    { id: "o2", title: "Aucun périmètre porté par une seule personne", indicator: "Un suppléant formé sur chaque périmètre", personIds: [], due: d(120), progress: 45, updates: [{ date: d(-30), progress: 45, text: "Suppléants nommés sur la moitié des périmètres." }] },
    { id: "o3", title: "Fiabiliser la revue des accès", indicator: "Revue trimestrielle tenue et documentée", personIds: ["p2"], due: d(40), progress: 30, updates: [{ date: d(-14), progress: 30, text: "Modèle de revue validé." }] },
    { id: "o4", title: "Prendre en charge le packaging Intune", indicator: "Dix applications migrées en autonomie", personIds: ["p4"], due: d(60), progress: 40, updates: [{ date: d(-10), progress: 40, text: "Quatre applications migrées." }] },
    { id: "o5", title: "Industrialiser les rapports de conformité", indicator: "Rapport hebdomadaire produit sans action manuelle", personIds: ["p7", "p6"], due: d(25), progress: 80, updates: [{ date: d(-40), progress: 35, text: "Première version." }, { date: d(-5), progress: 80, text: "Planification automatique en place." }] },
  ];

  const skills = [
    ["s1", "Intune", "Poste de travail", 3], ["s2", "Autopilot", "Poste de travail", 2], ["s3", "SCCM", "Poste de travail", 2], ["s4", "Packaging applicatif", "Poste de travail", 2],
    ["s5", "Entra ID", "Identité et sécurité", 3], ["s6", "Accès conditionnel", "Identité et sécurité", 2], ["s7", "Defender", "Identité et sécurité", 2],
    ["s8", "Exchange Online", "Collaboration", 2], ["s9", "Teams et SharePoint", "Collaboration", 2],
    ["s10", "PowerShell", "Transverse", 3], ["s11", "Graph API", "Transverse", 2],
  ].map(([id, name, group, needed]) => ({ id, name, group, needed })) as Data["skills"];

  // Une ligne par compétence, une colonne par personne ; « 2>3 » = progression récente.
  const grid: Record<string, string> = {
    s1: "4 3 0 2>3 1 4 2 2", s2: "4 1 0 2 0 2>3 1 2", s3: "3 1 0 5 0 2 1 4", s4: "2 0 0 4 0 1 3 2",
    s5: "2 5 2 1 2 3 3 1", s6: "1 4 1 0 1 2 1 0", s7: "2 2 0 1 0 4 1 1", s8: "0 1 5 0 2 0 1 1",
    s9: "1 1 3 0 5 0 1 1", s10: "2 3 1 3 1 2 5 2>3", s11: "1 2 0 0 1 1 4>5 0",
  };
  const ratings: Data["ratings"] = [];
  for (const [skillId, line] of Object.entries(grid))
    line.split(" ").forEach((cell, i) => {
      const levels = cell.split(">").map(Number);
      levels.forEach((level, j) => {
        if (level) ratings.push({ id: `${skillId}-${i}-${j}`, personId: `p${i + 1}`, skillId, level, date: d(j ? -12 : -190) });
      });
    });

  const training = (id: string, title: string, personId: string, kind: Training["kind"], status: Training["status"], date: string, expires = "", cost = 0): Training => ({ id, title, personId, kind, status, date, expires, cost });
  const trainings = [
    training("f1", "Administration des identités", "p2", "course", "wished", "", "", 1900),
    training("f2", "Conduite de projet", "p5", "course", "wished", "", "", 1400),
    training("f3", "Gestion moderne des postes", "p4", "course", "planned", d(22), "", 1650),
    training("f4", "Réponse à incident", "p6", "course", "planned", d(47), "", 2100),
    training("f5", "PowerShell avancé", "p8", "course", "done", d(-35), "", 1200),
    training("f6", "Certification administrateur poste", "p1", "certification", "done", d(-330), d(35), 165),
    training("f7", "Certification messagerie", "p3", "certification", "done", d(-400), d(-10), 165),
    training("f8", "Certification sécurité", "p6", "certification", "done", d(-120), d(245), 165),
    training("f9", "Certification identités", "p2", "certification", "planned", d(65), "", 165),
  ];

  const areas = [
    ["a1", "Parc Windows et mises à jour", "run", "p1", "p8", ["p4"]], ["a2", "Déploiement Autopilot", "build", "p1", "p6", []],
    ["a3", "SCCM et packaging", "run", "p4", "p8", ["p1"]], ["a4", "Identités et accès", "build", "p2", "p7", ["p6"]],
    ["a5", "Messagerie", "run", "p3", "", []], ["a6", "Teams et SharePoint", "build", "p5", "p3", []],
    ["a7", "Protection du poste", "run", "p6", "p1", []], ["a8", "Automatisation et rapports", "build", "p7", "", []],
    ["a9", "Escalades et incidents majeurs", "run", "p8", "p4", ["p1", "p6"]],
  ].map(([id, name, kind, leadId, backupId, otherIds]) => ({ id, name, kind, leadId, backupId, otherIds })) as Data["areas"];

  const note = (id: string, offset: number, category: string, text: string, link: Partial<Note> = {}): Note => ({ id, date: d(offset), category, text, personId: "", objectiveId: "", taskId: "", ...link });
  const notes = [
    note("n1", -1, "Échange", "Souhaite alléger la part d’escalades. Propose une rotation à quatre. Je reviens vers lui avec un calendrier.", { personId: "p8" }),
    note("n2", -4, "Échange", "Très à l’aise sur le pilote Autopilot. Prête à présenter la démarche au reste de l’équipe.", { personId: "p1", objectiveId: "o1" }),
    note("n3", -6, "Technique", "Le plan de retour arrière doit préciser qui décide et sous quel délai.", { taskId: "t2" }),
    note("n4", -9, "Idée", "Créer des binômes sur trois mois pour couvrir la messagerie et l’automatisation.", { objectiveId: "o2" }),
    note("n5", -15, "Échange", "Demande une formation sur les identités. Réponse promise avant la fin du mois.", { personId: "p2" }),
    note("n6", -23, "Échange", "Bonne progression sur Intune. Veut un périmètre à lui d’ici l’été.", { personId: "p4", objectiveId: "o4" }),
    note("n7", -48, "Échange", "Se dit bien dans son rôle. Accepte de former un suppléant.", { personId: "p3" }),
  ];

  const leave = (id: string, personId: string, kind: "rest" | "leave" | "other", from: number, to = from, half = false) => ({ id, personId, kind, startOn: d(from), endOn: d(to), half });
  const leaves = [
    leave("l1", "p1", "rest", -9, -8), leave("l2", "p2", "rest", 4), leave("l3", "p4", "rest", -2, -2, true),
    leave("l4", "p5", "leave", 5, 11), leave("l5", "p8", "rest", 11, 12), leave("l6", "p6", "other", 1),
    leave("l7", "p3", "leave", -4, 2),
  ];

  return { people, tasks, commitments, objectives, skills, ratings, trainings, areas, notes, leaves, settings: { theme: "system", budget: false, budgetTotal: 12000, lastReview: "", restSince: `${today().slice(0, 8)}01` } };
}
