// Lets Node's built-in test runner load the app's TypeScript modules: adds .ts to extensionless
// relative imports and resolves the "@/" alias. No new dependency.
import { register } from "node:module";
register("./loader.mjs", import.meta.url);
