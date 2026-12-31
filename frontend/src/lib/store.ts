/**
 * Source unique des données pour les pages. Chaque modification s'affiche tout de suite,
 * puis part vers l'API (sync.ts) ou vers le navigateur dans la démo.
 */
import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { addDays, addMonth, daysUntil, today } from "./dates";
import { seed } from "./seed";
import { COLLECTIONS, TASK_CATEGORIES, type Collection, type Data, type Person, type Task } from "./types";
import { newId } from "./utils";

/** Démo : un seul fichier HTML, données fictives, stockage du navigateur. */
export const DEMO = import.meta.env.MODE === "single";
/** Début du suivi des repos, modifiable dans Congés. */
const REST_SINCE = "2027-01-01";
const KEY = "manager-hub:v1";

const isData = (value: unknown): value is Data =>
  !!value && typeof value === "object" && "settings" in value &&
  COLLECTIONS.every((name) => name === "leaves" || Array.isArray((value as Record<string, unknown>)[name]));

/** Complète les données enregistrées ou exportées avant l'ajout de ces champs. */
const upgrade = (old: Data): Data => ({
  ...old,
  people: old.people.map((p) => ({ ...p, topics: p.topics ?? [], touchpointDays: p.touchpointDays ?? 30, restDays: p.restDays ?? 0, leaveDays: p.leaveDays ?? 25 })),
  tasks: old.tasks.map((t) => ({ ...t, tags: t.tags ?? [] })),
  leaves: old.leaves ?? [],
  settings: { ...old.settings, lastReview: old.settings.lastReview ?? "", restSince: old.settings.restSince ?? REST_SINCE },
});

const empty = (): Data => ({
  people: [], tasks: [], commitments: [], objectives: [], skills: [], ratings: [], trainings: [], areas: [], notes: [], leaves: [],
  settings: { theme: "system", budget: false, budgetTotal: 0, lastReview: "", restSince: REST_SINCE },
});

function loadDemo(): Data {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (isData(saved)) return upgrade(saved);
  } catch {
    // Stockage indisponible ou illisible : on repart des données fictives.
  }
  return seed();
}

let data = DEMO ? loadDemo() : empty();
const listeners = new Set<() => void>();
let onChange = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    toast.error("Le stockage du navigateur est plein ou bloqué.", { id: "storage" });
  }
};

/** Remplace la destination des modifications (voir sync.ts). */
export const setPersistence = (handler: () => void) => { onChange = handler; };

/** Affiche des données venues du serveur, sans les renvoyer. */
export function show(next: Data) {
  data = next;
  listeners.forEach((notify) => notify());
}

function commit(next: Data) {
  show(next);
  onChange();
}

export const getData = () => data;

export const useData = () =>
  useSyncExternalStore((notify) => {
    listeners.add(notify);
    return () => listeners.delete(notify);
  }, getData);

/** Modifie une copie des données. Avec un message, propose d'annuler. */
export function change(edit: (draft: Data) => void, message?: string) {
  const before = data;
  const draft = structuredClone(data);
  edit(draft);
  commit(draft);
  if (!message) return;
  const after = data;
  toast(message, {
    action: {
      label: "Annuler",
      // Autre chose a changé depuis : revenir en arrière l'effacerait aussi.
      onClick: () => (data === after ? commit(before) : toast.error("Impossible d’annuler : d’autres modifications ont suivi.")),
    },
  });
}

export function save<C extends Collection>(collection: C, item: Data[C][number], message?: string) {
  change((draft) => {
    const list = draft[collection] as { id: string }[];
    const index = list.findIndex((other) => other.id === item.id);
    if (index < 0) list.push(item);
    else list[index] = item;
  }, message);
}

