import tseslint from "typescript-eslint";

const NETWORK = ["http", "https", "http2", "net", "tls", "dgram", "dns", "child_process", "worker_threads", "cluster", "undici"].flatMap((m) => [m, `node:${m}`]);
const FS_WRITES = [
  "writeFile", "writeFileSync", "appendFile", "appendFileSync", "createWriteStream", "mkdir", "mkdirSync", "mkdtemp", "mkdtempSync",
  "rm", "rmSync", "rmdir", "rmdirSync", "unlink", "unlinkSync", "rename", "renameSync", "copyFile", "copyFileSync", "cp", "cpSync",
  "truncate", "truncateSync", "symlink", "symlinkSync", "link", "linkSync", "chmod", "chmodSync", "chown", "chownSync", "utimes", "utimesSync", "open", "openSync",
];

/** Rules that keep runtime/src read-only and local-only. Exported so a test can prove they fire. */
export const srcRestrictions = {
  "no-restricted-imports": [
    "error",
    {
      paths: [
        ...NETWORK.map((name) => ({ name, message: "runtime/src must not use network or process APIs (read-only, local only)." })),
        ...["fs", "node:fs", "fs/promises", "node:fs/promises"].map((name) => ({
          name,
          importNames: FS_WRITES,
          message: "runtime/src must not write to the file system.",
        })),
      ],
      patterns: [{ group: ["axios", "node-fetch", "got", "ws", "undici*"], message: "No HTTP client libraries in runtime/src." }],
    },
  ],
  "no-restricted-globals": [
    "error",
    ...["fetch", "WebSocket", "XMLHttpRequest", "EventSource"].map((name) => ({ name, message: "No network calls in runtime/src." })),
  ],
  "no-restricted-syntax": [
    "error",
    { selector: "ImportExpression", message: "No dynamic imports in runtime/src." },
    { selector: "CallExpression[callee.name='require']", message: "No require in runtime/src." },
    { selector: "MemberExpression[object.name='fs'][property.name=/^(write|append|mkdir|rm|unlink|rename|copy|cp|truncate|symlink|link|chmod|chown|utimes|open)/]", message: "No file system writes in runtime/src." },
  ],
};

export default tseslint.config(
  { ignores: ["dist/**", "web/dist/**", "src/generated/**", "node_modules/**"] },
  ...tseslint.configs.recommended,
  { files: ["src/**/*.ts"], rules: srcRestrictions },
  { files: ["src/**/*.ts"], rules: { "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }] } },
);
