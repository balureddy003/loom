import { createHash, createPublicKey, generateKeyPairSync, randomBytes, randomUUID, sign, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { OUTCOME_TEMPLATES, makeOutcome, transition, type Outcome } from "./outcome";
import { readAction } from "./outcome-transfer";
import { PILOT_WORKFLOWS, templateNameKey, type Baseline, type CustomerDecision, type PilotRole, type PilotTemplateRevision, type LedgerEntry, type PilotEvent, type PilotView, type SignedReceipt } from "./pilot-contract";

const coreRoles = ["coordinator", "executor", "reviewer"] as const;
const allRoles = [...coreRoles, "customer"] as const;
type Participant = { name: string; tokenHash: string };
type Pilot = {
  version: number; expiresAt: number; order: Outcome; access: Partial<Record<PilotRole, Participant>>;
  template?: PilotTemplateRevision; customerDecisions?: CustomerDecision[];
  baselines?: Baseline[]; ledger: LedgerEntry[]; history: PilotEvent[];
  privateKey: string; publicKey: string; signedReceipt?: SignedReceipt;
};
export class PilotError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const validId = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const fields = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new PilotError(400, "Invalid pilot request.");
  return value as Record<string, unknown>;
};
const text = (value: unknown, max: number, label: string): string => {
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new PilotError(400, `Enter ${label} up to ${max} characters.`);
  return value.trim();
};

