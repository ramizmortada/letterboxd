import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-md border px-2 py-0.5 text-[11px] leading-4 font-medium whitespace-nowrap outline-none transition-[color,background-color,border-color] duration-[120ms] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    variants: {
      variant: {
        default: "border-[var(--tm-line-text)] bg-[var(--tm-raise-1)] text-ink-2",
        secondary: "border-transparent bg-[var(--tm-raise-2)] text-ink",
        outline: "border-[var(--tm-line-strong)] text-ink-2",
        destructive: "border-[var(--tm-danger-line)] bg-[var(--tm-danger-raise-1)] text-destructive",
        ghost: "border-transparent text-ink-3",
        link: "border-transparent px-0 text-ink-2 underline-offset-4 [a&]:hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span";

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
