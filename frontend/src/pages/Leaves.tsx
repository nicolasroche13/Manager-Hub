import { ChevronLeft, ChevronRight, Plus, Users } from "lucide-react";
import { useState } from "react";
import { Avatar, Empty, PageHeader, Progress, Section } from "@/components/bits";
import { openForm } from "@/components/forms";
import { RestAlerts } from "@/components/rest";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/fields";
import { addDays, addMonth, shortDate, today } from "@/lib/dates";
import { daysByMonth, formatDays, holidayName, isWorked, leaveOn, leavePeriod, paidLeaveTaken, REST_PER_MONTH, restDue, restStatus, sum } from "@/lib/leave";
import { change, useData } from "@/lib/store";
import { LEAVE, type Leave } from "@/lib/types";
import { cn, shortName } from "@/lib/utils";

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const STYLE: Record<Leave["kind"], [string, string]> = {
  rest: ["R", "bg-primary text-primary-foreground"],
  leave: ["C", "bg-good text-background"],
  other: ["A", "bg-muted-foreground text-background"],
};
const monthName = (first: string) => {
  const [y, m] = first.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }).replace(/^./, (c) => c.toUpperCase());
};

/** Sur un petit écran, amène la colonne du jour à la vue sans déplacer la page. */
const showToday = (cell: HTMLElement | null) => {
  const box = cell?.closest<HTMLElement>("[data-scroll]");
  if (cell && box) box.scrollLeft = cell.offsetLeft - box.clientWidth / 2;
};

