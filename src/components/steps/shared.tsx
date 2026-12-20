import type { ReactNode } from "react";
import type { AppState } from "@/lib/state";
import { cn } from "@/lib/utils";

export type Update = (fn: (s: AppState) => AppState) => void;
export interface StepProps {
  state: AppState;
  update: Update;
}

export function Section({
  title,
  hint,
  children,
  className,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-xl border bg-card p-4 shadow-card sm:p-5", className)}>
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      {hint ? <p className="mt-1 text-sm text-muted-foreground">{hint}</p> : null}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

export function Field({
  label,
  htmlFor,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}

export function Notice({
  tone = "info",
  children,
}: {
  tone?: "info" | "warn" | "error";
  children: ReactNode;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-lg border px-3 py-2.5 text-sm",
        tone === "info" && "border-primary/30 bg-primary/10 text-foreground",
        tone === "warn" && "border-warning/50 bg-warning/15 text-foreground",
        tone === "error" && "border-destructive/40 bg-destructive/10 text-foreground",
      )}
    >
      {children}
    </div>
  );
}
