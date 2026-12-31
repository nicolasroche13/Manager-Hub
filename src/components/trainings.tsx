import { Badge, PersonLink, RowActions } from "@/components/bits";
import { openForm } from "@/components/forms";
import { daysUntil, shortDate } from "@/lib/dates";
import { remove, useData } from "@/lib/store";
import { TRAINING_STATUS, type Training } from "@/lib/types";

export const euros = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

export function Expiry({ item }: { item: Training }) {
  if (item.kind !== "certification" || !item.expires) return null;
  const n = daysUntil(item.expires);
  if (n < 0) return <Badge tone="late">Expirée le {shortDate(item.expires)}</Badge>;
  if (n <= 90) return <Badge tone="wait">Expire le {shortDate(item.expires)}</Badge>;
  return <Badge tone="good">Valide jusqu’au {shortDate(item.expires)}</Badge>;
}

export function TrainingRow({ item, hidePerson, hideStatus }: { item: Training; hidePerson?: boolean; hideStatus?: boolean }) {
  const { people, settings } = useData();
  return (
    <li className="flex items-start gap-2 py-3 pr-2 pl-4">
      <div className="flex-1">
        <p className="font-medium">{item.title}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          {!hidePerson && <PersonLink person={people.find((p) => p.id === item.personId)} />}
          {!hideStatus && <span>{TRAINING_STATUS[item.status]}</span>}
          {item.date && <span>{shortDate(item.date)}</span>}
          {settings.budget && item.cost > 0 && <span>{euros(item.cost)}</span>}
          <Expiry item={item} />
        </div>
      </div>
      <RowActions name={item.title} onEdit={() => openForm("trainings", item)} onDelete={() => remove("trainings", item.id)} />
    </li>
  );
}
