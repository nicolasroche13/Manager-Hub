/** Ajout d'une tâche en une phrase, avec un aperçu de ce qui est compris. */
import { Plus } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/bits";
import { openForm } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/fields";
import { relativeDate } from "@/lib/dates";
import { parseTask } from "@/lib/quick-task";
import { save, taskCategories, useData } from "@/lib/store";
import { PRIORITY, REPEAT, type Task } from "@/lib/types";
import { newId } from "@/lib/utils";

export function QuickTaskInput({ due = "", status = "todo", category = "", onAdded }: { due?: string; status?: Task["status"]; category?: string; onAdded?: (task: Task) => void }) {
  const data = useData();
  const [text, setText] = useState("");
  const read = parseTask(text, taskCategories(data));
  const values = { title: read.title, due: read.due || due, priority: read.priority, tags: read.tags, category: read.category || category || "Équipe", repeat: read.repeat, status };

  function add() {
    if (!read.title) return;
    const task: Task = { ...values, id: newId(), notes: "", subtasks: [], personId: "", objectiveId: "", doneOn: "" };
    save("tasks", task, `Ajoutée : ${task.due ? relativeDate(task.due).toLowerCase() : "sans date"}`);
    setText("");
    onAdded?.(task);
  }

  return (
    <form className="mb-4" onSubmit={(e) => { e.preventDefault(); add(); }}>
      <div className="flex gap-2">
        <Input aria-label="Nouvelle tâche" aria-describedby="quick-help" autoComplete="off" maxLength={300} placeholder="Remplir le fichier pour le 24 octobre !P1 @urgent" value={text} onChange={(e) => setText(e.target.value)} />
        <Button type="submit" disabled={!read.title}><Plus />Ajouter</Button>
        <Button variant="outline" className="hidden sm:inline-flex" onClick={() => { openForm("tasks", values); setText(""); }}>Avec détails</Button>
      </div>
      <div id="quick-help" className="mt-2 flex min-h-6 flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
        {text.trim() ? (
          <>
            <span className="mr-1 text-foreground">{read.title || "Il manque le titre"}</span>
            <Badge tone="blue">{values.due ? relativeDate(values.due) : "Sans date"}</Badge>
            {read.repeat !== "none" && <Badge tone="blue">{REPEAT[read.repeat]}</Badge>}
            {read.priority !== "normal" && <Badge tone={read.priority === "high" ? "late" : "neutral"}>Priorité {PRIORITY[read.priority].toLowerCase()}</Badge>}
            <Badge>{values.category}</Badge>
            {read.tags.map((t) => <Badge key={t}>@{t}</Badge>)}
          </>
        ) : "Date en toutes lettres, !P1 à !P3 pour la priorité, @étiquette, #catégorie."}
      </div>
    </form>
  );
}
