// The only module that touches the DOM. Every value enters as text through textContent: markup is never assigned
// and no element gets an inline handler. Order text is data from files, not instructions.
import type { Bin, Cost, CostResponse, FloorResponse, Gate, Labeled, NeedsResponse, OrderDetail, OrderSummary, Source, Warning, Wip } from "./api.js";
import { againstLimit, costLevelText, costProgress, isOver, lampText, modeRows, sourceText, valueText } from "./format.js";

interface ElOptions {
  class?: string;
  text?: string;
  attrs?: Record<string, string>;
  on?: Partial<Record<"click" | "close", (event: Event) => void>>;
}

export function el<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, opts: ElOptions = {}, children: Node[] = []): HTMLElementTagNameMap[K] {
  const node = doc.createElement(tag);
  if (opts.class) node.className = opts.class;
  if (opts.text !== undefined) node.textContent = opts.text;
  for (const [k, v] of Object.entries(opts.attrs ?? {})) node.setAttribute(k, v);
  for (const [event, fn] of Object.entries(opts.on ?? {})) if (fn) node.addEventListener(event, fn);
  for (const child of children) node.append(child);
  return node;
}

/** The provenance chip. Its text is the source, so colour is never the only signal. */
export function chip(doc: Document, l: Labeled<unknown>): HTMLElement {
  return el(doc, "span", {
    class: "src",
    text: sourceText(l),
    attrs: { "data-source": l.source, "data-estimated": String(l.estimated) },
  });
}

/** A labeled value: its text, then its chip. An unknown value reads "unknown". */
function field(doc: Document, l: Labeled<string | number | boolean>, tag: keyof HTMLElementTagNameMap = "span", cls?: string): HTMLElement {
  const node = el(doc, tag as "span", { class: cls, text: valueText(l) });
  node.append(chip(doc, l));
  return node;
}

function plainChip(doc: Document, source: Source): HTMLElement {
  return el(doc, "span", { class: "src", text: source, attrs: { "data-source": source } });
}

/** Sources in parentheses, right after the values they describe: "0 / 2 · idle (file, derived)". */
function parenChips(doc: Document, values: Labeled<unknown>[]): HTMLElement {
  const wrap = el(doc, "span", { class: "srcs" });
  wrap.append(el(doc, "span", { text: " (" }));
  values.forEach((l, i) => {
    if (i > 0) wrap.append(el(doc, "span", { text: "," }));
    wrap.append(chip(doc, l));
  });
  wrap.append(el(doc, "span", { text: ")" }));
  return wrap;
}

export function renderHeader(doc: Document, factory: string, lifecycle: Labeled<string>, asOf: string, warnings: Warning[]): void {
  const title = doc.querySelector("#title");
  if (title) title.textContent = factory;
  doc.title = factory + " — factory floor";
  const sub = doc.querySelector("#subtitle");
  if (sub) {
    sub.replaceChildren(
      el(doc, "span", { text: "Lifecycle: " }),
      field(doc, lifecycle),
      el(doc, "span", { text: " · read " + asOf }),
    );
  }
  const status = doc.querySelector("#status");
  if (!status) return;
  if (warnings.length === 0) {
    status.textContent = "Read-only view of the local API. Every value shows where it came from.";
    return;
  }
  const list = el(doc, "ul", { class: "warnings" });
  for (const w of warnings) list.append(el(doc, "li", { text: w.file + " — " + w.message }));
  status.replaceChildren(el(doc, "span", { text: warnings.length === 1 ? "1 file warning:" : warnings.length + " file warnings:" }), list);
}

export function renderModes(doc: Document, modes: FloorResponse["view"]["modes"]): void {
  const list = doc.querySelector("#modes-list");
  if (!list) return;
  list.replaceChildren(
    ...modeRows(modes).map((row) =>
      el(doc, "li", {
        text: row.label + ": " + row.detail,
        attrs: { "data-mode": row.id, "data-status": row.status },
      }),
    ),
  );
}

function orderButton(doc: Document, order: OrderSummary, onSelect: (id: string, trigger: HTMLElement) => void): HTMLElement {
  const button = el(doc, "button", {
    class: "order",
    attrs: { type: "button", "data-order-id": order.id },
    on: { click: () => onSelect(order.id, button) },
  });
  button.append(
    el(doc, "span", { class: "id", text: order.id }),
    el(doc, "span", { class: "name" }, [field(doc, order.title)]),
    el(doc, "span", { class: "state" }, [field(doc, order.state)]),
  );
  return button;
}

