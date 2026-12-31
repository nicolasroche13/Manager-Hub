import { Tabs as Primitive } from "radix-ui";
import type { ReactNode } from "react";

/** Barre d'onglets, défilante sur petit écran. Le contenu est rendu par la page. */
export function Tabs<T extends string>({
  value, onChange, items, label, children,
}: {
  value: T; onChange: (value: T) => void; items: { value: T; label: string; count?: number }[]; label: string; children: ReactNode;
}) {
  return (
    <Primitive.Root value={value} onValueChange={(next) => onChange(next as T)}>
      <Primitive.List aria-label={label} className="mb-5 flex gap-1 overflow-x-auto border-b">
        {items.map((item) => (
          <Primitive.Trigger
            key={item.value}
            value={item.value}
            className="flex h-11 shrink-0 items-center gap-2 border-b-2 border-transparent px-3 font-medium text-muted-foreground -outline-offset-2 hover:text-foreground data-[state=active]:border-primary data-[state=active]:text-foreground"
          >
            {item.label}
            {item.count !== undefined && <span className="text-sm text-muted-foreground tabular-nums">{item.count}</span>}
          </Primitive.Trigger>
        ))}
      </Primitive.List>
      <Primitive.Content value={value} className="outline-none">{children}</Primitive.Content>
    </Primitive.Root>
  );
}
