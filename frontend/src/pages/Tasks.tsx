import { useState } from "react";
import { Empty, PageHeader, Panel } from "@/components/bits";
import { QuickTaskInput } from "@/components/quick-task";
import { TaskRow } from "@/components/rows";
import { Select } from "@/components/ui/fields";
import { Tabs } from "@/components/ui/tabs";
import { today } from "@/lib/dates";
import { byDue, taskCategories, taskTags, useData } from "@/lib/store";
import type { Task } from "@/lib/types";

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
  const data = useData();
  const { tasks } = data;
  const tags = taskTags(data);
  const [view, setView] = useState<View>("today");
  // « c:Run » pour une catégorie, « t:urgent » pour une étiquette.
  const [filter, setFilter] = useState("");
  const pool = tasks.filter((t) => !filter || (filter.startsWith("c:") ? t.category === filter.slice(2) : t.tags.includes(filter.slice(2))));
  const list = pool.filter(TEST[view]).sort(view === "done" ? (a, b) => b.doneOn.localeCompare(a.doneOn) : byDue);

  return (
    <>
      <PageHeader title="Tâches" lead="Ce que tu dois faire, toi. Les tâches de l’équipe restent dans vos outils de projet et de ticketing.">
        <Select aria-label="Filtrer les tâches" className="w-auto" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">Toutes les tâches</option>
          <optgroup label="Catégories">{taskCategories(data).map((c) => <option key={c} value={`c:${c}`}>{c}</option>)}</optgroup>
          {tags.length > 0 && <optgroup label="Étiquettes">{tags.map((t) => <option key={t} value={`t:${t}`}>@{t}</option>)}</optgroup>}
        </Select>
      </PageHeader>
      <QuickTaskInput due={view === "next" ? "" : today()} status={view === "waiting" ? "waiting" : "todo"} category={filter.startsWith("c:") ? filter.slice(2) : ""} onAdded={(t) => setView(t.status === "waiting" ? "waiting" : t.due && t.due <= today() ? "today" : "next")} />
      <Tabs label="Vues des tâches" value={view} onChange={setView} items={([["today", "Aujourd’hui"], ["next", "À venir"], ["waiting", "En attente"], ["done", "Terminées"]] as [View, string][]).map(([value, label]) => ({ value, label, count: pool.filter(TEST[value]).length }))}>
        {list.length ? <Panel><ul className="divide-y">{list.map((t) => <TaskRow key={t.id} task={t} />)}</ul></Panel> : <Empty>{EMPTY[view]}</Empty>}
      </Tabs>
    </>
  );
}
