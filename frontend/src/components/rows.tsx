/** Lignes réutilisées : tâche, engagement, note, composeur de note. */
import { BellRing, Check, ChevronDown, Repeat2 } from "lucide-react";
import { useState } from "react";
import { Badge, Due, PersonLink, RowActions } from "@/components/bits";
import { openForm, toggleStep } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Select, Textarea } from "@/components/ui/fields";
import { addDays, shortDate, today } from "@/lib/dates";
import { change, remove, save, toggleTask, useData } from "@/lib/store";
import { COMMITMENT, NOTE_CATEGORIES, REPEAT, type Commitment, type Note, type Task } from "@/lib/types";
import { cn, newId } from "@/lib/utils";

export function TaskRow({ task }: { task: Task }) {
  const { people, objectives } = useData();
  const [open, setOpen] = useState(false);
  const person = people.find((p) => p.id === task.personId);
  const objective = objectives.find((o) => o.id === task.objectiveId);
  const done = task.status === "done";
  const stepsDone = task.subtasks.filter((s) => s.done).length;
  const hasMore = task.subtasks.length > 0 || !!task.notes;

  return (
    <li className="px-3 py-2">
      <div className="flex items-start gap-1">
        <button type="button" role="checkbox" aria-checked={done} aria-label={`Terminer : ${task.title}`} onClick={() => toggleTask(task)} className="grid size-11 shrink-0 place-items-center md:size-9">
          <span className={cn("grid size-[22px] place-items-center rounded-full border-2", done ? "border-primary bg-primary text-primary-foreground" : task.priority === "high" ? "border-late" : "border-input")}>
            {done && <Check className="size-3.5" strokeWidth={3} />}
          </span>
        </button>
        <div className="flex-1 pt-2 md:pt-1.5">
          <button type="button" onClick={() => openForm("tasks", task)} className={cn("text-left font-medium underline-offset-4 hover:underline", done && "text-muted-foreground line-through")}>{task.title}</button>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <Due date={done ? task.doneOn : task.due} done={done} />
            {task.priority === "high" && !done && <span className="font-medium text-late">Priorité haute</span>}
            {task.status === "waiting" && <Badge tone="wait">En attente</Badge>}
            <span>{task.category}</span>
            {task.tags.map((t) => <span key={t} className="text-accent-foreground">@{t}</span>)}
            <PersonLink person={person} />
            {objective && <a href="#objectifs" className="truncate underline-offset-4 hover:underline">{objective.title}</a>}
            {task.repeat !== "none" && <span className="inline-flex items-center gap-1"><Repeat2 className="size-4" />{REPEAT[task.repeat]}</span>}
            {hasMore && (
              <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="inline-flex min-h-8 items-center gap-1 font-medium text-foreground md:min-h-0">
                {task.subtasks.length ? `${stepsDone}/${task.subtasks.length} étapes` : "Précisions"}
                <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
              </button>
            )}
          </div>
          {open && (
            <div className="mt-2 grid gap-1">
              {task.notes && <p className="text-muted-foreground">{task.notes}</p>}
              {task.subtasks.map((s) => (
                <label key={s.id} className="flex min-h-9 items-center gap-3">
                  <input type="checkbox" className="size-[18px] accent-primary" checked={s.done} onChange={() => toggleStep("tasks", task.id, s.id)} />
                  <span className={s.done ? "text-muted-foreground line-through" : ""}>{s.text}</span>
                </label>
              ))}
            </div>
          )}
        </div>
        <RowActions name={task.title} onDelete={() => remove("tasks", task.id)} />
      </div>
    </li>
  );
}

