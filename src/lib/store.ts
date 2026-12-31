/**
 * Source unique des données. En V1, ces fonctions appelleront l'API REST :
 * les pages n'ont pas à savoir où les données sont conservées.
 */
import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { addDays, addMonth, today } from "./dates";
import { seed } from "./seed";
import type { Collection, Data, Task } from "./types";
import { newId } from "./utils";

const KEY = "manager-hub:v1";
const COLLECTIONS: Collection[] = ["people", "tasks", "commitments", "objectives", "skills", "ratings", "trainings", "areas", "notes"];

const isData = (value: unknown): value is Data =>
  !!value && typeof value === "object" && "settings" in value &&
  COLLECTIONS.every((name) => Array.isArray((value as Record<string, unknown>)[name]));

function load(): Data {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (isData(saved)) return saved;
  } catch {
    // Stockage indisponible ou illisible : on repart des données fictives.
  }
  return seed();
}

let data = load();
let warned = false;
const listeners = new Set<() => void>();

function commit(next: Data) {
  data = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    if (!warned) toast.error("Modifications non conservées : le stockage du navigateur est plein ou bloqué.");
    warned = true;
  }
  listeners.forEach((notify) => notify());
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
  if (message) toast(message, { action: { label: "Annuler", onClick: () => commit(before) } });
}

export function save<C extends Collection>(collection: C, item: Data[C][number], message?: string) {
  change((draft) => {
    const list = draft[collection] as { id: string }[];
    const index = list.findIndex((other) => other.id === item.id);
    if (index < 0) list.unshift(item);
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
      draft.tasks.unshift({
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
  const next = parsed;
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

export const byDue = <T extends { due: string }>(a: T, b: T) => (a.due || "9999").localeCompare(b.due || "9999");
