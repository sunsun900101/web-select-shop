import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFile,readdir,access} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
const root=new URL('../',import.meta.url);
test('production build requires a confirmed URL and generates safe public metadata/assets',async()=>{
    const missing=spawnSync(process.execPath,['scripts/build.mjs'],{cwd:root,env:{...process.env,NODE_ENV:'production',SITE_URL:''},encoding:'utf8'});
    assert.notEqual(missing.status,0);
    const result=spawnSync(process.execPath,['scripts/build.mjs'],{cwd:root,env:{...process.env,NODE_ENV:'production',SITE_URL:'https://shop.example/portfolio/'},encoding:'utf8'});
    assert.equal(result.status,0,result.stderr);
    const sitemap=await readFile(new URL('../dist/sitemap.xml',import.meta.url),'utf8');
    assert.ok(sitemap.includes('https://shop.example/portfolio/index.html'));
    assert.ok(!/member\.html|checkout\.html|\._/.test(sitemap));
    const files=(await readdir(new URL('../dist/',import.meta.url))).filter(f=>f.endsWith('.html'));
    assert.equal(files.length,11);
    for(const file of files){
        const doc=new JSDOM(await readFile(new URL(`../dist/${file}`,import.meta.url),'utf8')).window.document;
        assert.equal(doc.querySelector('link[rel=canonical]').getAttribute('href'),`https://shop.example/portfolio/${file}`);
        for(const script of doc.querySelectorAll('script[src]'))await access(new URL(`../dist/${script.getAttribute('src')}`,import.meta.url));
        for(const script of doc.querySelectorAll('script[type="application/ld+json"]'))assert.equal(JSON.parse(script.textContent).url,`https://shop.example/portfolio/${file}`);
    }
    const headers=await readFile(new URL('../dist/_headers',import.meta.url),'utf8');
    assert.ok(headers.includes("frame-ancestors 'none'"));
    assert.ok(!/script-src[^;\n]*unsafe-/.test(headers));
    assert.ok(headers.includes('Cache-Control: no-store'));
});