function binCard(doc: Document, bin: Bin, orders: Map<string, OrderSummary>, onSelect: (id: string, trigger: HTMLElement) => void): HTMLElement {
  const card = el(doc, "article", { class: "station bin", attrs: { "data-bin": bin.id } });
  const head = el(doc, "h3", { text: bin.label });
  head.append(plainChip(doc, "file"));
  const meta = el(doc, "p", { class: "meta", text: bin.count === 1 ? "1 order" : bin.count + " orders" });
  const list = el(doc, "ul", { class: "orders" });
  for (const id of bin.orderIds) {
    const order = orders.get(id);
    if (order) list.append(el(doc, "li", {}, [orderButton(doc, order, onSelect)]));
    else list.append(el(doc, "li", { class: "meta", text: id + " (not in the order list)" }));
  }
  card.append(head, meta, list);
  return card;
}

export function renderFloor(doc: Document, floor: FloorResponse, orders: Map<string, OrderSummary>, onSelect: (id: string, trigger: HTMLElement) => void): void {
  const host = doc.querySelector("#stations");
  if (!host) return;
  const sections: HTMLElement[] = floor.stations.map((station) => {
    const over = isOver(station.count, station.over, station.limit);
    const card = el(doc, "article", {
      class: "station",
      attrs: { "data-station": station.id, "data-over": String(over), "data-lamp": station.lamp.value ?? "unknown" },
    });
    const head = el(doc, "h3", { text: station.name });
    head.prepend(el(doc, "span", { class: "lamp", attrs: { "aria-hidden": "true" } }));
    head.append(plainChip(doc, "file"));
    const limit = el(doc, "p", { class: "meta" });
    limit.append(
      el(doc, "span", { text: againstLimit(station.count, station.limit) + " orders · " + lampText(station.lamp) }),
      parenChips(doc, [station.limit, station.lamp]),
    );
    if (over) limit.append(el(doc, "span", { class: "over", text: " · over limit" }));
    const problems: HTMLElement[] = [];
    if (station.qualityGate) problems.push(el(doc, "p", { class: "meta", text: "Quality gate: " + station.gates.join(", ") }));
    const list = el(doc, "ul", { class: "orders" });
    for (const id of station.orderIds) {
      const order = orders.get(id);
      if (order) list.append(el(doc, "li", {}, [orderButton(doc, order, onSelect)]));
      else list.append(el(doc, "li", { class: "meta", text: id + " (not in the order list)" }));
    }
    card.append(head, limit, ...problems, list);
    return card;
  });
  const bins = doc.querySelector("#bins");
  const binCards = floor.bins.map((bin) => binCard(doc, bin, orders, onSelect));
  if (floor.unplaced.count > 0) {
    const card = el(doc, "article", { class: "station", attrs: { "data-unplaced": "true" } });
    const head = el(doc, "h3", { text: "Unplaced" });
    head.append(plainChip(doc, "derived"));
    const list = el(doc, "ul", { class: "orders" });
    for (const id of floor.unplaced.orderIds) {
      const order = orders.get(id);
      if (order) list.append(el(doc, "li", {}, [orderButton(doc, order, onSelect)]));
    }
    card.append(head, el(doc, "p", { class: "meta", text: floor.unplaced.count === 1 ? "1 order at no known station" : floor.unplaced.count + " orders at no known station" }), list);
    binCards.push(card);
  }
  host.replaceChildren(...sections);
  if (bins) bins.replaceChildren(...binCards);
  renderWip(doc, floor.wip);
}

export function renderWip(doc: Document, wip: Wip): void {
  const line = doc.querySelector("#wip");
  if (!line) return;
  const breach = wip.anyBreach;
  line.textContent = "Work in progress: " + againstLimit(wip.total.count, wip.total.limit) + (breach ? " — over the work-in-progress limit" : " — within the limit");
  line.setAttribute("data-breach", String(breach));
  line.setAttribute("role", breach ? "alert" : "status");
  line.append(el(doc, "span", { text: " " }), plainChip(doc, "derived"));
}

