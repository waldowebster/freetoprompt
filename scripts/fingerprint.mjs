// Stamps every local stylesheet, script, and image reference in the HTML pages
// with a hash of the file it points to, so servers can cache those URLs forever.
// Run `node scripts/fingerprint.mjs` after editing an asset; `--check` only reports.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const reference = /\b(href|src)="((?!(?:[a-z][a-z0-9+.-]*:|\/\/|#))[^"?#]+\.(?:css|js|svg|png|ico))(?:\?v=([^"#]*))?"/g;

export const pages = () => readdirSync(root).filter(name => name.endsWith('.html')).sort();
export const hash = path => createHash('sha256').update(readFileSync(new URL(path, root))).digest('hex').slice(0, 12);
export const stamp = html => html.replace(reference, (_, attribute, path) => `${attribute}="${path}?v=${hash(path)}"`);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  const stale = pages().filter(page => {
    const url = new URL(page, root), html = readFileSync(url, 'utf8'), stamped = stamp(html);
    if (stamped !== html && !check) writeFileSync(url, stamped);
    return stamped !== html;
  });
  if (stale.length) console.log(`${check ? 'Stale' : 'Updated'}: ${stale.join(', ')}`);
  if (check && stale.length) process.exitCode = 1;
}