export function CommitmentRow({ item }: { item: Commitment }) {
  const { people } = useData();
  const [open, setOpen] = useState(false);
  const person = people.find((p) => p.id === item.personId);
  // Une décision dépend d'un autre : on le relance. Le reste dépend de moi : je reporte.
  const words = item.kind === "decision"
    ? { later: "Relancé", laterLog: "Relance faite.", done: "Tranchée", doneLog: "Décision prise." }
    : { later: "Reporter", laterLog: "Reporté de sept jours.", done: "Tenu", doneLog: "Tenu." };
  const record = (text: string, patch: Partial<Commitment>, message: string) =>
    change((draft) => {
      const target = draft.commitments.find((c) => c.id === item.id)!;
      Object.assign(target, patch);
      target.log.push({ date: today(), text });
    }, message);

  return (
    <li className="px-4 py-3">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex-[1_1_260px]">
          <button type="button" onClick={() => openForm("commitments", item)} className={cn("text-left font-medium underline-offset-4 hover:underline", item.done && "text-muted-foreground line-through")}>{item.title}</button>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <Due date={item.due} done={item.done} />
            <span>{COMMITMENT[item.kind]}</span>
            {person ? <PersonLink person={person} /> : item.contact && <span>{item.contact}</span>}
            {item.log.length > 0 && (
              <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="inline-flex min-h-8 items-center gap-1 font-medium text-foreground md:min-h-0">
                Historique<ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
              </button>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1">
          {item.done ? (
            <Button variant="outline" size="sm" onClick={() => record("Rouvert.", { done: false }, "Engagement rouvert")}>Rouvrir</Button>
          ) : (
            <>
              <Button variant="outline" size="sm" title="Garde une trace et fixe la prochaine échéance dans sept jours" onClick={() => record(words.laterLog, { due: addDays(today(), 7) }, "Noté, prochaine échéance dans sept jours")}><BellRing />{words.later}</Button>
              <Button variant="outline" size="sm" onClick={() => record(words.doneLog, { done: true }, "Engagement clos")}><Check />{words.done}</Button>
            </>
          )}
          <RowActions name={item.title} onDelete={() => remove("commitments", item.id)} />
        </div>
      </div>
      {open && (
        <ol className="mt-2 grid gap-1 border-t pt-2 text-sm">
          {item.log.map((entry, i) => <li key={i} className="flex gap-3"><span className="w-24 shrink-0 text-muted-foreground">{shortDate(entry.date)}</span>{entry.text}</li>)}
        </ol>
      )}
    </li>
  );
}

export function NoteRow({ note, hidePerson }: { note: Note; hidePerson?: boolean }) {
  const { people, objectives, tasks } = useData();
  const link = objectives.find((o) => o.id === note.objectiveId)?.title;
  const task = tasks.find((t) => t.id === note.taskId)?.title;
  return (
    <li className="flex items-start gap-2 py-3 pr-2 pl-4">
      <div className="flex-1">
        <p className="max-w-[70ch] whitespace-pre-wrap">{note.text}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span>{shortDate(note.date)}</span>
          <span>{note.category}</span>
          {!hidePerson && <PersonLink person={people.find((p) => p.id === note.personId)} />}
          {link && <a href="#objectifs" className="underline-offset-4 hover:underline">{link}</a>}
          {task && <a href="#taches" className="underline-offset-4 hover:underline">{task}</a>}
        </div>
      </div>
      <RowActions name="note" onEdit={() => openForm("notes", note)} onDelete={() => remove("notes", note.id)} />
    </li>
  );
}

export function NoteComposer({ personId }: { personId?: string }) {
  const { people } = useData();
  const [text, setText] = useState("");
  const [person, setPerson] = useState(personId ?? "");
  const [category, setCategory] = useState("Échange");
  const add = () => {
    if (!text.trim()) return;
    save("notes", { id: newId(), text: text.trim(), category, date: today(), personId: person, objectiveId: "", taskId: "" }, "Note ajoutée");
    setText("");
  };
  return (
    <form className="mb-5 rounded-xl bg-muted p-3" onSubmit={(e) => { e.preventDefault(); add(); }}>
      <Textarea aria-label="Nouvelle note" placeholder="Noter un échange, une idée, un fait…" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); add(); } }} />
      <div className="mt-2 flex flex-wrap gap-2">
        <Select aria-label="Catégorie" className="w-auto flex-1 sm:flex-none" value={category} onChange={(e) => setCategory(e.target.value)}>{NOTE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>
        {!personId && <Select aria-label="Collaborateur" className="w-auto flex-1 sm:flex-none" value={person} onChange={(e) => setPerson(e.target.value)}><option value="">Aucun collaborateur</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>}
        <Button type="submit" className="ml-auto" disabled={!text.trim()}>Ajouter la note</Button>
      </div>
    </form>
  );
}
