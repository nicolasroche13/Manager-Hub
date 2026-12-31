/**
 * Un seul formulaire pour toutes les fiches : chaque type décrit ses champs.
 * openForm("tasks", { personId }) crée ; openForm("tasks", task) modifie.
 */
import { Plus, X } from "lucide-react";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/fields";
import { addDays, shortDate, today } from "@/lib/dates";
import { lengthOf } from "@/lib/leave";
import { change, remove, save, skillGroups, taskCategories, useData } from "@/lib/store";
import { COMMITMENT, LEAVE, NOTE_CATEGORIES, PRIORITY, REPEAT, TRAINING_STATUS, type Collection, type Data, type Leave } from "@/lib/types";
import { newId } from "@/lib/utils";

type Values = Record<string, any>;
type Field = {
  key: string;
  label: string;
  type?: "text" | "textarea" | "date" | "number" | "select" | "people" | "steps" | "tags" | "photo" | "choice" | "checkbox";
  options?: [string, string][];
  required?: boolean;
  half?: boolean;
  hint?: string;
  max?: number;
  when?: (values: Values) => boolean;
};
type FormKind = Exclude<Collection, "ratings">;

const NONE: [string, string] = ["", "Aucun"];
const entries = (record: Record<string, string>) => Object.entries(record);
const same = (list: string[]): [string, string][] => list.map((v) => [v, v]);

