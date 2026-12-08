"use client";
import { cn } from "@/lib/utils";
import { useWb } from "@/lib/wb/store";
import type { Action } from "@/lib/wb/types";
import { Denied, Eyebrow, MockNote } from "./atoms";

/** Shows the result of the last lifecycle action, including refusals with their reason. */
export function LcNote() {
  const { lcNote } = useWb();
  if (!lcNote) return <p className="sr-only" role="status" />;
  return <p role="status" data-testid="lc-note" className={cn("rounded-md border p-2.5 text-sm", lcNote.tone === "blocked" ? "border-destructive/40 bg-destructive/10 text-destructive" : "border-success/40 bg-success/10")}>{lcNote.text}</p>;
}
export function Head({ eyebrow, title, children, need }: { eyebrow: string; title: string; children?: React.ReactNode; need?: Action }) {
  const { can } = useWb(); const v = need ? can(need) : null;
  return (
    <header className="space-y-2"><Eyebrow>{eyebrow}</Eyebrow><h2 className="text-xl font-semibold">{title}</h2>
      {children && <p className="text-sm text-muted-foreground">{children}</p>}
      {v && !v.allow && <Denied reason={v.reason} />}</header>
  );
}
export const Wrap = ({ children }: { children: React.ReactNode }) => <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 md:px-8">{children}</div>;
export const Sect = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="space-y-2"><Eyebrow>{title}</Eyebrow>{children}</section>;
export { MockNote };
export const money = (n: number) => `${Math.round(n).toLocaleString()} units`;
