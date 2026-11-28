// Boot the page from the local API, poll it, and animate only what a poll shows has really changed.
import { loadCost, loadFactory, loadFloor, loadNeeds, loadOrder, loadOrders } from "./api.js";
import type { OrderSummary } from "./api.js";
import { clampPollMs, createController } from "./motion.js";
import { diffMoves, describeMove, locations, placeNames } from "./diff.js";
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

interface Snapshot {
  factory: Awaited<ReturnType<typeof loadFactory>>;
  floor: Awaited<ReturnType<typeof loadFloor>>;
  orders: Awaited<ReturnType<typeof loadOrders>>;
  cost: Awaited<ReturnType<typeof loadCost>>;
  needs: Awaited<ReturnType<typeof loadNeeds>>;
}

async function fetchAll(): Promise<Snapshot> {
  const [factory, floor, orders, cost, needs] = await Promise.all([loadFactory(), loadFloor(), loadOrders(), loadCost(), loadNeeds()]);
  return { factory, floor, orders, cost, needs };
}

/** What a response says, without its read time: a poll that only moved the clock is not a change. */
const fingerprint = (s: Snapshot): string =>
  JSON.stringify([s.factory, s.floor, s.orders, s.cost, s.needs], (key, value: unknown) => (key === "meta" ? undefined : value));

function draw(s: Snapshot): void {
  const byId = new Map<string, OrderSummary>(s.orders.orders.map((o) => [o.id, o]));
  renderHeader(doc, s.factory.name, s.factory.lifecycleState, s.orders.meta.asOf, s.orders.meta.warnings);
  renderModes(doc, s.floor.view.modes);
  renderFloor(doc, s.floor, byId, (id, trigger) => void openDrawer(id, trigger));
  renderNeeds(doc, s.needs);
  renderCost(doc, s.cost);
}

const motion = createController({
  doc,
  win: window,
  storage: (() => {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  })(),
  onHidden: (hidden) => (hidden ? stopPolling() : void pollNow()),
});
const belt = doc.querySelector<HTMLElement>("#belt");
const changes = doc.querySelector<HTMLElement>("#changes");
const intervalMs = clampPollMs(new URLSearchParams(window.location.search).get("pollMs"));
let current: Snapshot | null = null;
let currentPrint = "";
let timer: number | undefined;
let polling = false;

function stopPolling(): void {
  if (timer !== undefined) window.clearTimeout(timer);
  timer = undefined;
}

function schedule(): void {
  stopPolling();
  if (!doc.hidden) timer = window.setTimeout(() => void pollNow(), intervalMs);
}

/** Log a detected move in the aria-live region. The text is the truth even when nothing animates. */
function announce(text: string): void {
  if (!changes) return;
  changes.prepend(el(doc, "li", { text }));
  while (changes.children.length > 20) changes.lastElementChild?.remove();
}

function apply(next: Snapshot): void {
  const previous = current;
  const moves = previous ? diffMoves(locations(previous.floor), locations(next.floor)) : [];
  const before = new Map<string, DOMRect>();
  for (const m of moves) {
    const node = doc.querySelector('[data-order-id="' + CSS.escape(m.id) + '"]');
    if (node) before.set(m.id, node.getBoundingClientRect());
  }
  draw(next);
  if (!previous) motion.enter(Array.from(doc.querySelectorAll("#stations .station, #bins .station")));
  const names = placeNames(next.floor);
  const at = new Date();
  for (const m of moves) {
    const node = doc.querySelector('[data-order-id="' + CSS.escape(m.id) + '"]');
    const from = before.get(m.id);
    if (node && from) {
      const to = node.getBoundingClientRect();
      motion.glide(node, from.left - to.left, from.top - to.top, (running) => belt?.setAttribute("data-flow", String(running)));
    }
    announce(describeMove({ id: m.id, from: names.get(m.from) ?? m.from, to: names.get(m.to) ?? m.to }, at));
  }
  current = next;
}

async function pollNow(): Promise<void> {
  if (polling || doc.hidden) return;
  polling = true;
  try {
    const next = await fetchAll();
    const print = fingerprint(next);
    if (print !== currentPrint) {
      apply(next);
      currentPrint = print;
    }
    if (status?.getAttribute("data-poll-error")) {
      status.removeAttribute("data-poll-error");
      renderHeader(doc, next.factory.name, next.factory.lifecycleState, next.orders.meta.asOf, next.orders.meta.warnings);
    }
  } catch (error) {
    if (!current) say("The local API did not answer: " + (error instanceof Error ? error.message : String(error)) + ". Start it with npm run tower.");
    else {
      say("Could not refresh; showing the last data. " + (error instanceof Error ? error.message : String(error)));
      status?.setAttribute("data-poll-error", "true");
    }
  } finally {
    polling = false;
    schedule();
  }
}

void pollNow();
export { el };