function describe(kind: FormKind, data: Data): { one: string; isNew: string; blank: Values; fields: Field[]; check?: (values: Values) => Record<string, string> } {
  const people = data.people.map((p): [string, string] => [p.id, p.name]);
  const objectives = data.objectives.map((o): [string, string] => [o.id, o.title]);
  const person: Field = { key: "personId", label: "Collaborateur", type: "select", options: [NONE, ...people], half: true };
  const objective: Field = { key: "objectiveId", label: "Objectif", type: "select", options: [NONE, ...objectives], half: true };

  switch (kind) {
    case "tasks":
      return {
        one: "la tâche", isNew: "Nouvelle tâche",
        blank: { title: "", notes: "", priority: "normal", category: "Équipe", due: today(), status: "todo", repeat: "none", subtasks: [], personId: "", objectiveId: "", doneOn: "", tags: [] },
        fields: [
          { key: "title", label: "Que faut-il faire ?", required: true },
          { key: "due", label: "Échéance", type: "date", half: true },
          { key: "priority", label: "Priorité", type: "select", options: entries(PRIORITY), half: true },
          { key: "category", label: "Catégorie", type: "choice", options: same(taskCategories(data)), half: true, required: true },
          { key: "status", label: "État", type: "select", options: [["todo", "À faire"], ["waiting", "En attente"], ["done", "Terminée"]], half: true },
          person, objective,
          { key: "repeat", label: "Se répète", type: "select", options: entries(REPEAT) },
          { key: "tags", label: "Étiquettes", type: "tags", hint: "Séparées par des virgules." },
          { key: "subtasks", label: "Sous-tâches", type: "steps" },
          { key: "notes", label: "Précisions", type: "textarea" },
        ],
      };
    case "commitments":
      return {
        one: "l’engagement", isNew: "Nouvel engagement",
        blank: { kind: "promise", title: "", personId: "", contact: "", due: today(), done: false, log: [] },
        fields: [
          { key: "kind", label: "Nature", type: "select", options: entries(COMMITMENT) },
          { key: "title", label: "De quoi s’agit-il ?", required: true },
          person,
          { key: "contact", label: "Ou interlocuteur externe", half: true, when: (v) => !v.personId },
          { key: "due", label: "Répondre ou relancer le", type: "date", half: true },
        ],
      };
    case "notes":
      return {
        one: "la note", isNew: "Nouvelle note",
        blank: { text: "", category: "Échange", date: today(), personId: "", objectiveId: "", taskId: "" },
        fields: [
          { key: "text", label: "Note", type: "textarea", required: true, hint: "Restez factuel et professionnel : la personne concernée peut demander à lire ce qui la concerne." },
          { key: "category", label: "Catégorie", type: "select", options: same(NOTE_CATEGORIES), half: true },
          { key: "date", label: "Date", type: "date", half: true, required: true },
          person, objective,
          { key: "taskId", label: "Tâche", type: "select", options: [NONE, ...data.tasks.map((t): [string, string] => [t.id, t.title])] },
        ],
      };
    case "people":
      return {
        one: "la fiche", isNew: "Nouveau collaborateur",
        blank: { name: "", role: "", responsibilities: "", scope: [], build: 50, aspirations: "", plan: [], photo: "", topics: [], touchpointDays: 30, restDays: 0, leaveDays: 25 },
        fields: [
          { key: "name", label: "Nom", required: true, half: true },
          { key: "role", label: "Fonction", half: true },
          { key: "responsibilities", label: "Responsabilités", type: "textarea" },
          { key: "scope", label: "Périmètre technique", type: "tags", hint: "Séparez les éléments par des virgules." },
          { key: "build", label: "Part de Build (en %)", type: "number", max: 100, hint: "Le reste correspond au Run." },
          { key: "touchpointDays", label: "Me prévenir après (jours sans échange)", type: "number", max: 365, hint: "0 pour ne pas être prévenu." },
          { key: "leaveDays", label: "Congés payés par an", type: "number", max: 366, half: true },
          { key: "restDays", label: "Repos à poser par an", type: "number", max: 366, half: true, hint: "0 si non concerné." },
          { key: "aspirations", label: "Aspirations professionnelles", type: "textarea" },
          { key: "plan", label: "Plan de développement", type: "steps" },
          { key: "photo", label: "Photo (facultative)", type: "photo" },
        ],
      };
    case "objectives":
      return {
        one: "l’objectif", isNew: "Nouvel objectif",
        blank: { title: "", indicator: "", personIds: [], due: today(), progress: 0, updates: [] },
        fields: [
          { key: "title", label: "Objectif", required: true },
          { key: "indicator", label: "Comment saura-t-on que c’est réussi ?", type: "textarea" },
          { key: "due", label: "Échéance", type: "date", half: true },
          { key: "personIds", label: "Collaborateurs", type: "people", hint: "Sans sélection, l’objectif est collectif." },
        ],
      };
    case "skills":
      return {
        one: "la compétence", isNew: "Nouvelle compétence",
        blank: { name: "", group: "", needed: 2 },
        fields: [
          { key: "name", label: "Compétence", required: true },
          { key: "group", label: "Famille", type: "choice", options: same(skillGroups(data)), half: true, required: true },
          { key: "needed", label: "Personnes autonomes souhaitées", type: "number", half: true, max: 99 },
        ],
      };
    case "trainings":
      return {
        one: "la formation", isNew: "Nouvelle formation",
        blank: { title: "", kind: "course", personId: people[0]?.[0] ?? "", status: "wished", date: "", expires: "", cost: 0 },
        fields: [
          { key: "title", label: "Intitulé", required: true },
          { key: "personId", label: "Collaborateur", type: "select", options: people, required: true, half: true },
          { key: "kind", label: "Type", type: "select", options: [["course", "Formation"], ["certification", "Certification"]], half: true },
          { key: "status", label: "État", type: "select", options: entries(TRAINING_STATUS), half: true },
          { key: "date", label: "Date", type: "date", half: true, when: (v) => v.status !== "wished" },
          { key: "expires", label: "Expire le", type: "date", half: true, when: (v) => v.kind === "certification" },
          ...(data.settings.budget ? [{ key: "cost", label: "Coût (€)", type: "number", half: true } as Field] : []),
        ],
      };
    case "areas":
      return {
        one: "le périmètre", isNew: "Nouveau périmètre",
        blank: { name: "", kind: "run", leadId: "", backupId: "", otherIds: [] },
        fields: [
          { key: "name", label: "Périmètre", required: true },
          { key: "kind", label: "Activité dominante", type: "select", options: [["run", "Run"], ["build", "Build"]] },
          { key: "leadId", label: "Référent", type: "select", options: [NONE, ...people], half: true },
          { key: "backupId", label: "Suppléant", type: "select", options: [NONE, ...people], half: true },
          { key: "otherIds", label: "Peuvent aussi intervenir", type: "people" },
        ],
      };
    case "leaves":
      return {
        one: "l’absence", isNew: "Poser une absence",
        blank: { personId: people[0]?.[0] ?? "", kind: "rest", startOn: today(), endOn: today(), half: false },
        fields: [
          { key: "personId", label: "Collaborateur", type: "select", options: people, required: true, half: true },
          { key: "kind", label: "Nature", type: "select", options: entries(LEAVE), half: true },
          { key: "startOn", label: "Du", type: "date", required: true, half: true },
          { key: "endOn", label: "Au (inclus)", type: "date", required: true, half: true },
          { key: "half", label: "Demi-journée", type: "checkbox", when: (v) => v.startOn === v.endOn },
        ],
        check: (v): Record<string, string> => {
          if (v.endOn < v.startOn) return { endOn: "La fin précède le début" };
          if (v.endOn > addDays(v.startOn, 366)) return { endOn: "Période trop longue" };
          if (!lengthOf(v as Leave)) return { startOn: "Aucun jour ouvré sur cette période" };
          const other = data.leaves.find((l) => l.id !== v.id && l.personId === v.personId && l.startOn <= v.endOn && l.endOn >= v.startOn);
          return other ? { startOn: `Déjà une absence du ${shortDate(other.startOn)} au ${shortDate(other.endOn)}` } : {};
        },
      };
  }
}

