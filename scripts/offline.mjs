// SPDX-License-Identifier: Apache-2.0
// Package this project's static ES module graph without changing module semantics.
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {posix} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2);
if(args.length>1||args.some(a=>a!=='--check'))throw Error('Usage: node scripts/offline.mjs [--check]');

const root = new URL('../',import.meta.url);
const read = path => readFile(new URL(path,root),'utf8');
const imports = Object.create(null);
const moduleKey = path => 'e8/' + path;
async function collect(path) {
  if (Object.hasOwn(imports,moduleKey(path))) return;
  let src = await read(path);
  imports[moduleKey(path)] = '';
  const deps = [];
  src = src.replace(/(\b(?:from\s*|import\s*))(['"])(\.{1,2}\/[^'"]+)\2/g,
    (_, prefix, quote, specifier) => {
      const full = posix.normalize(posix.join(posix.dirname(path),specifier));
      if (full.startsWith('../')) throw new Error('Dependency outside cabinet: ' + full);
      deps.push(full);
      return prefix + quote + moduleKey(full) + quote;
    });
  for (const dep of deps) await collect(dep);
  imports[moduleKey(path)] = 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
}
let page = await read('index.html');
const css = await read('cabinet.css');
const entry = 'game/cabinet.js';
await collect(entry);
function replaceOne(regex, content) {
  if (!regex.test(page)) throw new Error('Packaging expected ' + regex);
  page = page.replace(regex, () => content);
}
replaceOne(/<link\b[^>]*\bhref=["'](?:\.\/)?cabinet\.css["'][^>]*>/i, '<style>' + css + '</style>');
replaceOne(/<script\b[^>]*\bsrc=["'](?:\.\/)?game\/cabinet\.js["'][^>]*>\s*<\/script>/i,
  '<script type="importmap">' + JSON.stringify({imports}) + '</script>\n' +
  '<script type="module">import "e8/game/cabinet.js";</script>');
const notices = await Promise.all(['LICENSE','NOTICE','vendor/games2/LICENSE','vendor/games2/NOTICE','vendor/vanillajs/LICENSE','vendor/vanillajs/demos/subhunt-lab/LICENSE','vendor/vanillajs/NOTICE','vendor/ENGINE_PIN.json'].map(read));
replaceOne(/<\/body>/i,'<script type="text/plain" id="distribution-notices">' +
  notices.join('\n\n').replace(/<\/script/gi,'<\\/script') + '</script>\n</body>');
const dist = new URL('dist/', root);
const out = new URL('e8-pinball.html',dist);
const bytes=Buffer.from(page),sha256=createHash('sha256').update(bytes).digest('hex');
if(args.includes('--check')){
 const committed=await readFile(out);
 if(!committed.equals(bytes))throw Error('Committed standalone differs from native build; run node scripts/offline.mjs and review the diff');
 console.log(JSON.stringify({checked:true,bytes:bytes.length,modules:Object.keys(imports).length,sha256}));
}else{
 await mkdir(dist,{recursive:true});await writeFile(out,bytes);
 console.log(fileURLToPath(out), bytes.length, 'bytes,',Object.keys(imports).length,'modules');
}
