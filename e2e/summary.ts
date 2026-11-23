// Prints what the robot noted (moves per round, smallest button, failures) from a
// Playwright JSON report: `npx playwright test --reporter=json > r.json`, then
// `node e2e/summary.ts r.json`.

import { readFileSync } from 'node:fs';

interface Result {
  status: string;
  annotations?: { type: string; description?: string }[];
  errors?: { message?: string }[];
}
interface Spec {
  title: string;
  tests: { projectName: string; annotations?: { type: string; description?: string }[]; results: Result[] }[];
}
interface Suite {
  specs?: Spec[];
  suites?: Suite[];
}

const report = JSON.parse(readFileSync(process.argv[2]!, 'utf8')) as { suites: Suite[] };
const strip = (s: string) => s.replace(/\u001b\[[0-9;]*m/g, '');

function walk(suite: Suite): void {
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests) {
      for (const r of t.results) {
        const notes = [...new Set([...(t.annotations ?? []), ...(r.annotations ?? [])].map((a) => a.description))].join(" | ");
        console.log(`[${t.projectName}] ${spec.title}: ${r.status}${notes ? ' — ' + notes : ''}`);
        for (const e of r.errors ?? []) console.log('    ' + strip(e.message ?? '').split('\n').slice(0, 8).join('\n    '));
      }
    }
  }
  for (const s of suite.suites ?? []) walk(s);
}
report.suites.forEach(walk);
