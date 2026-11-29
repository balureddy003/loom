import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const dir = join(__dirname, "..", "sandbox");
const read = (name: string) => readFileSync(join(dir, name), "utf8");

describe("container profile files", () => {
  it("runs the whole CLI as a non-root user with the workspace as the only bind mount", () => {
    const compose = parse(read("compose.yaml"));
    const svc = compose.services.loom;
    expect(svc.user).toContain("LOOM_UID");
    expect(svc.working_dir).toBe("/workspace");
    expect(svc.volumes).toHaveLength(1);
    expect(svc.volumes[0]).toMatchObject({ type: "bind", target: "/workspace", source: expect.stringContaining("LOOM_WORKSPACE") });
    expect(JSON.stringify(svc.volumes)).not.toMatch(/\.ssh|\.aws|\.claude|docker\.sock/);
    expect(JSON.stringify(svc.environment ?? {})).not.toMatch(/ANTHROPIC|API_KEY|TOKEN/);
    const dockerfile = read("Dockerfile");
    expect(dockerfile).toContain("USER loom");
    expect(dockerfile).toContain("ENTRYPOINT");
    expect(dockerfile).toContain("--workspace runtime");
    expect(dockerfile).not.toMatch(/COPY .*\.env/);
  });
  it("defaults to no egress and drops privileges", () => {
    const svc = parse(read("compose.yaml")).services.loom;
    expect(svc.network_mode).toBe("none");
    expect(svc.read_only).toBe(true);
    expect(svc.cap_drop).toContain("ALL");
    expect(svc.security_opt).toContain("no-new-privileges:true");
    expect(svc.tmpfs).toEqual(expect.arrayContaining([expect.stringContaining("/tmp"), expect.stringContaining("/home/loom")]));
  });
  it("keeps env files, keys, git and host credential folders out of the build context", () => {
    const ignore = read("Dockerfile.dockerignore").split("\n");
    for (const entry of [".git", ".env", "**/.env", "**/.ssh", "**/.aws", "**/node_modules"]) expect(ignore, entry).toContain(entry);
  });
});
