import { useState } from "react";
import { Empty, Filter, PageHeader, Panel } from "@/components/bits";
import { NoteComposer, NoteRow } from "@/components/rows";
import { Input } from "@/components/ui/fields";
import { useData } from "@/lib/store";
import { NOTE_CATEGORIES } from "@/lib/types";
import { fold } from "@/lib/utils";

export function Notes() {
  const { notes, people } = useData();
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const q = fold(query.trim());
  const list = notes
    .filter((n) => (!category || n.category === category) && fold(n.text + " " + (people.find((p) => p.id === n.personId)?.name ?? "")).includes(q))
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <PageHeader title="Notes" lead="Une note liée à un collaborateur apparaît aussi dans l’historique de sa fiche." />
      <NoteComposer />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Filter active={!category} onClick={() => setCategory("")}>Toutes</Filter>
        {NOTE_CATEGORIES.map((c) => <Filter key={c} active={category === c} onClick={() => setCategory(category === c ? "" : c)}>{c}</Filter>)}
        <Input type="search" aria-label="Filtrer les notes" placeholder="Filtrer les notes" className="ml-auto w-full sm:w-56" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {list.length ? <Panel><ul className="divide-y">{list.map((n) => <NoteRow key={n.id} note={n} />)}</ul></Panel> : <Empty>Aucune note ne correspond.</Empty>}
    </>
  );
}
