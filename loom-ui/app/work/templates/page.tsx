"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/loom/page-header";
import { OUTCOME_TEMPLATES, type OutcomeDraft, type TemplateId } from "@/lib/outcome";
import { useLoom } from "@/lib/store";

const draftFor = (template: TemplateId): OutcomeDraft => ({
  ...OUTCOME_TEMPLATES[template], template, criteria: [...OUTCOME_TEMPLATES[template].criteria],
});

export default function TemplatesPage() {
  const { A, hydrated } = useLoom();
  const router = useRouter();
  const [draft, setDraft] = useState(() => draftFor("onboarding"));
  const field = (key: "title" | "outcome" | "station" | "artifact", value: string) => setDraft(d => ({ ...d, [key]: value }));

  return <>
    <PageHeader title="Create from a template" description="Choose a starting point, then tailor this order’s station, deliverable and acceptance checks. Saved orders keep their own version." />
    <form className="grid max-w-2xl gap-4 rounded-xl border bg-card p-4 sm:p-6" onSubmit={e => {
      e.preventDefault();
      if (!hydrated || [draft.title, draft.outcome, draft.station, draft.artifact, ...draft.criteria].some(s => !s.trim())) return;
      const id = A.createOutcome({ ...draft, title: draft.title.trim(), criteria: draft.criteria.map(s => s.trim()) });
      router.push(`/work/${id}`);
    }}>
      <label className="grid gap-1.5">Factory Template
        <Select value={draft.template} onChange={e => setDraft(draftFor(e.target.value as TemplateId))}>
          {Object.entries(OUTCOME_TEMPLATES).map(([id, t]) => <option key={id} value={id}>{t.name}</option>)}
        </Select>
      </label>
      <label className="grid gap-1.5">Order name<Input required maxLength={500} value={draft.title} onChange={e => field("title", e.target.value)} /></label>
      <label className="grid gap-1.5">Outcome<Textarea required maxLength={5000} value={draft.outcome} onChange={e => field("outcome", e.target.value)} /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5">Execution station<Input required maxLength={500} value={draft.station} onChange={e => field("station", e.target.value)} /></label>
        <label className="grid gap-1.5">Expected deliverable<Input required maxLength={500} value={draft.artifact} onChange={e => field("artifact", e.target.value)} /></label>
      </div>
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-medium">Acceptance criteria</legend>
        {draft.criteria.map((criterion, i) => (
          <div key={i} className="flex flex-wrap gap-2">
            <Input className="min-w-0 flex-1" aria-label={`Criterion ${i + 1}`} required maxLength={2000} value={criterion}
              onChange={e => setDraft(d => ({ ...d, criteria: d.criteria.map((c, j) => i === j ? e.target.value : c) }))} />
            <Button type="button" variant="outline" size="sm" disabled={draft.criteria.length === 1} onClick={() =>
              setDraft(d => ({ ...d, criteria: d.criteria.filter((_, j) => i !== j) }))}>Remove criterion {i + 1}</Button>
          </div>
        ))}
        <div><Button type="button" variant="outline" size="sm" disabled={draft.criteria.length >= 50} onClick={() => setDraft(d => ({ ...d, criteria: [...d.criteria, ""] }))}>Add criterion</Button></div>
      </fieldset>
      <label className="grid max-w-xs gap-1.5">Cost ceiling (demo units)
        <Input type="number" min=".01" max="1000000" step=".01" required value={Number.isNaN(draft.ceiling) ? "" : draft.ceiling}
          onChange={e => setDraft(d => ({ ...d, ceiling: e.target.valueAsNumber }))} />
      </label>
      <div><Button type="submit" disabled={!hydrated}>Create outcome order</Button></div>
    </form>
  </>;
}
