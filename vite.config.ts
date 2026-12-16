import { defineConfig, type Plugin } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import preact from '@preact/preset-vite';
import { mockApi } from './mock/api.ts';

// The page's security policy. Only in the build: the dev server injects
// inline scripts that it would block.
const CSP = [
  "default-src 'self'",
  "connect-src 'self'",
  "img-src 'self' data:",
  "style-src 'self'",
  "font-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

function csp(): Plugin {
  return {
    name: 'doorman-csp',
    apply: 'build',
    transformIndexHtml: (html) =>
      html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n    <meta http-equiv="Content-Security-Policy" content="${CSP}">`),
  };
}

// The service worker (sw/sw.js), with the list of the build's files to keep
// and a version that changes with them, so an installed app picks up a new
// build the next time it opens.
function serviceWorker(): Plugin {
  let out = '';
  return {
    name: 'doorman-sw',
    apply: 'build',
    configResolved: (c) => { out = c.build.outDir.startsWith('/') || /^[A-Za-z]:/.test(c.build.outDir) ? c.build.outDir : join(c.root, c.build.outDir); },
    closeBundle() {
      const files: string[] = [];
      const walk = (d: string) => {
        for (const n of readdirSync(d)) {
          const p = join(d, n);
          if (statSync(p).isDirectory()) walk(p);
          else files.push(relative(out, p).replace(/\\/g, '/'));
        }
      };
      walk(out);
      const keep = files.filter((f) => f !== 'sw.js' && !f.endsWith('.txt')).sort();
      const hash = createHash('sha256');
      for (const f of keep) hash.update(f).update(readFileSync(join(out, f)));
      const sw = readFileSync(new URL('./sw/sw.js', import.meta.url), 'utf8')
        .replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 12)))
        .replace('__FILES__', JSON.stringify(keep));
      writeFileSync(join(out, 'sw.js'), sw);
    },
  };
}

export default defineConfig({
  // Served by the router at /doorman/ (see Doorman's router/doorman/web.sh). Built into
  // www/, which is committed so packaging the router side needs no Node.js.
  base: '/doorman/',
  plugins: [preact(), csp(), serviceWorker(), mockApi()],
  build: {
    outDir: 'www',
    emptyOutDir: true,
    // Fonts and icons stay files: the page's policy blocks nothing inline,
    // and the router serves files fine.
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    target: 'es2020',
  },
});
