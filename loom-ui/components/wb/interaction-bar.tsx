"use client";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, Mic, Paperclip, SendHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useWb } from "@/lib/wb/store";
import type { Action } from "@/lib/wb/types";

interface Chip { key: string; label: string; action: Action; enabled: boolean; why: string; run: () => void }

export function InteractionBar() {
  const { ws, dom, policyFeedback, rt, act, can, extensions } = useWb();
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const shotRef = useRef<HTMLInputElement>(null);
  const [cap, setCap] = useState("auto");
  const [listening, setListening] = useState(false);
  const [voice, setVoice] = useState(false);
  useEffect(() => { setVoice(typeof window !== "undefined" && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window)); }, []);

  const sel = ws.node;
  const chips: Chip[] = [
    { key: "ask", label: "Ask", action: "ask", enabled: true, why: "", run: () => { act.setInput(sel ? `What do we know about ${sel}? ` : ws.input); ref.current?.focus(); } },
    { key: "explore", label: "Explore", action: "explore", enabled: true, why: "", run: () => (dom.analysis === "done" ? act.setView("map") : act.send("Understand this repository")) },
    { key: "plan", label: "Plan", action: "plan.create", enabled: dom.analysis === "done", why: "Understand the repository first.", run: () => act.createPlan() },
    { key: "execute", label: "Execute", action: "execute", enabled: dom.planStatus === "draft" || (dom.planStatus === "approved" && rt.status === "idle"), why: "Needs a plan to approve first.", run: () => (dom.planStatus === "draft" ? act.approvePlan() : act.startExecution()) },
    { key: "verify", label: "Verify", action: "verify.run", enabled: dom.stage === "executed" || dom.stage === "verified", why: "Execution must finish first.", run: () => act.runVerification() },
    { key: "remember", label: "Remember", action: "remember", enabled: true, why: "", run: () => { act.setRightTab("decisions"); act.setInput("/remember "); ref.current?.focus(); } },
  ];
  // Unauthorised actions are not shown at all; the policy service still checks every call.
  const visible = chips.filter((c) => can(c.action).allow);

  const cmds = [
    { id: "remember", label: "/remember <text>: record a decision" }, { id: "status", label: "/status: where are we?" },
    ...extensions.filter((e) => dom.ext.includes(e.id)).flatMap((e) => (e.contributes.commands ?? []).map((c) => ({ id: c.id, label: c.label }))),
  ];
  const palette = ws.input.startsWith("/") && !ws.input.includes(" ") ? cmds.filter((c) => ("/" + c.id).startsWith(ws.input.toLowerCase().split("-")[0]) || c.id.startsWith(ws.input.slice(1))) : [];

  const submit = () => { const t = ws.input.trim(); if (!t) return; act.send(t, cap); };
  const listen = () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const R = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition; if (!R) return;
    const r = new R(); r.lang = "en-GB"; setListening(true);
    r.onresult = (e: { results: { 0: { 0: { transcript: string } } } }) => act.setInput((ws.input + " " + e.results[0][0].transcript).trim());
    r.onend = () => setListening(false); r.onerror = () => setListening(false); r.start();
  };
  const onFile = (kind: "file" | "screenshot") => (e: React.ChangeEvent<HTMLInputElement>) => { Array.from(e.target.files ?? []).forEach((f) => act.attach(f.name, kind)); e.target.value = ""; };

  return (
    <div className="border-t bg-background px-3 pb-3 pt-2 md:px-4">
      <div className="mx-auto max-w-3xl space-y-2">
        {policyFeedback && <p role="alert" className="rounded-md border border-warning/50 bg-warning/10 px-3 py-2 text-sm">{policyFeedback}</p>}
        <div className="flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="Actions for this workspace">
          {visible.map((c) => (
            <button key={c.key} onClick={c.enabled ? c.run : undefined} aria-disabled={!c.enabled} title={c.enabled ? undefined : c.why}
              className={cn("h-7 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", c.enabled ? "hover:bg-accent" : "cursor-not-allowed border-dashed text-muted-foreground")}>{c.label}</button>))}
          <span className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
            {sel && <span className="rounded border px-1.5 py-0.5">Context: {sel}<button aria-label="Clear context" className="ml-1" onClick={() => act.selectNode(null)}>×</button></span>}
            <label className="flex items-center gap-1">To <select aria-label="Send to" className="h-7 rounded-md border bg-background px-1" value={ws.talkTo} onChange={(e) => act.setTalkTo(e.target.value)}>
              <option value="loom">Loom</option><option value="builder">Builder</option><option value="verifier">Verifier</option><option value="agents">Both agents</option></select></label>
          </span>
        </div>
        {ws.attachments.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">{ws.attachments.map((a, i) => <li key={a.name + i} className="flex items-center gap-1 rounded border px-2 py-0.5 text-xs">{a.kind === "screenshot" ? "🖼" : "📎"} {a.name}<button aria-label={`Remove ${a.name}`} onClick={() => act.removeAttachment(i)}><X className="h-3 w-3" /></button></li>)}
            <li className="text-xs text-muted-foreground">Attachments stay in this browser in the preview.</li></ul>
        )}
        {palette.length > 0 && <ul role="listbox" aria-label="Commands" className="rounded-md border bg-card text-sm shadow-md">{palette.map((c) => <li key={c.id}><button role="option" aria-selected={false} className="w-full px-3 py-1.5 text-left hover:bg-accent" onClick={() => { act.setInput(`/${c.id.split("-")[0]} `); ref.current?.focus(); }}>{c.label}</button></li>)}</ul>}
        <div className="flex items-end gap-1.5">
          <textarea ref={ref} rows={1} value={ws.input} onChange={(e) => act.setInput(e.target.value)} aria-label="Message Loom"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
            placeholder={ws.talkTo === "loom" ? "Tell Loom what you want to do… (try “Understand this repository”)" : `Message ${ws.talkTo}…`}
            className="max-h-32 min-h-10 flex-1 resize-none rounded-md border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          <input ref={fileRef} type="file" multiple hidden onChange={onFile("file")} aria-label="Attach files" />
          <input ref={shotRef} type="file" accept="image/*" hidden onChange={onFile("screenshot")} aria-label="Attach screenshot" />
          <Button type="button" size="icon" variant="ghost" aria-label="Attach file" onClick={() => fileRef.current?.click()}><Paperclip className="h-4 w-4" /></Button>
          <Button type="button" size="icon" variant="ghost" aria-label="Attach screenshot" onClick={() => shotRef.current?.click()}><ImagePlus className="h-4 w-4" /></Button>
          <Button type="button" size="icon" variant="ghost" aria-label={voice ? (listening ? "Listening" : "Voice input") : "Voice input not supported in this browser"} disabled={!voice || listening} onClick={listen}><Mic className={cn("h-4 w-4", listening && "text-destructive")} /></Button>
          <Button type="button" size="icon" aria-label="Send" disabled={!ws.input.trim()} onClick={submit}><SendHorizontal className="h-4 w-4" /></Button>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <label className="hidden items-center gap-1 md:flex">Capability <select aria-label="Capability" value={cap} onChange={(e) => setCap(e.target.value)} className="h-6 rounded border bg-background px-1">
            <option value="auto">Auto</option><option value="analyse">Repository analysis</option><option value="plan">Planning</option><option value="verify">Verification</option></select></label>
          <span className="hidden md:inline">Enter to send · Shift+Enter for a new line · “/” for commands · “@builder” to address an agent · replies are scripted in this preview</span>
        </div>
      </div>
    </div>
  );
}
