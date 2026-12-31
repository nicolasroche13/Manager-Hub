/** Petits éléments partagés par toutes les pages. */
import { Pencil, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { daysUntil, relativeDate } from "@/lib/dates";
import type { Person } from "@/lib/types";
import { cn, initials } from "@/lib/utils";

export function PageHeader({ title, lead, children }: { title: string; lead?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div>
        <h1 className="text-[32px] leading-tight font-semibold tracking-[-0.02em]">{title}</h1>
        {lead && <p className="mt-1 max-w-[65ch] text-muted-foreground">{lead}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Section({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mb-2 flex min-h-9 items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export const Panel = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cn("rounded-xl border bg-card", className)}>{children}</div>
);

export const Empty = ({ children }: { children: ReactNode }) => (
  <p className="rounded-xl bg-muted px-4 py-6 text-center text-muted-foreground">{children}</p>
);

const TONES = {
  neutral: "bg-muted text-muted-foreground",
  blue: "bg-accent text-accent-foreground",
  late: "bg-late-soft text-late",
  wait: "bg-wait-soft text-wait",
  good: "bg-good-soft text-good",
};

export const Badge = ({ tone = "neutral", children }: { tone?: keyof typeof TONES; children: ReactNode }) => (
  <span className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[13px] font-medium whitespace-nowrap", TONES[tone])}>{children}</span>
);

export function Due({ date, done }: { date: string; done?: boolean }) {
  if (!date) return <span className="text-sm whitespace-nowrap text-muted-foreground">Sans date</span>;
  const n = daysUntil(date);
  return (
    <span className={cn("shrink-0 text-sm whitespace-nowrap", done || n > 1 ? "text-muted-foreground" : n < 0 ? "font-semibold text-late" : "font-semibold text-foreground")}>
      {relativeDate(date)}
    </span>
  );
}

export function Avatar({ person, size = 36 }: { person: Person; size?: number }) {
  return person.photo ? (
    <img src={person.photo} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-full bg-accent font-semibold text-accent-foreground" style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {initials(person.name)}
    </span>
  );
}

export const PersonLink = ({ person }: { person?: Person }) =>
  person ? (
    <a href={`#collaborateurs-${person.id}`} className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">{person.name}</a>
  ) : null;

export const Progress = ({ value, label }: { value: number; label: string }) => (
  <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-muted">
    <div className="h-full rounded-full bg-primary" style={{ width: `${value}%` }} />
  </div>
);

export const RowActions = ({ name, onEdit, onDelete }: { name: string; onEdit?: () => void; onDelete?: () => void }) => (
  <span className="flex shrink-0">
    {onEdit && <Button variant="ghost" size="icon" aria-label={`Modifier : ${name}`} onClick={onEdit}><Pencil /></Button>}
    {onDelete && <Button variant="ghost" size="icon" aria-label={`Supprimer : ${name}`} onClick={onDelete}><Trash2 /></Button>}
  </span>
);

export const Filter = ({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) => (
  <button type="button" aria-pressed={active} onClick={onClick} className={cn("h-11 rounded-full border px-4 text-sm font-medium md:h-8 md:px-3", active ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}>
    {children}
  </button>
);
