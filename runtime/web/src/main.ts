// Boot the page from the local API, then keep the drawer's focus honest.
import { loadCost, loadFactory, loadFloor, loadNeeds, loadOrder, loadOrders } from "./api.js";
import type { OrderSummary } from "./api.js";
import { el, renderCost, renderDrawer, renderFloor, renderHeader, renderModes, renderNeeds } from "./ui.js";

const doc = document;
const drawer = doc.querySelector<HTMLDialogElement>("#drawer");
const closeButton = doc.querySelector<HTMLButtonElement>("#drawer-close");
const status = doc.querySelector<HTMLElement>("#status");
let lastFocus: HTMLElement | null = null;

function say(message: string): void {
  if (status) status.textContent = message;
}

async function openDrawer(id: string, trigger: HTMLElement): Promise<void> {
  if (!drawer) return;
  lastFocus = trigger;
  try {
    const body = await loadOrder(id);
    renderDrawer(doc, body.order);
  } catch (error) {
    say("Could not load " + id + ": " + (error instanceof Error ? error.message : String(error)));
    return;
  }
  drawer.showModal();
  closeButton?.focus();
}

if (drawer) {
  // Escape and the Close button both land here: the element is closed, so put focus back where it came from.
  drawer.addEventListener("close", () => {
    lastFocus?.focus();
    lastFocus = null;
  });
  closeButton?.addEventListener("click", () => drawer.close());
}

async function boot(): Promise<void> {
  try {
    const [factory, floor, orders, cost, needs] = await Promise.all([loadFactory(), loadFloor(), loadOrders(), loadCost(), loadNeeds()]);
    const byId = new Map<string, OrderSummary>(orders.orders.map((o) => [o.id, o]));
    renderHeader(doc, factory.name, factory.lifecycleState, orders.meta.asOf);
    renderModes(doc, floor.view.modes);
    renderFloor(doc, floor, byId, (id, trigger) => void openDrawer(id, trigger));
    renderNeeds(doc, needs);
    renderCost(doc, cost);
    if (floor.meta.warnings.length > 0) say(floor.meta.warnings.length + " warning(s) from the files; see the API for details.");
    else say("Read-only view of the local API. Every value shows where it came from.");
  } catch (error) {
    say("The local API did not answer: " + (error instanceof Error ? error.message : String(error)) + ". Start it with npm run tower.");
  }
}

void boot();
export { el };
