import { DropdownMenu as Primitive } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type MenuItem = { label: string; icon?: ReactNode; onSelect: () => void; danger?: boolean };

export function Menu({ trigger, items }: { trigger: ReactNode; items: MenuItem[] }) {
  return (
    <Primitive.Root>
      <Primitive.Trigger asChild>{trigger}</Primitive.Trigger>
      <Primitive.Portal>
        <Primitive.Content align="end" sideOffset={6} className="z-50 min-w-52 rounded-xl border bg-card p-1.5 shadow-xl">
          {items.map((item) => (
            <Primitive.Item
              key={item.label}
              onSelect={item.onSelect}
              className={cn(
                "flex h-11 cursor-pointer items-center gap-3 rounded-lg px-3 outline-none data-[highlighted]:bg-muted md:h-9 [&_svg]:size-[18px] [&_svg]:text-muted-foreground",
                item.danger && "text-late [&_svg]:text-late",
              )}
            >
              {item.icon}
              {item.label}
            </Primitive.Item>
          ))}
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