export function pilotRepository(directory: string) {
  const pathFor = (id: string) => join(directory, `${id}.json`);

  function atomicSave(path: string, data: unknown) {
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    const pending = `${path}.${randomUUID()}.tmp`;
    writeFileSync(pending, JSON.stringify(data), { flag: "wx", mode: 0o600 });
    try { renameSync(pending, path); }
    catch (error) { unlinkSync(pending); throw error; }
  }

  const save = (pilot: Pilot) => atomicSave(pathFor(pilot.order.id), pilot);
  const templatePath = (id: string, version: number) => join(directory, `template-${id}-${version}.json`);
  type StoredTemplate = PilotTemplateRevision & { owner: string };

  function loadTemplate(id: unknown, version: unknown): StoredTemplate {
    if (typeof id !== "string" || !validId.test(id) || typeof version !== "number" ||
        !Number.isSafeInteger(version) || version < 1 || version > 1000) {
      throw new PilotError(400, "Choose a published template revision.");
    }
    try {
      return JSON.parse(readFileSync(templatePath(id, version), "utf8")) as StoredTemplate;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new PilotError(404, "Template revision not found.");
      throw error;
    }
  }

  const publicTemplate = ({ owner: _owner, ...template }: StoredTemplate): PilotTemplateRevision => template;

  function listTemplates() {
    let files: string[];
    try { files = readdirSync(directory); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
    const latest = new Map<string, number>();
    for (const name of files) {
      const match = /^template-([a-f0-9-]{36})-([1-9][0-9]{0,3})\.json$/.exec(name);
      if (match && validId.test(match[1])) latest.set(match[1], Math.max(latest.get(match[1]) ?? 0, Number(match[2])));
    }
    return [...latest].map(([id, version]) => publicTemplate(loadTemplate(id, version)));
  }

  function publish(id: string, token: string, input: unknown) {
    const { role } = authenticate(id, token);
    if (role !== "coordinator") throw new PilotError(403, "Only the coordinator can publish a template.");
    const data = fields(input);
    const base = data.base;
    if (base !== "onboarding" && base !== "continuity") throw new PilotError(400, "Choose a supported starting workflow.");
    if (typeof data.customerSignOff !== "boolean" || typeof data.ceiling !== "number" ||
        !Number.isFinite(data.ceiling) || data.ceiling < .01 || data.ceiling > 1_000_000 ||
        !Array.isArray(data.criteria) || !data.criteria.length || data.criteria.length > 20) {
      throw new PilotError(400, "Enter one to twenty checks and a valid ceiling.");
    }
    const label = text(data.label, 120, "a template name");
    const nameKey = templateNameKey(label);
    const catalog = listTemplates();
    let family = randomUUID() as string;
    let version = 1;
    if (data.id !== undefined) {
      const previous = loadTemplate(data.id, data.version);
      if (previous.owner !== id) throw new PilotError(403, "Use the publishing coordinator’s invitation, or duplicate the template.");
      if (previous.base !== base) throw new PilotError(400, "Duplicate the template to change its starting workflow.");
      family = previous.id;
      version = previous.version + 1;
      if (version > 1000 || catalog.some(template => template.id === family && template.version !== previous.version)) {
        throw new PilotError(409, "A newer revision exists or this template reached its version limit.");
      }
    }
    if (Object.values(PILOT_WORKFLOWS).some(workflow => templateNameKey(workflow.label) === nameKey) ||
        catalog.some(template => template.id !== family && templateNameKey(template.label) === nameKey)) {
      throw new PilotError(409, "That template name is already in use. Choose another name or publish a new revision of the existing template.");
    }
    const template: StoredTemplate = { id: family, version, base, label,
      station: text(data.station, 120, "a configuration station label"),
      criteria: data.criteria.map(criterion => text(criterion, 300, "a criterion")),
      ceiling: Math.round(data.ceiling * 100) / 100, customerSignOff: data.customerSignOff,
      publishedAt: new Date().toISOString(), owner: id };
    atomicSave(templatePath(family, version), template);
    return publicTemplate(template);
  }

  function load(id: string): Pilot {
    if (!validId.test(id)) throw new PilotError(404, "Pilot not found.");
    let raw;
    try { raw = readFileSync(pathFor(id), "utf8"); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new PilotError(404, "Pilot not found.");
      throw error;
    }
    return JSON.parse(raw) as Pilot;
  }

  function authenticate(id: string, token: string) {
    const pilot = load(id);
    if (Date.now() > pilot.expiresAt) throw new PilotError(410, "This pilot invitation has expired.");
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new PilotError(401, "Enter a valid invitation code.");
    const candidate = Buffer.from(digest(token), "hex");
    const role = allRoles.find(r => {
      const participant = pilot.access[r];
      return participant && timingSafeEqual(candidate, Buffer.from(participant.tokenHash, "hex"));
    });
    if (!role) throw new PilotError(401, "Enter a valid invitation code.");
    return { pilot, role };
  }

  const view = (pilot: Pilot, role: PilotRole): PilotView => ({
    version: pilot.version, order: pilot.order, role, name: pilot.access[role]!.name,
    template: pilot.template, customerDecisions: pilot.customerDecisions ?? [],
    signerFingerprint: createHash("sha256").update(createPublicKey(pilot.publicKey).export({ type: "spki", format: "der" })).digest("hex"),
    baselines: pilot.baselines ?? [], ledger: pilot.ledger, history: pilot.history, signedReceipt: pilot.signedReceipt,
  });

  function create(input: unknown) {
    const names = fields(input);
    const templateRevision = names.templateId === undefined ? undefined
      : publicTemplate(loadTemplate(names.templateId, names.templateVersion));
    if (templateRevision && listTemplates().some(template => template.id === templateRevision.id && template.version > templateRevision.version)) {
      throw new PilotError(409, "A newer template revision was published. Reload the catalog before creating a pilot.");
    }
    const roles = templateRevision?.customerSignOff ? allRoles : coreRoles;
    const people = roles.map(role => text(names[role], 80, `a ${role} name or alias`));
    if (new Set(people.map(name => name.toLowerCase())).size !== roles.length) {
      throw new PilotError(400, "Use distinct names or aliases for each role.");
    }
    const at = new Date().toISOString();
    const template = templateRevision?.base ?? names.template ?? "onboarding";
    if (template !== "onboarding" && template !== "continuity") throw new PilotError(400, "Choose a supported pilot workflow.");
    const defaults = OUTCOME_TEMPLATES[template];
    const order = makeOutcome(randomUUID(), { ...defaults, template,
      station: templateRevision?.station ?? defaults.station,
      ceiling: templateRevision?.ceiling ?? defaults.ceiling,
      criteria: [...(templateRevision?.criteria ?? defaults.criteria)] }, at);
    if (templateRevision) order.templateVersion = templateRevision.version;
    const tokens = Object.fromEntries(roles.map(role => [role, randomBytes(32).toString("base64url")])) as Record<(typeof coreRoles)[number], string> & { customer?: string };
    const access = Object.fromEntries(roles.map((role, i) => [role, { name: people[i], tokenHash: digest(tokens[role]!) }])) as Pilot["access"];
    const { privateKey, publicKey } = generateKeyPairSync("ed25519", {
      privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" },
    });
    const pilot: Pilot = { version: 0, expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
      order, access, privateKey, publicKey, template: templateRevision, history: [], ledger: [] };
    save(pilot);
    return { view: view(pilot, "coordinator"), invitations: tokens };
  }

  async function command(id: string, token: string, input: unknown) {
    // Authenticate before reading packet contents. Reload after async validation, then compare and write synchronously.
    authenticate(id, token);
    const data = fields(input);
    const intent = fields(data.intent);
    const action = intent.kind === "order" ? await readAction(intent.action).catch(() => {
      throw new PilotError(400, "The order action or packet is invalid.");
    }) : undefined;
    const { pilot, role } = authenticate(id, token);
    if (data.version !== pilot.version) throw new PilotError(409, "The order changed. Review the latest version and try again.");
    if (pilot.version >= 150) throw new PilotError(409, "This pilot reached its activity limit.");
    const actor = pilot.access[role]!.name;
    const at = new Date().toISOString();
    let message: string;

    const checkpoint = pilot.order.template === "software" ? null : PILOT_WORKFLOWS[pilot.order.template].checkpoint;
    const nextRevision = pilot.order.attempts.length + 1;
    if (intent.kind === "customer") {
      if (role !== "customer") throw new PilotError(403, "Only the customer can sign off.");
      const attempt = pilot.order.attempts.at(-1);
      if (!pilot.template?.customerSignOff || pilot.order.status !== "review" || !attempt?.packet ||
          intent.revision !== attempt.revision || intent.packetDigest !== attempt.packet.sha256 ||
          typeof intent.approved !== "boolean" || (pilot.customerDecisions ?? []).some(d => d.revision === attempt.revision)) {
        throw new PilotError(409, "Open the current revision awaiting customer sign-off.");
      }
      const note = intent.approved && intent.note === "" ? "" : text(intent.note, 4000, "a decision note");
      const decision: CustomerDecision = { revision: attempt.revision, packetDigest: attempt.packet.sha256,
        approved: intent.approved, note, actor, at };
      pilot.customerDecisions = [...(pilot.customerDecisions ?? []), decision];
      if (!decision.approved) {
        pilot.order = transition(pilot.order, { kind: "review", revision: attempt.revision,
          packetDigest: attempt.packet.sha256, checked: [], accept: false, note }, "reviewer", at, actor).order;
      }
      message = decision.approved ? `Customer signed off on revision ${decision.revision}.`
        : `Customer returned revision ${decision.revision} to ${pilot.order.station}. ${note}`;
    } else if (intent.kind === "baseline") {
      if (role !== "coordinator") throw new PilotError(403, "Only the coordinator can approve a recovery baseline.");
      if (!checkpoint || !["ready", "returned", "stopped"].includes(pilot.order.status)) {
        throw new PilotError(409, "A baseline can only be approved before a continuity assignment.");
      }
      const reference = text(intent.reference, 200, "a baseline reference");
      pilot.baselines = [...(pilot.baselines ?? []).filter(baseline => baseline.revision !== nextRevision),
        { revision: nextRevision, reference, approvedBy: actor, at }];
      message = `Approved baseline ${reference} for revision ${nextRevision}.`;
    } else if (intent.kind === "ledger") {
      if (role !== "coordinator") throw new PilotError(403, "The coordinator records the independent ledger entry.");
      const attempt = pilot.order.attempts.find(a => a.revision === intent.revision && a.evidence);
      const amount = intent.amount;
      if (!attempt || pilot.order.status === "accepted" || typeof amount !== "number" ||
          !Number.isFinite(amount) || amount < 0 || amount > 1_000_000) {
        throw new PilotError(400, "Choose a submitted revision and enter an amount between 0 and 1,000,000 units.");
      }
      const source = text(intent.source, 200, "a ledger reference");
      const units = Math.round(amount * 100);
      pilot.ledger = [...pilot.ledger.filter(e => e.revision !== attempt.revision),
        { revision: attempt.revision, units, source, recordedBy: actor, at }];
      message = `Recorded ${units / 100} units from ${source} for revision ${attempt.revision}.`;
    } else if (action) {
      if (action.kind === "assign") {
        if (role !== "coordinator") throw new PilotError(409, "This decision belongs to a different role.");
        if (action.executor !== "human") throw new PilotError(400, "This pilot assigns work to a person.");
        if (checkpoint && !(pilot.baselines ?? []).some(baseline => baseline.revision === nextRevision)) {
          throw new PilotError(409, "Approve a recovery baseline for this revision before assigning work.");
        }
      }
      if (action.kind === "submit" && (!action.packet || action.incurred === undefined)) {
        throw new PilotError(400, "Attach the packet and record its incurred cost and source.");
      }
      if (role === "customer") throw new PilotError(403, "Use the customer sign-off decision for this order.");
      if (action.kind === "review" && pilot.template?.customerSignOff &&
          !(pilot.customerDecisions ?? []).some(decision => decision.revision === action.revision && decision.approved)) {
        throw new PilotError(409, "Customer sign-off is required for this revision before reviewer decisions.");
      }
      if (action.kind === "review" && action.accept) {
        if (role !== "reviewer") throw new PilotError(403, "Only the assigned reviewer can accept a delivery.");
        const matched = pilot.order.attempts.every(a => pilot.ledger.some(
          entry => entry.revision === a.revision && entry.units === a.incurred && entry.source === a.costSource,
        ));
        if (!matched || !action.costReviewed) throw new PilotError(409, "Match every attempt against the coordinator’s ledger and confirm the cost source before accepting.");
      }
      const result = transition(pilot.order, action, role, at, actor);
      if (result.order === pilot.order) throw new PilotError(409, result.message);
      pilot.order = result.order;
      message = result.message;
      if (pilot.order.receipt) {
        const payload = JSON.stringify({ version: 1, order: pilot.order.id, outcome: pilot.order.outcome,
          criteria: pilot.order.criteria, template: pilot.template, customerDecisions: pilot.customerDecisions ?? [], receipt: pilot.order.receipt, baselines: pilot.baselines ?? [], ledger: pilot.ledger });
        pilot.signedReceipt = { algorithm: "Ed25519", publicKey: pilot.publicKey, payload,
          signature: sign(null, Buffer.from(payload), pilot.privateKey).toString("base64") };
      }
    } else {
      throw new PilotError(400, "Unknown pilot action.");
    }

    pilot.version++;
    pilot.history.push({ actor, message, at });
    save(pilot);
    return { view: view(pilot, role), message };
  }

  return { create, command, publish, listTemplates, read(id: string, token: string) { const { pilot, role } = authenticate(id, token); return view(pilot, role); } };
}
