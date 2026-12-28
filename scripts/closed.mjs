// Last step of `npm run build`. Where the game is closed, dist/ is replaced by the
// under-construction page in closed/: no game and no recordings are published.
// Open only on GitHub Pages; closed in every other build, so also on Cloudflare
// (miaidea.gr). `OPEN=1 npm run build` keeps the game in a local build.
// To reopen everywhere: set CLOSED to false and push.
import { cpSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const CLOSED = process.env.GITHUB_ACTIONS !== 'true' && process.env.OPEN !== '1';

const root = join(import.meta.dirname, '..');
if (CLOSED) {
  rmSync(join(root, 'dist'), { recursive: true, force: true });
  cpSync(join(root, 'closed'), join(root, 'dist'), { recursive: true });
  for (const file of ['_headers', 'favicon.svg', 'apple-touch-icon.png']) cpSync(join(root, 'public', file), join(root, 'dist', file));
  console.log('CLOSED: dist/ holds only the under-construction page (scripts/closed.mjs)');
}
