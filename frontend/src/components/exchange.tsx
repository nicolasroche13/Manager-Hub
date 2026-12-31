/** Préparer un échange avec un collaborateur, puis en garder la trace. */
import { Plus, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Empty, Section } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/fields";
import { relativeDate, shortDate, today } from "@/lib/dates";
import { change, lastExchange, useData } from "@/lib/store";
import { LEVELS, type Data, type Person } from "@/lib/types";
import { newId } from "@/lib/utils";

/** Modifie les sujets d'une personne à partir de leur dernier état. */
const editTopics = (id: string, edit: (topics: Person["topics"]) => Person["topics"], message?: string) =>
  change((draft) => {
    const person = draft.people.find((p) => p.id === id);
    if (person) person.topics = edit(person.topics);
  }, message);

const addTopic = (id: string, text: string, message?: string) =>
  editTopics(id, (topics) => [...topics, { id: newId(), text: text.trim(), done: false }], message);

export function Topics({ person }: { person: Person }) {
  const [text, setText] = useState("");
  return (
    <Section title="Sujets à aborder">
      <form className="mb-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; addTopic(person.id, text); setText(""); }}>
        <Input aria-label="Nouveau sujet à aborder" placeholder="Ajouter un sujet pour la prochaine fois" maxLength={300} value={text} onChange={(e) => setText(e.target.value)} />
        <Button type="submit" variant="outline" disabled={!text.trim()}><Plus />Ajouter</Button>
      </form>
      {person.topics.length ? (
        <ul>
          {person.topics.map((t) => (
            <li key={t.id} className="flex items-center gap-2">
              <label className="flex min-h-11 flex-1 items-center gap-3 md:min-h-10">
                <input type="checkbox" className="size-[18px] shrink-0 accent-primary" checked={t.done} onChange={() => editTopics(person.id, (all) => all.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))} />
                <span className={t.done ? "text-muted-foreground line-through" : ""}>{t.text}</span>
              </label>
              <Button variant="ghost" size="icon" aria-label={`Retirer le sujet : ${t.text}`} onClick={() => editTopics(person.id, (all) => all.filter((x) => x.id !== t.id), "Sujet retiré")}><X /></Button>
            </li>
          ))}
        </ul>
      ) : <Empty>Rien de prévu. Note ici ce que tu ne veux pas oublier.</Empty>}
    </Section>
  );
}

/** Crée la note d'échange avec les sujets cochés, et garde les autres pour la fois suivante. */
export function RecordExchange({ person }: { person: Person }) {
  const [text, setText] = useState("");
  const [date, setDate] = useState(today);
  const covered = person.topics.filter((t) => t.done);

  function submit(event: FormEvent) {
    event.preventDefault();
    const list = covered.length ? `Sujets abordés :\n${covered.map((t) => `- ${t.text}`).join("\n")}` : "";
    change((draft) => {
      draft.notes.push({ id: newId(), text: [text.trim(), list].filter(Boolean).join("\n\n"), category: "Échange", date, personId: person.id, objectiveId: "", taskId: "" });
      const target = draft.people.find((p) => p.id === person.id)!;
      target.topics = target.topics.filter((t) => !t.done);
    }, "Échange noté");
    setText("");
    setDate(today());
  }

  return (
    <Section title="Noter l’échange">
      <form onSubmit={submit} className="rounded-xl bg-muted p-3">
        <Textarea aria-label="Résumé de l’échange" rows={4} placeholder="Ce qui s’est dit, ce qui est décidé…" value={text} onChange={(e) => setText(e.target.value)} />
        {covered.length > 0 && <p className="mt-2 text-sm text-muted-foreground">{covered.length > 1 ? `Les ${covered.length} sujets cochés seront ajoutés à la note.` : "Le sujet coché sera ajouté à la note."}</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          <Input type="date" aria-label="Date de l’échange" className="w-auto flex-1" required max={today()} value={date} onChange={(e) => setDate(e.target.value)} />
          <Button type="submit" disabled={!date || (!text.trim() && !covered.length)}>Enregistrer</Button>
        </div>
      </form>
    </Section>
  );
}

export function LastExchange({ person }: { person: Person }) {
  const data = useData();
  const last = lastExchange(data, person.id);
  const note = data.notes.findLast((n) => n.personId === person.id && n.category === "Échange" && n.date === last);
  if (!note) return null;
  return (
    <Section title="La dernière fois" action={<span className="text-sm text-muted-foreground">{relativeDate(last)}</span>}>
      <p className="whitespace-pre-wrap">{note.text}</p>
    </Section>
  );
}

/** Ce qui a bougé pour cette personne après une date. */
function eventsAfter(data: Data, id: string, since: string) {
  const events: { date: string; text: string }[] = [];
  for (const c of data.commitments) if (c.personId === id) for (const l of c.log) events.push({ date: l.date, text: `${c.title} : ${l.text}` });
  for (const t of data.tasks) if (t.personId === id && t.doneOn) events.push({ date: t.doneOn, text: `Fait : ${t.title}` });
  for (const o of data.objectives) if (o.personIds.includes(id)) for (const u of o.updates) events.push({ date: u.date, text: `${o.title} : ${u.progress} %${u.text ? `, ${u.text}` : ""}` });
  for (const r of data.ratings) if (r.personId === id) events.push({ date: r.date, text: `${data.skills.find((s) => s.id === r.skillId)?.name} : ${LEVELS[r.level].toLowerCase()}` });
  for (const t of data.trainings) if (t.personId === id && t.status === "done" && t.date) events.push({ date: t.date, text: `Formation réalisée : ${t.title}` });
  return events.filter((e) => e.date > since && e.date <= today()).sort((a, b) => b.date.localeCompare(a.date));
}

export function SinceExchange({ person }: { person: Person }) {
  const data = useData();
  const since = lastExchange(data, person.id);
  const events = since ? eventsAfter(data, person.id, since) : [];
  if (!events.length) return null;
  return (
    <Section title="Depuis">
      <ul className="grid gap-2">
        {events.map((e, i) => <li key={i} className="flex gap-3"><span className="w-20 shrink-0 text-sm text-muted-foreground">{shortDate(e.date)}</span><span>{e.text}</span></li>)}
      </ul>
    </Section>
  );
}

/** Ajout rapide d'un sujet depuis n'importe quelle page. */
export function TopicDialog({ personId, onClose }: { personId: string; onClose: () => void }) {
  const { people } = useData();
  const [person, setPerson] = useState(people.some((p) => p.id === personId) ? personId : people[0].id);
  const [text, setText] = useState("");
  return (
    <Dialog open onClose={onClose} title="Sujet à aborder">
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; addTopic(person, text, "Sujet ajouté"); onClose(); }}>
        <div>
          <label htmlFor="topic-person" className="mb-1 block text-sm font-medium">Avec qui ?</label>
          <Select id="topic-person" value={person} onChange={(e) => setPerson(e.target.value)}>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
        </div>
        <div>
          <label htmlFor="topic-text" className="mb-1 block text-sm font-medium">De quoi veux-tu parler ?</label>
          <Input id="topic-text" maxLength={300} value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Annuler</Button><Button type="submit" disabled={!text.trim()}>Ajouter</Button></div>
      </form>
    </Dialog>
  );
}
