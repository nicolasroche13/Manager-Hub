import { ArrowLeft, Download, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Avatar, Badge, Empty, Panel, Section } from "@/components/bits";
import { LastExchange, RecordExchange, SinceExchange, Topics } from "@/components/exchange";
import { Confirm, openForm, toggleStep } from "@/components/forms";
import { LevelDialog, LevelMark } from "@/components/levels";
import { ObjectiveRow } from "@/components/objectives";
import { CommitmentRow, NoteComposer, NoteRow, TaskRow } from "@/components/rows";
import { TrainingRow } from "@/components/trainings";
import { Button } from "@/components/ui/button";
import { Tabs } from "@/components/ui/tabs";
import { downloadJson } from "@/lib/download";
import { today } from "@/lib/dates";
import { daysByMonth, leavePeriod, paidLeaveTaken, sum } from "@/lib/leave";
import { go } from "@/lib/router";
import { byDue, DEMO, levelOf, remove, useData } from "@/lib/store";
import { LEVELS } from "@/lib/types";

type View = "follow" | "notes" | "goals" | "growth";

const Add = ({ onClick, children }: { onClick: () => void; children: string }) => (
  <Button variant="outline" size="sm" onClick={onClick}><Plus />{children}</Button>
);

export function PersonPage({ id }: { id: string }) {
  const data = useData();
  const [view, setView] = useState<View>("follow");
  const [confirm, setConfirm] = useState(false);
  const [skill, setSkill] = useState("");
  const person = data.people.find((p) => p.id === id);

  if (!person)
    return <Empty>Cette fiche n’existe pas ou a été supprimée. <a className="font-medium text-primary underline" href="#collaborateurs">Retour à l’équipe</a></Empty>;

  const year = Number(today().slice(0, 4));
  const rest = sum(daysByMonth(data, id, year, "rest"));
  const period = leavePeriod(today());
  const leaves = paidLeaveTaken(data, id, today());
  const mine = <T extends { personId: string }>(list: T[]) => list.filter((x) => x.personId === id);
  const commitments = mine(data.commitments).filter((c) => !c.done).sort(byDue);
  const tasks = mine(data.tasks).filter((t) => t.status !== "done").sort(byDue);
  const notes = mine(data.notes).sort((a, b) => b.date.localeCompare(a.date));
  const goals = data.objectives.filter((o) => o.personIds.includes(id));
  const trainings = mine(data.trainings);
  const skills = data.skills.map((s) => ({ ...s, level: levelOf(data, id, s.id) })).sort((a, b) => b.level - a.level);
  const areas = data.areas.filter((a) => a.leadId === id || a.backupId === id);

  return (
    <>
      <a href="#collaborateurs" className="mb-4 inline-flex min-h-9 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />Collaborateurs</a>
      <div className="mb-6 flex flex-wrap items-start gap-5">
        <Avatar person={person} size={84} />
        <div className="flex-[1_1_300px]">
          <h1 className="text-[32px] leading-tight font-semibold tracking-[-0.02em]">{person.name}</h1>
          <p className="text-muted-foreground">{person.role}</p>
          {person.responsibilities && <p className="mt-2 max-w-[65ch]">{person.responsibilities}</p>}
          <p className="mt-2 flex flex-wrap gap-1.5">
            {person.scope.map((s) => <Badge key={s} tone="blue">{s}</Badge>)}
            <Badge>Build {person.build} %, Run {100 - person.build} %</Badge>
          </p>
          <p className="mt-2 text-sm"><a href="#conges" className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">Congés {period.start}-{period.start + 1} : {leaves.toLocaleString("fr-FR")} sur {person.leaveDays}{person.restDays > 0 && `. Repos ${year} : ${rest.toLocaleString("fr-FR")} sur ${person.restDays}`}</a></p>
          {areas.length > 0 && <p className="mt-2 text-sm text-muted-foreground">{areas.map((a) => `${a.name} (${a.leadId === id ? "référence" : "suppléance"})`).join(", ")}</p>}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => openForm("people", person)}><Pencil />Modifier</Button>
          {!DEMO && <Button variant="outline" size="icon" className="md:size-10" aria-label="Exporter la fiche" title="Exporter tout ce qui concerne cette personne" onClick={() => downloadJson(`fiche-${person.name}`, { person, notes, commitments: mine(data.commitments), tasks: mine(data.tasks), objectives: goals, trainings, ratings: mine(data.ratings), leaves: mine(data.leaves), areas: data.areas.filter((a) => [a.leadId, a.backupId, ...a.otherIds].includes(id)) })}><Download /></Button>}
          <Button variant="outline" size="icon" className="md:size-10" aria-label="Supprimer la fiche" onClick={() => setConfirm(true)}><Trash2 /></Button>
        </div>
      </div>

      <Tabs label="Rubriques de la fiche" value={view} onChange={setView} items={[
        { value: "follow", label: "Prochain échange", count: person.topics.length },
        { value: "notes", label: "Échanges et notes", count: notes.length },
        { value: "goals", label: "Objectifs", count: goals.length },
        { value: "growth", label: "Compétences et évolution" },
      ]}>
        {view === "follow" && (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="grid content-start gap-8">
            <Topics person={person} />
            <Section title="Engagements" action={<Add onClick={() => openForm("commitments", { personId: id })}>Engagement</Add>}>
              {commitments.length ? <Panel><ul className="divide-y">{commitments.map((c) => <CommitmentRow key={c.id} item={c} />)}</ul></Panel> : <Empty>Aucun engagement en cours avec {person.name}.</Empty>}
            </Section>
            <Section title="Mes actions" action={<Add onClick={() => openForm("tasks", { personId: id })}>Tâche</Add>}>
              {tasks.length ? <Panel><ul className="divide-y">{tasks.map((t) => <TaskRow key={t.id} task={t} />)}</ul></Panel> : <Empty>Rien à faire pour {person.name}.</Empty>}
            </Section>
          </div>
          <div className="grid content-start gap-8">
            <RecordExchange person={person} />
            <LastExchange person={person} />
            <SinceExchange person={person} />
          </div>
          </div>
        )}
        {view === "notes" && (
          <>
            <NoteComposer personId={id} />
            {notes.length ? <Panel><ul className="divide-y">{notes.map((n) => <NoteRow key={n.id} note={n} hidePerson />)}</ul></Panel> : <Empty>Aucun échange noté.</Empty>}
          </>
        )}
        {view === "goals" && (
          <Section title="Objectifs individuels" action={<Add onClick={() => openForm("objectives", { personIds: [id] })}>Objectif</Add>}>
            {goals.length ? <div className="grid gap-4">{goals.map((o) => <ObjectiveRow key={o.id} item={o} />)}</div> : <Empty>Aucun objectif individuel.</Empty>}
          </Section>
        )}
        {view === "growth" && (
          <div className="grid gap-8 lg:grid-cols-2">
            <Section title="Compétences">
              <ul className="divide-y rounded-xl border bg-card">
                {skills.map((s) => (
                  <li key={s.id}><button type="button" onClick={() => setSkill(s.id)} className="flex min-h-11 w-full items-center gap-3 px-4 py-1.5 text-left -outline-offset-2 hover:bg-muted"><LevelMark level={s.level} /><span className="flex-1">{s.name}</span><span className="text-sm text-muted-foreground">{LEVELS[s.level]}</span></button></li>
                ))}
              </ul>
            </Section>
            <div className="grid content-start gap-8">
              <Section title="Aspirations"><p className="max-w-[65ch]">{person.aspirations || "Non renseignées."}</p></Section>
              <Section title="Plan de développement" action={<Add onClick={() => openForm("people", person)}>Étape</Add>}>
                {person.plan.length ? person.plan.map((s) => (
                  <label key={s.id} className="flex min-h-10 items-center gap-3"><input type="checkbox" className="size-[18px] accent-primary" checked={s.done} onChange={() => toggleStep("people", id, s.id)} /><span className={s.done ? "text-muted-foreground line-through" : ""}>{s.text}</span></label>
                )) : <Empty>Aucune étape définie.</Empty>}
              </Section>
              <Section title="Formations" action={<Add onClick={() => openForm("trainings", { personId: id })}>Formation</Add>}>
                {trainings.length ? <Panel><ul className="divide-y">{trainings.map((t) => <TrainingRow key={t.id} item={t} hidePerson />)}</ul></Panel> : <Empty>Aucune formation.</Empty>}
              </Section>
            </div>
          </div>
        )}
      </Tabs>

      {skill && <LevelDialog personId={id} skillId={skill} onClose={() => setSkill("")} />}
      {confirm && <Confirm title={`Supprimer la fiche de ${person.name} ?`} description="Ses notes, engagements, évaluations, absences, formations et objectifs individuels seront aussi supprimés. Tes tâches sont conservées, sans lien avec la fiche." action="Supprimer la fiche" onClose={() => setConfirm(false)} onConfirm={() => { remove("people", id); go("collaborateurs"); }} />}
    </>
  );
}
