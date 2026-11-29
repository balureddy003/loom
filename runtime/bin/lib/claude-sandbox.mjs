// The opt-in Claude Code sandbox profile: turn a harness policy into the vendor's `sandbox` settings and refuse an unsupported platform.
// This is a settings translator, not an isolation layer. Claude Code owns the OS boundary; Loom owns the decision to ask for it and the clear refusal.
import { readFileSync } from "node:fs";
import { parse as parseYaml } from "yaml";

export class SandboxProfileError extends Error {
  constructor(problems) {
    super(Array.isArray(problems) ? problems.join("; ") : String(problems));
    this.name = "SandboxProfileError";
    this.code = "sandbox-profile";
  }
}

const label = "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?";
const HOST = new RegExp(`^(?:\\*\\.)?(?:${label}\\.)*${label}$`, "i");

/** Native Windows has no Claude Code sandbox. A Windows Node process that is somehow inside WSL is treated as WSL. */
export function sandboxUnavailableReason({ platform = process.platform, env = process.env } = {}) {
  if (platform === "win32" && !env.WSL_DISTRO_NAME && !env.WSL_INTEROP) {
    return "Claude Code has no sandbox on native Windows; run under WSL2 or use the container profile";
  }
  return null;
}

export function assertSandboxSupported(options) {
  const reason = sandboxUnavailableReason(options);
  if (reason) throw new SandboxProfileError(reason);
}

function hosts(list) {
  if (!Array.isArray(list)) throw new SandboxProfileError("sandbox.networkAllowlist must be a list of hostnames");
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    if (typeof raw !== "string") throw new SandboxProfileError("sandbox.networkAllowlist entries must be hostnames");
    const host = raw.trim();
    if (!host || host === "*" || !HOST.test(host)) throw new SandboxProfileError(`sandbox.networkAllowlist entry ${JSON.stringify(raw)} is not an explicit hostname (use *.example.com for a subdomain wildcard, never *)`);
    const key = host.toLowerCase();
    if (!seen.has(key)) { seen.add(key); out.push(host); }
  }
  return out;
}

/** Build the exact `sandbox` object handed to Claude Code from a parsed harness policy. Pure: no I/O, no platform check. */
export function sandboxFromPolicy(doc) {
  const s = doc?.sandbox;
  if (!s || typeof s !== "object" || Array.isArray(s)) throw new SandboxProfileError("the harness policy has no sandbox block");
  if (s.type === "none") throw new SandboxProfileError("the harness policy sandbox.type is none; the profile needs Claude Code to provide a sandbox");
  if (s.type !== "process") throw new SandboxProfileError(`sandbox.type ${JSON.stringify(s.type)} is not process; --sandbox uses the Claude Code process sandbox (use the container profile for container or vm)`);
  const network = s.network ?? "none";
  if (!["none", "allowlist", "full"].includes(network)) throw new SandboxProfileError(`sandbox.network ${JSON.stringify(network)} is not one of none, allowlist or full`);
  if (network === "full") throw new SandboxProfileError("sandbox.network is full; the profile never allows unrestricted network (use an explicit allowlist)");
  const allowedDomains = network === "allowlist" ? hosts(s.networkAllowlist ?? []) : [];
  return {
    enabled: true,
    failIfUnavailable: true,
    allowUnsandboxedCommands: false,
    excludedCommands: [],
    filesystem: { denyRead: ["~/.ssh", "~/.aws"] },
    network: { allowedDomains },
  };
}

/** Read and parse one harness policy, then build the sandbox settings. A YAML or shape error is a SandboxProfileError, never a partial profile. */
export function loadSandboxSettings(file) {
  let doc;
  try { doc = parseYaml(readFileSync(file, "utf8")); }
  catch (e) { throw new SandboxProfileError(`could not read the harness policy at ${file}: ${e?.message ?? e}`); }
  return sandboxFromPolicy(doc);
}
