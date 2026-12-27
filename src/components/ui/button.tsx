import * as React from "react";
import { cn } from "@/lib/utils/cn";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "destructive";
  size?: "sm" | "md" | "lg";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", children, ...props }, ref) => {
    const baseStyles =
      "inline-flex min-h-11 touch-manipulation items-center justify-center rounded-xl font-semibold transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700/45 focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer active:scale-[0.98]";

    const variants = {
      primary:
        "bg-primary text-white shadow-sm shadow-emerald-950/10 hover:bg-primary-dark hover:shadow-md hover:shadow-emerald-950/15 active:bg-primary-dark",
      secondary:
        "border border-primary/15 bg-primary/8 text-primary hover:border-primary/25 hover:bg-primary/12 active:bg-primary/15",
      outline:
        "border border-slate-200 bg-white text-slate-800 hover:border-emerald-300 hover:bg-emerald-50/70 dark:border-slate-800 dark:bg-slate-900 dark:text-zinc-100 dark:hover:bg-slate-800",
      ghost:
        "text-zinc-600 hover:bg-emerald-50/75 hover:text-emerald-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100",
      destructive:
        "bg-rose-700 text-white shadow-sm hover:bg-rose-800 active:bg-rose-900",
    };

    const sizes = {
      sm: "min-h-10 px-3.5 text-xs gap-1.5",
      md: "min-h-11 px-4 text-sm gap-2",
      lg: "min-h-12 px-6 text-base gap-2.5",
    };

    return (
      <button
        ref={ref}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";
