// Capture the phase request the engine sends to a command executor.
// Used by the context-pack eval: proves whether order.billOfContext reaches the prompt.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

let raw = '';
for await (const chunk of process.stdin) raw += chunk;
const req = JSON.parse(raw);
const dir = process.env.EVAL_CAPTURE_DIR;
if (!dir) throw new Error('EVAL_CAPTURE_DIR is not set');
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, String(req.phase) + '.json'), JSON.stringify(req, null, 2));
console.log(JSON.stringify({ summary: 'capture ' + req.phase, costUnits: 0, verdict: req.phase === 'critique' ? 'accept' : undefined }));
