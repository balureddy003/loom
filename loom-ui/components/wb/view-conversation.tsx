"use client";
import { useEffect, useRef } from "react";
import { Check, Loader2, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useWb } from "@/lib/wb/store";

/** A transcript, not chat bubbles: who said it, what they said, and the artefacts it produced. */
export function ConversationView() {
  const { dom, act } = useWb();
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [dom.messages.length, dom.messages.at(-1)?.steps?.filter((s) => s.done).length]);
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 px-4 py-6 md:px-8" role="log" aria-live="polite" aria-label="Conversation">
      {dom.messages.map((m) => (
        <div key={m.id} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3 text-sm md:grid-cols-[6rem_minmax(0,1fr)]">
          <span className={cn("pt-0.5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground", m.from === "user" && "text-foreground")}>{m.who}</span>
          <div className={cn("min-w-0 space-y-2 border-l-2 pl-3", m.tone === "error" ? "border-destructive" : m.tone === "blocked" ? "border-warning" : m.tone === "ok" ? "border-success" : m.from === "user" ? "border-foreground" : "border-border")}>
            <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
            {m.steps && (
              <ul className="space-y-1 text-xs text-muted-foreground" aria-label="Analysis steps">
                {m.steps.map((s, i) => {
                  const active = !s.done && (i === 0 || m.steps![i - 1].done) && m.tone !== "error";
                  return <li key={s.label} className="flex items-center gap-2">{s.done ? <Check className="h-3 w-3 text-success" aria-label="done" /> : active ? <Loader2 className="h-3 w-3 animate-spin text-link" aria-label="running" /> : <Circle className="h-3 w-3" aria-label="waiting" />}<span className={s.done ? "text-foreground" : ""}>{s.label}</span></li>;
                })}
              </ul>
            )}
            {m.links && (
              <div className="flex flex-wrap gap-2 pt-1">
                {m.links.map((l) => (
                  <Button key={l.label} size="sm" variant="outline" className="h-8" onClick={() => (l.view ? act.setView(l.view) : l.send && act.send(l.send))}>{l.label}</Button>
                ))}
              </div>
            )}
          </div>
        </div>
      ))}
      <div ref={end} />
    </div>
  );
}