export function Leaves() {
  const data = useData();
  const now = today();
  const [first, setFirst] = useState(now.slice(0, 8) + "01");
  const [setup, setSetup] = useState(false);
  const [year, month] = first.split("-").map(Number);
  const days: string[] = [];
  for (let d = first; d.slice(0, 7) === first.slice(0, 7); d = addDays(d, 1)) days.push(d);
  const concerned = data.people.filter((p) => p.restDays > 0);
  const status = restStatus(data, first);
  const since = data.settings.restSince;
  const period = leavePeriod(first);
  const isCurrent = first.slice(0, 7) === now.slice(0, 7);

  if (!data.people.length) return <><PageHeader title="Congés" /><Empty>Ajoute d’abord tes collaborateurs.</Empty></>;

  return (
    <>
      <PageHeader title="Congés" lead="Un suivi pour toi. Les demandes officielles restent dans l’outil de l’entreprise.">
        <Button variant="outline" onClick={() => setSetup(true)}><Users />Jours par personne</Button>
        <Button onClick={() => openForm("leaves")}><Plus />Poser</Button>
      </PageHeader>

      <Section title={monthName(first)} className="mb-10" action={
        <span className="flex gap-1">
          <Button variant="ghost" size="icon" aria-label="Mois précédent" onClick={() => setFirst(addDays(first, -1).slice(0, 8) + "01")}><ChevronLeft /></Button>
          <Button variant="outline" size="sm" onClick={() => setFirst(now.slice(0, 8) + "01")}>Ce mois</Button>
          <Button variant="ghost" size="icon" aria-label="Mois suivant" onClick={() => setFirst(addMonth(first))}><ChevronRight /></Button>
        </span>
      }>
        <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
          {Object.entries(LEAVE).map(([kind, name]) => <li key={kind} className="flex items-center gap-2"><span aria-hidden className={cn("grid size-6 place-items-center rounded-md text-[13px] font-semibold", STYLE[kind as Leave["kind"]][1])}>{STYLE[kind as Leave["kind"]][0]}</span>{name}</li>)}
          <li className="flex items-center gap-2"><span aria-hidden className="size-6 rounded-md bg-muted" />Week-end ou férié</li>
        </ul>
        <div data-scroll className="relative overflow-x-auto rounded-xl border bg-card">
          <table className="w-full border-separate border-spacing-0">
            <thead><tr>
              <th scope="col" className="sticky left-0 z-10 min-w-[120px] border-b bg-card px-3 py-2 text-left text-sm font-medium">Équipe</th>
              {days.map((d) => (
                <th key={d} ref={d === now ? showToday : undefined} scope="col" title={holidayName(d)} className={cn("min-w-8 border-b py-2 text-center text-[13px] font-medium", !isWorked(d) && "bg-muted text-muted-foreground", d === now && "text-primary underline underline-offset-4")}>
                  {Number(d.slice(8))}
                </th>
              ))}
            </tr></thead>
            <tbody>
              {data.people.map((p) => (
                <tr key={p.id} className="[&>*]:border-b last:[&>*]:border-0">
                  <th scope="row" className="sticky left-0 z-10 bg-card px-3 text-left text-sm font-medium whitespace-nowrap"><a href={`#collaborateurs-${p.id}`} className="hover:underline">{shortName(p, data.people)}</a></th>
                  {days.map((d) => {
                    const leave = leaveOn(data, p.id, d);
                    if (!isWorked(d)) return <td key={d} className="bg-muted" />;
                    return (
                      <td key={d} className="p-px">
                        <button type="button"
                          aria-label={leave ? `${p.name}, ${shortDate(d)} : ${LEAVE[leave.kind]}${leave.half ? ", demi-journée" : ""}` : `Poser pour ${p.name} le ${shortDate(d)}`}
                          onClick={() => openForm("leaves", leave ?? { personId: p.id, startOn: d, endOn: d, kind: p.restDays ? "rest" : "leave" })}
                          className={cn("grid h-10 w-full place-items-center rounded-md text-[13px] font-semibold", leave ? STYLE[leave.kind][1] : "hover:bg-accent")}>
                          {leave ? (leave.half ? "½" : STYLE[leave.kind][0]) : ""}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title={`Repos à poser en ${year}`}>
        {concerned.length ? (
          <>
            {isCurrent && status.length > 0 ? <RestAlerts status={status} /> : (
              <p className="mb-3 max-w-[70ch] text-muted-foreground">
                {status.length
                  ? <>À poser d’ici fin {monthName(first).toLowerCase()}, reports compris : <strong className="text-foreground">{status.map((x) => `${shortName(x.person, data.people)} (${formatDays(x.late + x.month)})`).join(", ")}</strong>.</>
                  : first < since ? "Le suivi n’a pas encore commencé ce mois-là." : `Tout est posé jusqu’à fin ${monthName(first).toLowerCase()}.`}
              </p>
            )}
            <div className="relative overflow-x-auto rounded-xl border bg-card">
              <table className="w-full min-w-[860px] border-separate border-spacing-0 text-sm">
                <thead><tr>
                  <th scope="col" className="sticky left-0 z-10 min-w-[120px] border-b bg-card px-3 py-2 text-left font-medium">Équipe</th>
                  {MONTHS.map((m, i) => <th key={m} scope="col" className="border-b p-1 text-center font-medium"><button type="button" aria-pressed={i === month - 1} onClick={() => setFirst(`${year}-${String(i + 1).padStart(2, "0")}-01`)} className={cn("h-9 w-full rounded-md hover:bg-muted", i === month - 1 && "text-primary underline underline-offset-4")}>{m}</button></th>)}
                  <th scope="col" className="border-b px-3 py-2 text-right font-medium">Posés</th>
                  <th scope="col" className="border-b px-3 py-2 text-right font-medium">À poser</th>
                </tr></thead>
                <tbody>
                  {concerned.map((p) => {
                    const months = daysByMonth(data, p.id, year, "rest");
                    const total = sum(months);
                    const left = restDue(data, p, since, year, 11);
                    return (
                      <tr key={p.id}>
                        <th scope="row" className="sticky left-0 z-10 bg-card px-3 text-left font-medium whitespace-nowrap">{shortName(p, data.people)}</th>
                        {months.map((n, i) => {
                          const due = restDue(data, p, since, year, i);
                          const when = `${year}-${String(i + 1).padStart(2, "0")}`;
                          const current = now.slice(0, 7);
                          const tone = !due ? (n ? "bg-good-soft text-good" : "text-muted-foreground") : when < current ? "bg-wait-soft text-wait" : when === current ? "bg-late-soft text-late" : "text-muted-foreground";
                          return <td key={i} className="p-0.5 text-center"><span title={due ? `${formatDays(due)} à poser fin ${MONTHS[i]}` : undefined} className={cn("grid h-9 place-items-center rounded-md font-medium tabular-nums", tone)}>{when < since.slice(0, 7) && !n ? "–" : n.toLocaleString("fr-FR")}{due > 0 && when <= current && <span className="sr-only">, {formatDays(due)} à poser, reports compris</span>}</span></td>;
                        })}
                        <td className="px-3 text-right font-semibold tabular-nums">{total.toLocaleString("fr-FR")} / {p.restDays}</td>
                        <td className="px-3 text-right tabular-nums">{left.toLocaleString("fr-FR")}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">{REST_PER_MONTH} jours par mois, jusqu’au total de l’année. Rouge : à poser ce mois-ci. Jaune : non posé, reporté. Vert : à jour. Un retard passe aussi d’une année à l’autre.</p>
          </>
        ) : <Empty>Personne n’a encore de repos à poser. Indique qui est concerné avec « Jours par personne ».</Empty>}
      </Section>

      <Section title={`Congés payés, juin ${period.start} à mai ${period.start + 1}`} className="mt-10">
        <ul className="grid gap-x-10 gap-y-4 md:grid-cols-2">
          {data.people.map((p) => {
            const taken = paidLeaveTaken(data, p.id, first);
            const left = p.leaveDays - taken;
            return (
              <li key={p.id}>
                <div className="mb-1.5 flex items-baseline justify-between gap-4">
                  <span>{p.name}</span>
                  <span className="text-sm whitespace-nowrap text-muted-foreground"><strong className="text-foreground tabular-nums">{taken.toLocaleString("fr-FR")} / {p.leaveDays}</strong>{left >= 0 ? `, reste ${left.toLocaleString("fr-FR")}` : `, ${formatDays(-left)} en trop`}</span>
                </div>
                <Progress value={p.leaveDays ? Math.min(100, Math.round((taken / p.leaveDays) * 100)) : 0} label={`Congés posés par ${p.name}`} />
              </li>
            );
          })}
        </ul>
      </Section>
      {setup && <RestSetup onClose={() => setSetup(false)} />}
    </>
  );
}

function RestSetup({ onClose }: { onClose: () => void }) {
  const { people, settings } = useData();
  const [days, setDays] = useState(Object.fromEntries(people.map((p) => [p.id, { leave: p.leaveDays, rest: p.restDays }])));
  const [since, setSince] = useState(settings.restSince.slice(0, 7));
  const set = (id: string, key: "leave" | "rest", value: string) =>
    setDays((old) => ({ ...old, [id]: { ...old[id], [key]: Math.min(366, Math.max(0, Math.round(Number(value)) || 0)) } }));

  function submit() {
    change((d) => {
      for (const p of d.people) if (days[p.id]) { p.leaveDays = days[p.id].leave; p.restDays = days[p.id].rest; }
      if (/^\d{4}-\d{2}$/.test(since)) d.settings.restSince = `${since}-01`;
    }, "Jours mis à jour");
    onClose();
  }

  return (
    <Dialog open onClose={onClose} title="Jours par personne" description="Nombre de jours par an. Coche « Repos » pour les personnes concernées.">
      <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <div aria-hidden className="grid grid-cols-[minmax(0,1fr)_76px_124px] gap-3 pb-1 text-sm text-muted-foreground"><span /><span>Congés</span><span>Repos</span></div>
        <ul className="divide-y">
          {people.map((p) => (
            <li key={p.id} className="grid min-h-14 grid-cols-[minmax(0,1fr)_76px_124px] items-center gap-3">
              <span className="flex items-center gap-3"><Avatar person={p} size={32} /><span className="truncate">{p.name}</span></span>
              <Input type="number" min={0} max={366} aria-label={`Congés par an pour ${p.name}`} value={days[p.id]?.leave ?? 25} onChange={(e) => set(p.id, "leave", e.target.value)} />
              <span className="flex items-center gap-2">
                <label className="grid size-11 shrink-0 place-items-center"><input type="checkbox" aria-label={`${p.name} a des repos`} className="size-5 accent-primary" checked={(days[p.id]?.rest ?? 0) > 0} onChange={(e) => set(p.id, "rest", e.target.checked ? "22" : "0")} /></label>
                {(days[p.id]?.rest ?? 0) > 0 && <Input type="number" min={1} max={366} aria-label={`Repos par an pour ${p.name}`} value={days[p.id].rest} onChange={(e) => set(p.id, "rest", e.target.value)} />}
              </span>
            </li>
          ))}
        </ul>
        <label className="mt-4 block text-sm font-medium">Suivre les repos depuis<Input type="month" required className="mt-1 block max-w-52" value={since} onChange={(e) => setSince(e.target.value)} /></label>
        <div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Annuler</Button><Button type="submit">Enregistrer</Button></div>
      </form>
    </Dialog>
  );
}
