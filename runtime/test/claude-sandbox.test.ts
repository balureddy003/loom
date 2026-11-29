import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { assertSandboxSupported, loadSandboxSettings, SandboxProfileError, sandboxFromPolicy, sandboxUnavailableReason } from "../bin/lib/claude-sandbox.mjs";

const policy = (sandbox: Record<string, unknown>) => ({ sandbox });
const expected = (allowedDomains: string[] = []) => ({
  enabled: true,
  failIfUnavailable: true,
  allowUnsandboxedCommands: false,
  excludedCommands: [],
  filesystem: { denyRead: ["~/.ssh", "~/.aws"] },
  network: { allowedDomains },
});

describe("Claude Code sandbox profile settings", () => {
  it("turns a no-network policy into a fail-closed sandbox with credential reads denied", () => {
    expect(sandboxFromPolicy(policy({ type: "process", network: "none" }))).toEqual(expected());
  });
  it("passes an explicit allowlist and never turns it into a wildcard", () => {
    const got = sandboxFromPolicy(policy({ type: "process", network: "allowlist", networkAllowlist: ["api.anthropic.com", "*.npmjs.org", "API.ANTHROPIC.COM"] }));
    expect(got).toEqual(expected(["api.anthropic.com", "*.npmjs.org"]));
    expect(got.network.allowedDomains).not.toContain("*");
  });
  it("refuses unrestricted network instead of mapping it to *", () => {
    expect(() => sandboxFromPolicy(policy({ type: "process", network: "full" }))).toThrow(/unrestricted network/);
  });
  it("refuses a bad or missing sandbox block and an allowlist that is not an explicit host", () => {
    expect(() => sandboxFromPolicy({})).toThrow(SandboxProfileError);
    expect(() => sandboxFromPolicy(policy({ type: "none" }))).toThrow(/type is none/);
    expect(() => sandboxFromPolicy(policy({ type: "container" }))).toThrow(/is not process/);
    expect(() => sandboxFromPolicy(policy({ type: "vm" }))).toThrow(/is not process/);
    expect(() => sandboxFromPolicy(policy({ type: "process", network: "sometimes" }))).toThrow(/not one of/);
    for (const host of ["", "*", "https://example.com", "example.com/path", "a b", "example.com:443"]) {
      expect(() => sandboxFromPolicy(policy({ type: "process", network: "allowlist", networkAllowlist: [host] })), host).toThrow(/not an explicit hostname/);
    }
    expect(() => sandboxFromPolicy(policy({ type: "process", network: "allowlist", networkAllowlist: "api.anthropic.com" }))).toThrow(/must be a list/);
  });
  it("reads the policy from disk and wraps a parse error", () => {
    const dir = mkdtempSync(join(tmpdir(), "sandbox-"));
    const file = join(dir, "harness.yaml");
    writeFileSync(file, "kind: HarnessPolicy\nsandbox:\n  type: process\n  network: none\n");
    expect(loadSandboxSettings(file)).toEqual(expected());
    const bad = join(dir, "bad.yaml");
    writeFileSync(bad, "sandbox: [\n");
    expect(() => loadSandboxSettings(bad)).toThrow(/could not read the harness policy/);
  });
});

describe("platform support", () => {
  it("refuses native Windows and allows macOS, Linux and WSL2", () => {
    expect(sandboxUnavailableReason({ platform: "win32", env: {} })).toMatch(/native Windows/);
    expect(sandboxUnavailableReason({ platform: "win32", env: { WSL_DISTRO_NAME: "Ubuntu" } })).toBeNull();
    expect(sandboxUnavailableReason({ platform: "linux", env: {} })).toBeNull();
    expect(sandboxUnavailableReason({ platform: "darwin", env: {} })).toBeNull();
    expect(() => assertSandboxSupported({ platform: "win32", env: {} })).toThrow(SandboxProfileError);
    expect(() => assertSandboxSupported({ platform: "linux", env: {} })).not.toThrow();
  });
});
