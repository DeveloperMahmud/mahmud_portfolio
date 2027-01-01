import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

// Only plain local styles in the homepage template. External fonts, noscript
// fallbacks and conditional styles keep their own loading semantics.
export async function homeStyles(root:string) {
  const html = await readFile(join(root, 'index.html'), 'utf8');
  const links = /<link rel="stylesheet" href="\/?([a-z0-9-]+\.css)(?:\?[^"]*)?"(?: data-public-capsule-nav)?>/gi;
  const files = Array.from(html.matchAll(links), match => match[1]);
  if (!files.includes('public-capsule-nav.css')) throw new Error('Missing navigation styles');
  const styles = await Promise.all(files.map(file => readFile(join(root,file),'utf8')));
  const css = styles.join('\n');
  const version = createHash('sha256').update(css).digest('hex').slice(0,16);
  let first = true;
  const template = html.replace(links, () => {
    if (!first) return '';
    first = false;
    return '<link rel="stylesheet" href="/home-delivery.css?v='+version+'" data-public-capsule-nav>';
  });
  return {template,css,version};
}