let current: { kind: FormKind; values: Values } | null = null;
const listeners = new Set<() => void>();
const set = (next: typeof current) => {
  current = next;
  listeners.forEach((notify) => notify());
};

export const openForm = (kind: FormKind, values: Values = {}) => set({ kind, values });

export function FormHost() {
  const open = useSyncExternalStore((n) => (listeners.add(n), () => listeners.delete(n)), () => current);
  if (!open) return null;
  return <EntityForm key={open.values.id ?? "new"} kind={open.kind} initial={open.values} onClose={() => set(null)} />;
}

function EntityForm({ kind, initial, onClose }: { kind: FormKind; initial: Values; onClose: () => void }) {
  const data = useData();
  const { one, isNew, blank, fields, check } = describe(kind, data);
  const [values, setValues] = useState<Values>({ ...blank, ...structuredClone(initial) });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const visible = fields.filter((f) => !f.when || f.when(values));

  function submit(event: FormEvent) {
    event.preventDefault();
    const missing = visible.filter((f) => f.required && !String(values[f.key] ?? "").trim());
    const found = missing.length ? Object.fromEntries(missing.map((f) => [f.key, "À compléter"])) : (check?.(values) ?? {});
    const [first] = Object.keys(found);
    if (first) {
      setErrors(found);
      document.getElementById(`f-${first}`)?.focus();
      return;
    }
    const item: Values = { ...values, id: values.id ?? newId() };
    for (const f of fields) {
      if (f.type === "steps") item[f.key] = item[f.key].filter((s: { text: string }) => s.text.trim());
      if (f.type === "number") item[f.key] = Math.min(f.max ?? Infinity, Math.max(0, Number(item[f.key]) || 0));
      if (f.when && !f.when(values)) item[f.key] = blank[f.key];
      if (f.type === "choice") item[f.key] = item[f.key].trim();
    }
    if (kind === "tasks") item.doneOn = item.status === "done" ? item.doneOn || today() : "";
    save(kind, item as Data[FormKind][number], values.id ? undefined : "Enregistré");
    onClose();
  }

  return (
    <Dialog open onClose={onClose} title={values.id ? `Modifier ${one}` : isNew}>
      <form onSubmit={submit} noValidate className="grid grid-cols-2 gap-x-3 gap-y-4">
        {visible.map((f) => (
          <FieldControl key={f.key} field={f} value={values[f.key]} error={errors[f.key]} onChange={(v) => { setValues((old) => ({ ...old, [f.key]: v, ...(f.key === "startOn" && v > old.endOn ? { endOn: v } : {}) })); setErrors({}); }} />
        ))}
        <div className="col-span-2 mt-2 flex justify-end gap-2">
          {kind === "leaves" && values.id && <Button variant="destructive" className="mr-auto" onClick={() => { remove("leaves", values.id); onClose(); }}>Supprimer</Button>}
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button type="submit">Enregistrer</Button>
        </div>
      </form>
    </Dialog>
  );
}

