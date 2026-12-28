// Last step of `npm run build`. While CLOSED is true, dist/ is replaced by the
// under-construction page in closed/: no game and no recordings are published.
// To reopen the game: set CLOSED to false and push.
import { cpSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const CLOSED = true;

const root = join(import.meta.dirname, '..');
if (CLOSED) {
  rmSync(join(root, 'dist'), { recursive: true, force: true });
  cpSync(join(root, 'closed'), join(root, 'dist'), { recursive: true });
  for (const file of ['_headers', 'favicon.svg', 'apple-touch-icon.png']) cpSync(join(root, 'public', file), join(root, 'dist', file));
  console.log('CLOSED: dist/ holds only the under-construction page (scripts/closed.mjs)');
}
