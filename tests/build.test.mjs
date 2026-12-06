import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFile,readdir,access} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {renderNavbar} from '../scripts/render-navbar.mjs';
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
        assert.equal(doc.querySelectorAll('header > nav[aria-label="主要導覽"]').length,1,file+' initial navigation');
        assert.equal(doc.querySelector('[data-include="components/navbar.html"]'),null,file+' no navbar fetch');
        const currentLink=doc.querySelector(`nav[aria-label="主要導覽"] a[href="${file}"]`);
        if(currentLink)assert.equal(currentLink.getAttribute('aria-current'),'page',file+' current navigation');
        assert.equal(doc.querySelector('.navbar-brand img').getAttribute('fetchpriority'),'high');
        for(const script of doc.querySelectorAll('script[src]'))await access(new URL(`../dist/${script.getAttribute('src')}`,import.meta.url));
        for(const script of doc.querySelectorAll('script[type="application/ld+json"]'))assert.equal(JSON.parse(script.textContent).url,`https://shop.example/portfolio/${file}`);
    }
    const headers=await readFile(new URL('../dist/_headers',import.meta.url),'utf8');
    assert.ok(headers.includes("frame-ancestors 'none'"));
    assert.ok(!/script-src[^;\n]*unsafe-/.test(headers));
    assert.ok(headers.includes('Cache-Control: no-store'));
    const dom=new JSDOM(await readFile(new URL('../dist/index.html',import.meta.url),'utf8'),{url:'https://shop.example/portfolio/',runScripts:'outside-only'});
    try {
        const w=dom.window,nav=w.document.querySelector('header > nav');
        const requests=[];
        w.fetch=async url=>{requests.push(new URL(url).pathname);throw new Error('Offline');};
        Object.defineProperty(w.document,'currentScript',{value:w.document.querySelector('script[src="js/include.js"]')});
        w.eval(await readFile(new URL('../dist/js/include.js',import.meta.url),'utf8'));
        await w.yohakuComponentsReady;
        assert.equal(w.document.querySelector('header > nav'),nav,'failed component requests must not remove navigation');
        assert.deepEqual(requests.sort(),['/portfolio/components/footer.html','/portfolio/components/member-modal.html']);
        w.eval(await readFile(new URL('../dist/vendor/bootstrap.bundle.min.js',import.meta.url),'utf8'));
        w.document.querySelector('.navbar-toggler').click();
        await new Promise(resolve=>w.setTimeout(resolve,30));
        assert.ok(w.document.querySelector('#navbarNavDropdown').classList.contains('show'),'mobile navigation opens');
        w.document.querySelector('.navbar-toggler').click();
        await new Promise(resolve=>w.setTimeout(resolve,30));
        assert.ok(!w.document.querySelector('#navbarNavDropdown').classList.contains('show'),'mobile navigation closes');
    } finally {dom.window.close();}
});

test('rebuilding refreshes the navbar from its shared template without duplicating it',()=>{
    const html='<header><div data-include="components/navbar.html"></div><div class="hero">Banner</div></header>';
    const template='<nav aria-label="主要導覽"><a href="index.html">Home</a><a href="contact.html">Contact</a><a href="member.html#member-cart">Cart</a></nav>';
    const first=renderNavbar(html,template,'index.html');
    assert.equal(renderNavbar(first,template,'index.html'),first,'repeat builds are stable');
    const updated=renderNavbar(first,template.replace('Contact','Contact us'),'contact.html');
    const doc=new JSDOM(updated).window.document;
    assert.equal(doc.querySelectorAll('nav').length,1);
    assert.equal(doc.querySelector('a[href="contact.html"]').textContent,'Contact us');
    assert.equal(doc.querySelector('a[aria-current="page"]').getAttribute('href'),'contact.html');
    assert.equal(doc.querySelectorAll('[data-include]').length,0);
    assert.equal(doc.querySelector('header').firstElementChild.tagName,'NAV');
    assert.equal(doc.querySelector('nav').nextElementSibling.className,'hero');
    assert.throws(()=>renderNavbar('<header></header>',template,'index.html'),/exactly one navbar slot/);
});
