// prepack: build the TypeScript server and the web UI, then copy spec/ and the factory templates next to bin/ so the
// published package does not need a repository checkout. `postpack` (stage-package.mjs clean) removes the copies.
import { cpSync, existsSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const pkg = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(pkg, "..");
const copies = [["spec", "spec"], ["factories/templates", "templates"], ["LICENSE", "LICENSE"]];
const drop = () => { for (const [, to] of copies) rmSync(join(pkg, to), { recursive: true, force: true }); };

if (process.argv[2] === "clean") {
  drop();
  process.exit(0);
}
for (const cmd of [["run", "build"], ["run", "build:web"]]) {
  const r = spawnSync("npm", cmd, { cwd: pkg, stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
drop();
for (const [from, to] of copies) {
  if (!existsSync(join(repo, from))) throw new Error(`missing ${from}`);
  cpSync(join(repo, from), join(pkg, to), { recursive: true, filter: (s) => !s.includes("node_modules") });
}