function FieldControl({ field: f, value, error, onChange }: { field: Field; value: any; error?: string; onChange: (value: any) => void }) {
  const { people } = useData();
  const id = `f-${f.key}`;
  const describedBy = error || f.hint ? `${id}-help` : undefined;
  const common = { id, "aria-invalid": !!error || undefined, "aria-describedby": describedBy };
  const grouped = f.type === "steps" || f.type === "people";
  const Label = grouped ? "span" : "label";

  if (f.type === "checkbox")
    return (
      <label className="col-span-2 flex min-h-11 items-center gap-3">
        <input type="checkbox" id={id} className="size-5 accent-primary" checked={value} onChange={(e) => onChange(e.target.checked)} />{f.label}
      </label>
    );

  return (
    <div className={f.half ? "col-span-2 sm:col-span-1" : "col-span-2"} {...(grouped ? { role: "group", "aria-labelledby": `${id}-label` } : {})}>
      <Label id={`${id}-label`} {...(grouped ? {} : { htmlFor: id })} className="mb-1 block text-sm font-medium">{f.label}</Label>

      {f.type === "textarea" ? <Textarea {...common} value={value} onChange={(e) => onChange(e.target.value)} />
        : f.type === "select" ? <Select {...common} value={value} onChange={(e) => onChange(e.target.value)}>{f.options!.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</Select>
        : f.type === "choice" ? <Choice {...common} label={f.label} value={value} options={f.options!} onChange={onChange} />
        : f.type === "tags" ? <Input {...common} defaultValue={value.join(", ")} onChange={(e) => onChange(e.target.value.split(",").map((s) => s.trim().replace(/^@/, "")).filter(Boolean))} />
        : f.type === "photo" ? <Photo {...common} value={value} onChange={onChange} />
        : f.type === "steps" ? <Steps value={value} onChange={onChange} />
        : f.type === "people" ? (
          <div className="flex flex-wrap gap-2">
            {people.map((p) => (
              <label key={p.id} className="flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm has-checked:border-primary has-checked:bg-accent md:min-h-9">
                <input type="checkbox" className="size-4 accent-primary" checked={value.includes(p.id)} onChange={(e) => onChange(e.target.checked ? [...value, p.id] : value.filter((x: string) => x !== p.id))} />
                {p.name}
              </label>
            ))}
          </div>
        ) : <Input {...common} type={f.type ?? "text"} min={0} max={f.max} value={value} onChange={(e) => onChange(e.target.value)} />}

      {describedBy && <p id={describedBy} className={`mt-1 text-[13px] ${error ? "font-medium text-late" : "text-muted-foreground"}`}>{error ?? f.hint}</p>}
    </div>
  );
}

/** Liste des valeurs déjà utilisées, avec la possibilité d'en créer une. */
function Choice({ value, options, label, onChange, ...props }: { value: string; options: [string, string][]; label: string; onChange: (value: string) => void; id: string }) {
  const [creating, setCreating] = useState(!options.length);
  if (creating)
    return (
      <div className="flex gap-1">
        <Input {...props} autoFocus={options.length > 0} maxLength={60} placeholder={`Nouvelle ${label.toLowerCase()}`} value={value} onChange={(e) => onChange(e.target.value)} />
        {options.length > 0 && <Button variant="ghost" size="icon" className="md:size-10" aria-label="Revenir à la liste" onClick={() => { setCreating(false); onChange(""); }}><X /></Button>}
      </div>
    );
  return (
    <Select {...props} value={value} onChange={(e) => { if (e.target.value === "+") { setCreating(true); onChange(""); } else onChange(e.target.value); }}>
      {!options.some(([v]) => v === value) && <option value={value}>{value || "Choisir…"}</option>}
      {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      <option value="+">+ Nouvelle {label.toLowerCase()}…</option>
    </Select>
  );
}

type Step = { id: string; text: string; done: boolean };

function Steps({ value, onChange }: { value: Step[]; onChange: (value: Step[]) => void }) {
  const edit = (id: string, patch: Partial<Step>) => onChange(value.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  return (
    <div className="grid gap-2">
      {value.map((s, i) => (
        <div key={s.id} className="flex items-center gap-2">
          <input type="checkbox" className="size-5 shrink-0 accent-primary" aria-label={`Étape ${i + 1} faite`} checked={s.done} onChange={(e) => edit(s.id, { done: e.target.checked })} />
          <Input aria-label={`Étape ${i + 1}`} autoFocus={!s.text} value={s.text} onChange={(e) => edit(s.id, { text: e.target.value })} />
          <Button variant="ghost" size="icon" aria-label={`Retirer l’étape ${i + 1}`} onClick={() => onChange(value.filter((x) => x.id !== s.id))}><X /></Button>
        </div>
      ))}
      <Button variant="outline" size="sm" className="justify-self-start" onClick={() => onChange([...value, { id: newId(), text: "", done: false }])}><Plus />Ajouter une étape</Button>
    </div>
  );
}

function Photo({ value, onChange, ...props }: { value?: string; onChange: (value: string) => void; id: string }) {
  const [failed, setFailed] = useState(false);
  async function read(file?: File) {
    if (!file) return;
    try {
      const image = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 160;
      const side = Math.min(image.width, image.height);
      canvas.getContext("2d")!.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 160, 160);
      onChange(canvas.toDataURL("image/jpeg", 0.8));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  return (
    <div className="flex items-center gap-3">
      {value && <img src={value} alt="Photo actuelle" className="size-12 rounded-full object-cover" />}
      <input type="file" accept="image/*" className="text-sm file:mr-3 file:h-10 file:rounded-lg file:border file:border-solid file:border-border file:bg-card file:px-3 file:font-medium" onChange={(e) => read(e.target.files?.[0])} {...props} />
      {value && <Button variant="ghost" size="sm" onClick={() => onChange("")}>Retirer</Button>}
      {failed && <span role="alert" className="text-sm text-late">Image illisible</span>}
    </div>
  );
}

/** Confirmation intégrée, pour les suppressions qui en entraînent d'autres. */
export function Confirm({ title, description, action, onConfirm, onClose }: { title: string; description: string; action: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <Dialog open onClose={onClose} title={title} description={description}>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>Annuler</Button>
        <Button variant="destructive" onClick={() => { onConfirm(); onClose(); }}>{action}</Button>
      </div>
    </Dialog>
  );
}

/** Coche une étape directement dans une liste, sans ouvrir la fiche. */
export function toggleStep(kind: "tasks" | "people", itemId: string, stepId: string) {
  change((draft) => {
    const steps = kind === "tasks" ? draft.tasks.find((t) => t.id === itemId)!.subtasks : draft.people.find((p) => p.id === itemId)!.plan;
    const step = steps.find((s) => s.id === stepId)!;
    step.done = !step.done;
  });
}
