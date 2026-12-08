/* Switching the active factory. REAL: the refusal rules and the per-factory state separation (done in the store).
   SCRIPTED: a newly registered factory runs the same example discovery and setup content as the first. */
import type { Factory } from "./lifecycle-data";
export function switchVerdict(factories: Factory[], active: string, id: string, run: { status: string; pending: boolean }): string | null {
  const f = factories.find((x) => x.id === id);
  if (!f) return "No such factory.";
  if (id === active) return `${f.name} is already the active factory.`;
  if (f.state === "Decommissioned") return `${f.name} is decommissioned and cannot be made active.`;
  if (run.pending) return "A run is waiting for an approval. Decide it before switching, so no work is left half-owned.";
  if (run.status === "running" || run.status === "paused" || run.status === "blocked") return "A run is in progress in the current factory. Finish, cancel or reset it before switching.";
  return null;
}