/** Supprime un élément et tout ce qui n'a plus de sens sans lui. */
export function remove(collection: Collection, id: string) {
  change((draft) => {
    const list = draft[collection] as { id: string }[];
    list.splice(list.findIndex((item) => item.id === id), 1);

    if (collection === "people") {
      draft.notes = draft.notes.filter((n) => n.personId !== id);
      draft.commitments = draft.commitments.filter((c) => c.personId !== id);
      draft.trainings = draft.trainings.filter((t) => t.personId !== id);
      draft.ratings = draft.ratings.filter((r) => r.personId !== id);
      draft.leaves = draft.leaves.filter((l) => l.personId !== id);
      draft.objectives = draft.objectives.filter((o) => !(o.personIds.length === 1 && o.personIds[0] === id));
      draft.objectives.forEach((o) => (o.personIds = o.personIds.filter((p) => p !== id)));
      draft.areas.forEach((a) => {
        if (a.leadId === id) a.leadId = "";
        if (a.backupId === id) a.backupId = "";
        a.otherIds = a.otherIds.filter((p) => p !== id);
      });
      draft.tasks.forEach((t) => { if (t.personId === id) t.personId = ""; });
    }
    if (collection === "skills") draft.ratings = draft.ratings.filter((r) => r.skillId !== id);

    // Liens vers un objectif ou une tâche qui n'existe plus.
    const objectives = new Set(draft.objectives.map((o) => o.id));
    const tasks = new Set(draft.tasks.map((t) => t.id));
    draft.tasks.forEach((t) => { if (!objectives.has(t.objectiveId)) t.objectiveId = ""; });
    draft.notes.forEach((n) => {
      if (!objectives.has(n.objectiveId)) n.objectiveId = "";
      if (!tasks.has(n.taskId)) n.taskId = "";
    });
  }, "Supprimé");
}

const NEXT = {
  daily: (d: string) => addDays(d, 1),
  weekly: (d: string) => addDays(d, 7),
  monthly: addMonth,
};

/** Termine ou rouvre une tâche. Une tâche récurrente crée sa prochaine occurrence. */
export function toggleTask(task: Task) {
  if (task.status === "done") return save("tasks", { ...task, status: "todo", doneOn: "" });
  change((draft) => {
    const target = draft.tasks.find((t) => t.id === task.id)!;
    target.status = "done";
    target.doneOn = today();
    if (task.repeat !== "none") {
      let due = NEXT[task.repeat](task.due || today());
      while (due <= today()) due = NEXT[task.repeat](due);
      target.repeat = "none";
      draft.tasks.push({
        ...structuredClone(task), id: newId(), due, status: "todo",
        subtasks: task.subtasks.map((s) => ({ ...s, done: false })),
      });
    }
  }, task.repeat === "none" ? "Tâche terminée" : "Terminée, prochaine occurrence créée");
}

export const reset = () => {
  const { settings } = data;
  change((draft) => Object.assign(draft, seed(), { settings }), "Données fictives restaurées");
};

export const clearAll = () =>
  change((draft) => COLLECTIONS.forEach((name) => ((draft[name] as unknown[]) = [])), "Toutes les données sont effacées");

export function importJson(text: string) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = null;
  }
  if (!isData(parsed)) {
    toast.error("Ce fichier n’est pas un export Manager Hub.");
    return;
  }
  const next = upgrade(parsed);
  change((draft) => Object.assign(draft, next), "Données importées");
}

/** Dernier niveau connu, 0 si non évalué. */
export function levelOf(source: Data, personId: string, skillId: string) {
  const history = historyOf(source, personId, skillId);
  return history.at(-1)?.level ?? 0;
}

export const historyOf = (source: Data, personId: string, skillId: string) =>
  source.ratings
    .filter((r) => r.personId === personId && r.skillId === skillId)
    .sort((a, b) => a.date.localeCompare(b.date));

export const coverage = (source: Data, skillId: string) =>
  source.people.filter((p) => levelOf(source, p.id, skillId) >= 3).length;

/** Vrai si une absence suffit à bloquer le périmètre. */
export const isFragile = (area: Data["areas"][number]) =>
  new Set([area.leadId, area.backupId, ...area.otherIds].filter(Boolean)).size < 2;

const sorted = (names: string[]) => [...new Set(names.filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));

/** Catégories proposées et déjà utilisées. */
export const taskCategories = (source: Data) => sorted([...TASK_CATEGORIES, ...source.tasks.map((t) => t.category)]);
export const taskTags = (source: Data) => sorted(source.tasks.flatMap((t) => t.tags));
export const skillGroups = (source: Data) => sorted(source.skills.map((s) => s.group));

/** Date du dernier échange noté, vide s'il n'y en a pas. */
export const lastExchange = (source: Data, personId: string) =>
  source.notes.reduce((last, n) => (n.personId === personId && n.category === "Échange" && n.date > last ? n.date : last), "");

/** Vrai si le délai choisi pour cette personne est dépassé. */
export function isToSee(source: Data, person: Person) {
  const last = lastExchange(source, person.id);
  return person.touchpointDays > 0 && (!last || -daysUntil(last) >= person.touchpointDays);
}

export const byDue = <T extends { due: string }>(a: T, b: T) => (a.due || "9999").localeCompare(b.due || "9999");