export function renderNeeds(doc: Document, needs: NeedsResponse): void {
  const list = doc.querySelector("#needs-list");
  if (!list) return;
  if (needs.items.length === 0) {
    list.replaceChildren(el(doc, "li", { class: "muted", text: "Nothing needs a human." }));
    return;
  }
  list.replaceChildren(
    ...needs.items.map((n) =>
      el(doc, "li", { attrs: { "data-kind": n.kind } }, [
        el(doc, "span", { text: n.what }),
        plainChip(doc, n.source),
        el(doc, "span", { class: "why", text: n.why + (n.orderId ? " · " + n.orderId : "") }),
      ]),
    ),
  );
}

function costItem(doc: Document, id: string, title: Labeled<string>, cost: Cost): HTMLElement {
  const item = el(doc, "li", { attrs: { "data-cost-order": id } });
  item.append(el(doc, "span", { text: valueText(title) }));
  item.append(chip(doc, title));
  const bar = costProgress(cost);
  if (bar === null) {
    item.append(el(doc, "p", { class: "costline", text: "Cost unknown: actual or ceiling is not recorded." }));
  } else {
    const progress = el(doc, "progress", {
      attrs: { value: String(bar.actual), max: String(bar.ceiling), "data-actual": String(bar.actual), "data-ceiling": String(bar.ceiling) },
    });
    progress.setAttribute("aria-label", "Cost " + bar.actual + " of a ceiling of " + bar.ceiling);
    item.append(progress);
  }
  const line = el(doc, "p", { class: "costline" });
  line.append(
    el(doc, "span", {}, [el(doc, "span", { text: "actual " }), field(doc, cost.actual)]),
    el(doc, "span", {}, [el(doc, "span", { text: "ceiling " }), field(doc, cost.ceiling)]),
    el(doc, "span", { text: costLevelText(cost) }),
  );
  item.append(line);
  return item;
}

export function renderCost(doc: Document, cost: CostResponse): void {
  const list = doc.querySelector("#cost-list");
  if (!list) return;
  if (cost.orders.length === 0) {
    list.replaceChildren(el(doc, "li", { class: "muted", text: "No orders to price." }));
    return;
  }
  list.replaceChildren(...cost.orders.map((o) => costItem(doc, o.id, o.title, o.cost)));
}

function gateItem(doc: Document, gate: Gate): HTMLElement {
  const item = el(doc, "li", { class: "gate", attrs: { "data-status": gate.status }, text: "[" + gate.status + "] " + gate.text });
  item.append(plainChip(doc, gate.source));
  return item;
}

export function renderDrawer(doc: Document, order: OrderDetail): void {
  const title = doc.querySelector("#drawer-title");
  if (title) title.textContent = valueText(order.title);
  const body = doc.querySelector("#drawer-body");
  if (!body) return;
  const dl = el(doc, "dl");
  const row = (label: string, value: Node) => {
    dl.append(el(doc, "dt", { text: label }), el(doc, "dd", {}, [value]));
  };
  row("Outcome", field(doc, order.outcome));
  row("State", field(doc, order.state));
  row("Station", field(doc, order.station));
  row("Waiting for", field(doc, order.waitingFor));
  row("Summary", field(doc, order.summary));
  row("Loop", el(doc, "span", { text: order.loop ?? "unknown" }));
  row("Depends on", el(doc, "span", { text: order.dependsOn.length > 0 ? order.dependsOn.join(", ") : "nothing" }));
  row("Cost", field(doc, order.cost.actual));
  row("Cost ceiling", field(doc, order.cost.ceiling));
  row("Buyer sign-off", el(doc, "span", { text: order.buyerSignoff === null ? "unknown" : order.buyerSignoff ? "required" : "not required" }));
  if (order.slaNote) row("SLA", el(doc, "span", { text: order.slaNote }));
  const gatesHead = el(doc, "h3", { text: "Acceptance checks" });
  const gates = el(doc, "ul", { class: "gates" });
  if (order.gates.length === 0) gates.append(el(doc, "li", { class: "muted", text: "No checks recorded." }));
  for (const gate of order.gates) gates.append(gateItem(doc, gate));
  body.replaceChildren(dl, gatesHead, gates);
}
