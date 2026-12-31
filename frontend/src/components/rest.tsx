/** Repos obligatoires : ce qui est en retard, à imposer, et ce qui reste à poser ce mois-ci. */
import { CalendarPlus } from "lucide-react";
import { openForm } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { today } from "@/lib/dates";
import { formatDays, suggestRest, type RestStatus } from "@/lib/leave";
import { useData } from "@/lib/store";
import { shortName } from "@/lib/utils";

export function RestAlerts({ status }: { status: RestStatus[] }) {
  const data = useData();
  const late = status.filter((s) => s.late > 0);
  const month = status.filter((s) => s.month > 0);
  return (
    <div className="mb-4 grid gap-4">
      {late.length > 0 && (
        <div className="rounded-xl bg-late-soft p-4">
          <p className="mb-2 font-semibold text-late">En retard, à poser d’office</p>
          <ul className="grid gap-2">
            {late.map(({ person, late: days }) => (
              <li key={person.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <span>{person.name} : <strong>{formatDays(days)}</strong></span>
                <Button variant="outline" size="sm" aria-label={`Poser d’office pour ${person.name}`} onClick={() => openForm("leaves", suggestRest(data, person.id, days, today()))}><CalendarPlus />Poser d’office</Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {month.length > 0 && <p className="max-w-[70ch] text-muted-foreground">À poser ce mois-ci : <strong className="text-foreground">{month.map((s) => `${shortName(s.person, data.people)} (${formatDays(s.month)})`).join(", ")}</strong>.</p>}
    </div>
  );
}
