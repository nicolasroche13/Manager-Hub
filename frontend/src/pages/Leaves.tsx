import { ChevronLeft, ChevronRight, Plus, Users } from "lucide-react";
import { useState } from "react";
import { Avatar, Empty, PageHeader, Section } from "@/components/bits";
import { openForm } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/fields";
import { addDays, addMonth, shortDate, today } from "@/lib/dates";
import { formatDays, holidayName, isWorked, leaveOn, REST_PER_MONTH, restByMonth, restMissing, restToPlan } from "@/lib/leave";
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
  const toPlan = restToPlan(data, first);

  if (!data.people.length) return <><PageHeader title="Congés" /><Empty>Ajoute d’abord tes collaborateurs.</Empty></>;

  return (
    <>
      <PageHeader title="Congés" lead="Un suivi pour toi. Les demandes officielles restent dans l’outil de l’entreprise.">
        <Button variant="outline" onClick={() => setSetup(true)}><Users />Qui a des repos ?</Button>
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
            <p className="mb-3 max-w-[70ch] text-muted-foreground">
              {toPlan.length
                ? <>Il manque en {monthName(first).toLowerCase()} : <strong className="text-foreground">{toPlan.map(({ person, missing }) => `${shortName(person, data.people)} (${formatDays(missing)})`).join(", ")}</strong>.</>
                : `Tout est posé pour ${monthName(first).toLowerCase()}.`}
            </p>
            <div className="relative overflow-x-auto rounded-xl border bg-card">
              <table className="w-full min-w-[860px] border-separate border-spacing-0 text-sm">
                <thead><tr>
                  <th scope="col" className="sticky left-0 z-10 min-w-[120px] border-b bg-card px-3 py-2 text-left font-medium">Équipe</th>
                  {MONTHS.map((m, i) => <th key={m} scope="col" className="border-b p-1 text-center font-medium"><button type="button" aria-pressed={i === month - 1} onClick={() => setFirst(`${year}-${String(i + 1).padStart(2, "0")}-01`)} className={cn("h-9 w-full rounded-md hover:bg-muted", i === month - 1 && "text-primary underline underline-offset-4")}>{m}</button></th>)}
                  <th scope="col" className="border-b px-3 py-2 text-right font-medium">Posés</th>
                  <th scope="col" className="border-b px-3 py-2 text-right font-medium">Restants</th>
                </tr></thead>
                <tbody>
                  {concerned.map((p) => {
                    const months = restByMonth(data, p.id, year);
                    const total = months.reduce((a, b) => a + b, 0);
                    return (
                      <tr key={p.id}>
                        <th scope="row" className="sticky left-0 z-10 bg-card px-3 text-left font-medium whitespace-nowrap">{shortName(p, data.people)}</th>
                        {months.map((n, i) => {
                          const missing = restMissing(months, i, p.restDays);
                          const when = `${year}-${String(i + 1).padStart(2, "0")}`;
                          const tone = !missing ? (n ? "bg-good-soft text-good" : "text-muted-foreground") : when < now.slice(0, 7) ? "bg-late-soft text-late" : when === now.slice(0, 7) ? "bg-wait-soft text-wait" : "text-muted-foreground";
                          return <td key={i} className="p-0.5 text-center"><span className={cn("grid h-9 place-items-center rounded-md font-medium tabular-nums", tone)}>{n.toLocaleString("fr-FR")}<span className="sr-only"> sur {REST_PER_MONTH}{missing ? `, manque ${formatDays(missing)}` : ""}</span></span></td>;
                        })}
                        <td className="px-3 text-right font-semibold tabular-nums">{total.toLocaleString("fr-FR")} / {p.restDays}</td>
                        <td className="px-3 text-right tabular-nums">{Math.max(0, p.restDays - total).toLocaleString("fr-FR")}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">{REST_PER_MONTH} jours attendus par mois, jusqu’au total de l’année. Rouge : mois passé incomplet. Jaune : mois en cours.</p>
          </>
        ) : <Empty>Personne n’a encore de repos à poser. Indique qui est concerné avec « Qui a des repos ? ».</Empty>}
      </Section>
      {setup && <RestSetup onClose={() => setSetup(false)} />}
    </>
  );
}

function RestSetup({ onClose }: { onClose: () => void }) {
  const { people } = useData();
  const [days, setDays] = useState<Record<string, number>>(Object.fromEntries(people.map((p) => [p.id, p.restDays])));
  return (
    <Dialog open onClose={onClose} title="Qui a des repos à poser ?" description="Coche les personnes concernées et ajuste leur nombre de jours par an.">
      <form onSubmit={(e) => { e.preventDefault(); change((d) => d.people.forEach((p) => { p.restDays = days[p.id] ?? p.restDays; }), "Repos mis à jour"); onClose(); }}>
        <ul className="divide-y">
          {people.map((p) => (
            <li key={p.id} className="flex min-h-14 items-center gap-3">
              <label className="flex min-h-11 flex-1 items-center gap-3"><input type="checkbox" className="size-5 accent-primary" checked={days[p.id] > 0} onChange={(e) => setDays({ ...days, [p.id]: e.target.checked ? 22 : 0 })} /><Avatar person={p} size={32} />{p.name}</label>
              {days[p.id] > 0 && <Input type="number" min={1} max={366} aria-label={`Jours par an pour ${p.name}`} className="w-20" value={days[p.id]} onChange={(e) => setDays({ ...days, [p.id]: Math.min(366, Math.max(1, Math.round(Number(e.target.value)) || 1)) })} />}
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Annuler</Button><Button type="submit">Enregistrer</Button></div>
      </form>
    </Dialog>
  );
}
