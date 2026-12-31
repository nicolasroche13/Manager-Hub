import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const field =
  "w-full rounded-lg border border-input bg-card px-3 text-base text-foreground placeholder:text-muted-foreground sm:text-[15px] aria-invalid:border-late";

export const Input = ({ className, ...props }: ComponentProps<"input">) => (
  <input className={cn(field, "h-11 md:h-10", className)} {...props} />
);

export const Textarea = ({ className, ...props }: ComponentProps<"textarea">) => (
  <textarea rows={3} className={cn(field, "resize-y py-2", className)} {...props} />
);

export const Select = ({ className, ...props }: ComponentProps<"select">) => (
  <select className={cn(field, "h-11 pr-8 md:h-10", className)} {...props} />
);
