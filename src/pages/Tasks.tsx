import { Plus } from "lucide-react";
import { useState } from "react";
import { Empty, PageHeader, Panel } from "@/components/bits";
import { openForm } from "@/components/forms";
import { TaskRow } from "@/components/rows";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/fields";
import { Tabs } from "@/components/ui/tabs";
import { today } from "@/lib/dates";
import { byDue, save, useData } from "@/lib/store";
import { TASK_CATEGORIES, type Task } from "@/lib/types";
import { newId } from "@/lib/utils";

type View = "today" | "next" | "waiting" | "done";

const TEST: Record<View, (t: Task) => boolean> = {
  today: (t) => t.status === "todo" && !!t.due && t.due <= today(),
  next: (t) => t.status === "todo" && (!t.due || t.due > today()),
  waiting: (t) => t.status === "waiting",
  done: (t) => t.status === "done",
};
const EMPTY: Record<View, string> = {
  today: "Rien à faire aujourd’hui.",
  next: "Aucune tâche à venir.",
  waiting: "Rien n’est en attente.",
  done: "Aucune tâche terminée pour l’instant.",
};

export function Tasks() {
  const { tasks } = useData();
  const [view, setView] = useState<View>("today");
  const [category, setCategory] = useState("");
  const [title, setTitle] = useState("");
  const pool = tasks.filter((t) => !category || t.category === category);
  const list = pool.filter(TEST[view]).sort(view === "done" ? (a, b) => b.doneOn.localeCompare(a.doneOn) : byDue);

  return (
    <>
      <PageHeader title="Tâches" lead="Ce que tu dois faire, toi. Les tâches de l’équipe restent dans vos outils de projet et de ticketing.">
        <Select aria-label="Filtrer par catégorie" className="w-auto" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Toutes les catégories</option>{TASK_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </Select>
      </PageHeader>
      <form className="mb-4 flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) return;
        save("tasks", { id: newId(), title: title.trim(), notes: "", priority: "normal", category: category || "Équipe", due: view === "next" ? "" : today(), status: view === "waiting" ? "waiting" : "todo", repeat: "none", subtasks: [], personId: "", objectiveId: "", doneOn: "" }, "Tâche ajoutée");
        if (view === "done") setView("today");
        setTitle("");
      }}>
        <Input aria-label="Nouvelle tâche" placeholder={view === "next" ? "Ajouter une tâche sans date" : "Ajouter une tâche pour aujourd’hui"} value={title} onChange={(e) => setTitle(e.target.value)} />
        <Button type="submit" disabled={!title.trim()}><Plus />Ajouter</Button>
        <Button variant="outline" className="hidden sm:inline-flex" onClick={() => { openForm("tasks", { title }); setTitle(""); }}>Avec détails</Button>
      </form>
      <Tabs label="Vues des tâches" value={view} onChange={setView} items={([["today", "Aujourd’hui"], ["next", "À venir"], ["waiting", "En attente"], ["done", "Terminées"]] as [View, string][]).map(([value, label]) => ({ value, label, count: pool.filter(TEST[value]).length }))}>
        {list.length ? <Panel><ul className="divide-y">{list.map((t) => <TaskRow key={t.id} task={t} />)}</ul></Panel> : <Empty>{EMPTY[view]}</Empty>}
      </Tabs>
    </>
  );
}
