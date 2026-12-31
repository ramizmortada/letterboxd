import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

/* The same "key" material the host-page refresh gives Letterboxd's own buttons (theme.css):
   one recipe, one set of tokens (tokens.css).
     default      off-white key, dark label, white inner top edge
     secondary / outline   dark raised key (7% fill, hairline, top highlight, 1px drop shadow)
     ghost        text only
     destructive  quiet danger key (rose-tinted surface and border, never a red fill)
     link         underlined text
   Hover lifts the light and the shadow; press sinks the key 1px. */
const keyBase =
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md border text-sm font-medium tracking-normal outline-none transition-[background-color,border-color,color,box-shadow,transform] duration-[120ms] ease-snappy active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4";

const raised =
  "border-[var(--tm-line-text)] bg-[var(--tm-raise-1)] [background-image:var(--tm-sheen-1)] text-ink shadow-[var(--tm-key-shadow)] hover:border-[var(--tm-line-text-strong)] hover:bg-[var(--tm-raise-2)] hover:shadow-[var(--tm-key-shadow-hover)] active:border-[var(--tm-line-text-strong)] active:bg-[var(--tm-raise-3)] active:[background-image:var(--tm-shade)] active:shadow-[var(--tm-key-shadow-press)]";

const buttonVariants = cva(keyBase, {
  variants: {
    variant: {
      default:
        "border-white/50 bg-primary [background-image:var(--tm-sheen-2)] text-primary-foreground shadow-[var(--tm-key-light)] hover:border-white/75 hover:bg-primary-hover hover:shadow-[var(--tm-key-light-hover)] active:border-[rgba(20,24,28,.18)] active:bg-primary-press active:[background-image:var(--tm-shade-2)] active:shadow-[var(--tm-key-light-press)]",
      secondary: raised,
      outline: raised,
      ghost:
        "border-transparent bg-transparent text-ink-3 shadow-none hover:bg-[var(--tm-raise-1)] hover:text-ink active:bg-[var(--tm-raise-2)]",
      destructive:
        "border-[var(--tm-danger-line)] bg-[var(--tm-danger-raise-1)] [background-image:var(--tm-sheen-1)] text-destructive shadow-[var(--tm-key-shadow)] hover:border-[var(--tm-danger-line-strong)] hover:bg-[var(--tm-danger-raise-2)] hover:shadow-[var(--tm-key-shadow-hover)] active:border-[var(--tm-danger-line-strong)] active:bg-[var(--tm-danger-raise-3)] active:[background-image:var(--tm-shade)] active:shadow-[var(--tm-key-shadow-press)]",
      // a link is never a key: no fill, no hairline, no shadow — quiet underlined text
      link:
        "border-0 bg-transparent px-0 text-ink-3 underline decoration-1 underline-offset-[3px] shadow-none hover:text-ink hover:decoration-current active:translate-y-0",
    },
    size: {
      // leading-none sits after any text size: tailwind-merge treats a font size as clobbering
      // an earlier line-height, so each size carries its own single-line leading
      default: "h-9 px-4 leading-none",
      xs: "h-7 gap-1.5 px-3 text-[13px] leading-none",
      sm: "h-8 gap-1.5 px-3.5 leading-none",
      lg: "h-10 px-[18px] text-[15px] leading-none",
      icon: "size-9",
      "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3",
      "icon-sm": "size-8",
      "icon-lg": "size-10",
    },
  },
  compoundVariants: [
    // a link has no box, whatever its size says about height and padding
    { variant: "link", class: "h-auto px-0" },
  ],
  defaultVariants: {
    variant: "default",
    size: "default",
  },
});

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
