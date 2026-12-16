import { readFile, stat } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import assert from 'node:assert/strict';
const root = resolve('dist');
for (const path of ['index.html','docs/index.html','updates/index.html','pricing/index.html','privacy/index.html','terms/index.html','refunds/index.html']) {
  const file = resolve(root,path), html = await readFile(file,'utf8');
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<meta\b[^>]*\bname="description"/);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size,`Duplicate IDs in ${path}`);
  for(const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const link=match[1];
    if(/^(https?:|data:|mailto:)/.test(link)) continue;
    const [pathWithQuery,fragment] = link.split('#');
    const relative = pathWithQuery.split('?')[0];
    let target=relative ? resolve(dirname(file),relative) : file;
    const info=await stat(target).catch(()=>null);
    assert(info, `Broken local reference: ${path} -> ${link}`);
    if(info.isDirectory()) target=resolve(target,'index.html');
    if(fragment) {
      const content = await readFile(target,'utf8');
      assert(content.includes(`id="${fragment}"`),`Missing fragment: ${path} -> ${link}`);
    }
  }
}
for(const asset of ['island-expanded.png','island-collapsed.png','sessions.png','settings.png','social.png']) assert((await stat(resolve(root,'assets',asset))).size>0);
// All entry points, including the generated store pages, use the same icon set.
for (const path of ['index.html','404.html','docs/index.html','updates/index.html','pricing/index.html','privacy/index.html','terms/index.html','refunds/index.html']) {
  const html = await readFile(resolve(root, path), 'utf8');
  for (const [rel, name] of [['icon','favicon-32.png'],['icon','icon.svg'],['apple-touch-icon','apple-touch-icon.png']]) {
    const match = [...html.matchAll(/<link\b[^>]*>/gi)].find(([tag]) =>
      tag.includes('rel="' + rel + '"') && tag.includes('/assets/' + name + '?'));
    assert(match, 'Missing ' + name + ' in ' + path);
  }
}
for (const name of ['icon.svg', 'icon-compact.svg']) {
  const svg = await readFile(resolve(root, 'assets', name), 'utf8');
  assert.match(svg, /fill="#ffffff"/i, name + ' needs a white background');
  assert.match(svg, /<linearGradient[^>]*y1="260"[^>]*y2="40".*#1671ff.*#000000.*fill="url\(#ink\)"/is, name + ' needs the bottom-to-top blue to black fill');
}
for (const [name, size] of [['favicon-32.png', 32], ['apple-touch-icon.png', 180]]) {
  const png = await readFile(resolve(root, 'assets', name));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [size, size], name + ' size');
}
console.log('PASS: page metadata, duplicate IDs, local links, fragments and required images');

assert(!(await readFile(resolve(root,"index.html"),"utf8")).includes("demo-island"),"No simulated island");
