import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Buttons are at least 44px tall (48px by default) for touch targets.
 * Use `accent` (Sokoto red) sparingly: it is the one "this is yours, and it is safe" moment per screen.
 */
export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-cocoa-deep",
        secondary: "border border-primary bg-transparent text-primary hover:bg-surface-muted",
        ghost: "bg-transparent text-foreground hover:bg-surface-muted",
        accent: "bg-accent text-accent-foreground hover:bg-red-deep",
        danger: "bg-danger text-danger-foreground hover:brightness-95",
      },
      size: {
        md: "h-12 px-6 text-base",
        sm: "h-11 px-4 text-sm",
        icon: "size-11",
      },
      block: { true: "w-full" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** Render the child element (e.g. a link) with button styling. */
  asChild?: boolean;
}

export function Button({ className, variant, size, block, asChild = false, type, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, block }), className)}
      {...(asChild ? {} : { type: type ?? "button" })}
      {...props}
    />
  );
}
