import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

const source = file => readFile(new URL(`../${file}`, import.meta.url), 'utf8');
const userA = {id:'11111111-1111-4111-8111-111111111111',email:'a@example.test',user_metadata:{full_name:'Member A'}};
const userB = {id:'22222222-2222-4222-8222-222222222222',email:'b@example.test',user_metadata:{full_name:'Member B'}};
async function setup(page='member.html', remote=false, clientOverrides={}) {
    const dom = new JSDOM(await source(page), {url:`https://shop.example/${page}`,runScripts:'outside-only'});
    const w=dom.window;
    let callback, current=null;
    const client = {auth:{onAuthStateChange:fn=>{callback=fn;},getSession:async()=>({data:{session:current?{user:current}:null}}),signOut:async()=>{current=null;callback('SIGNED_OUT',null);return {};},signInWithOAuth:async()=>({})},...clientOverrides};
    w.yohakuSupabase=client; w.YOHAKU_CONFIG={commerceMode:remote?'supabase':'demo',contactEnabled:false};
    w.alert=()=>{};
    w.bootstrap={Tab:{getOrCreateInstance:()=>({show(){}})},Modal:{getOrCreateInstance:()=>({show(){}})}};
    for(const f of ['js/auth.js','js/catalog.js','js/commerce.js',...(page==='checkout.html'?['js/checkout.js']:['js/favorites.js','js/cart.js'])]) w.eval(await source(f));
    const emit=async(user,event='SIGNED_IN')=>{current=user;callback(event,user?{user}:null);await new Promise(r=>w.setTimeout(r,5));};
    return {w,emit,close:()=>w.close()};
}

test('all pages have one H1/main, unique IDs, metadata, alt, valid product lists and no floating remote scripts',async()=>{
    for (const file of (await readdir(new URL('../',import.meta.url))).filter(f=>f.endsWith('.html') && !f.startsWith('.'))) {
        const doc=new JSDOM(await source(file)).window.document;
        assert.equal(doc.querySelectorAll('h1').length,1,file+' H1');
        assert.equal(doc.querySelectorAll('main').length,1,file+' main');
        assert.ok(doc.title.includes('YOHAKU'),file);
        assert.ok(doc.querySelector('meta[name=description]').content.length>15,file);
        assert.ok(doc.querySelector('link[rel=canonical]'),file);
        const ids=[...doc.querySelectorAll('[id]')].map(e=>e.id);
        assert.equal(new Set(ids).size,ids.length,file+' duplicate ID');
        for(const img of doc.images)assert.ok(img.hasAttribute('alt'),file+' image alt');
        for(const list of doc.querySelectorAll('ul,ol')) for(const child of list.children)assert.equal(child.tagName,'LI',file+' list');
        for(const script of doc.querySelectorAll('script[src]'))assert.ok(!script.src.startsWith('https:'),file+' remote script');
        let last=0;
        for(const h of doc.querySelectorAll('h1,h2,h3,h4,h5,h6')) {const level=+h.tagName.slice(1);assert.ok(level<=last+1,file+' heading jump');last=level;}
    }
});
test('demo data remains owner-scoped and is erased on signout; checkout clears all fields and totals',async()=>{
    const {w,emit,close}=await setup('checkout.html');
    await emit(userA);
    await w.yohakuCommerce.mutate('cart','fragrance-01','increase');
    w.document.querySelector('#checkout-name').value='Member A';
    w.document.querySelector('#checkout-phone').value='0912345678';
    w.document.querySelector('#checkout-address').value='private address';
    w.document.querySelector('#checkout-note').value='private note';
    assert.equal(w.yohakuCommerce.cart.length,1);
    await emit(userB);
    for (const id of ['checkout-name','checkout-phone','checkout-address','checkout-note']) assert.equal(w.document.getElementById(id).value,'');
    assert.equal(w.yohakuCommerce.cart.length,0);
    assert.equal(w.document.getElementById('checkout-total').textContent,'¥ 0');
    assert.ok(!Object.keys(w.sessionStorage).some(k=>k.includes(userA.id)));
    await w.yohakuCommerce.mutate('cart','fragrance-02','increase');
    await emit(null,'SIGNED_OUT');
    assert.equal(w.yohakuCommerce.cart.length,0);
    assert.ok(!Object.keys(w.sessionStorage).some(k=>k.startsWith('yohaku:demo:')));
    assert.equal(w.document.getElementById('checkout-submit').disabled,true);
    close();
});
function fillDemoCheckout(w) {
    const form=w.document.getElementById('checkout-form');
    for(const [name,value] of Object.entries({name:'Demo Recipient',email:'demo@example.invalid',phone:'0900000000',address:'Demo address',deliveryNote:'Demo note'}))form.elements[name].value=value;
    w.matchMedia=()=>({matches:true}); w.scrollTo=()=>{};
    return form;
}
test('demo checkout shows completion, clears only the local cart and removes recipient data',async()=>{
    const {w,emit,close}=await setup('checkout.html');
    try {
        let networkCalls=0;
        w.fetch=()=>{networkCalls++;throw new Error('No checkout network request expected');};
        w.yohakuSupabase.rpc=w.yohakuSupabase.from=()=>{networkCalls++;throw new Error('No cloud write expected');};
        await emit(userA);
        await w.yohakuCommerce.mutate('cart','fragrance-01','increase');
        await w.yohakuCommerce.mutate('cart','fragrance-01','increase');
        await w.yohakuCommerce.mutate('favorites','fragrance-02','add');
        const form=fillDemoCheckout(w);
        assert.equal(w.document.getElementById('checkout-submit').disabled,false);
        assert.equal(form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true})),false);
        assert.equal(form.hidden,true);
        assert.equal(w.document.getElementById('checkout-success').hidden,false);
        const reference=w.document.getElementById('checkout-success-reference').textContent;
        assert.match(reference,/^DEMO-/);
        assert.equal(w.document.getElementById('checkout-success-total').textContent,'¥ 7,760');
        assert.equal(w.document.activeElement.id,'checkout-success-title');
        assert.equal(w.yohakuCommerce.cart.length,0);
        assert.equal(w.sessionStorage.getItem(`yohaku:demo:${userA.id}:cart`),null);
        assert.equal(w.yohakuCommerce.favorites.length,1);
        for(const name of ['name','email','phone','address','deliveryNote'])assert.equal(form.elements[name].value,'');
        assert.ok(!Object.values(w.sessionStorage).some(value=>value.includes('Demo Recipient')));
        assert.equal(networkCalls,0);
        await w.yohakuCommerce.refresh();
        await emit(userA,'TOKEN_REFRESHED');
        form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
        assert.equal(form.hidden,true);
        assert.equal(w.document.getElementById('checkout-success-reference').textContent,reference);
        await emit(userB);
        assert.equal(w.document.getElementById('checkout-success').hidden,true);
        assert.equal(w.document.getElementById('checkout-success-reference').textContent,'');
        assert.equal(w.document.getElementById('checkout-success-total').textContent,'');
    } finally {close();}
});
test('empty carts, invalid receipt fields and failed storage cannot show demo completion',async()=>{
    const {w,emit,close}=await setup('checkout.html');
    try {
        await emit(userA);
        const form=fillDemoCheckout(w);
        const submit=()=>form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
        submit();assert.equal(w.document.getElementById('checkout-success').hidden,true);
        await w.yohakuCommerce.mutate('cart','fragrance-01','increase');
        form.elements.email.value='invalid';submit();
        assert.equal(w.yohakuCommerce.cart.length,1);
        assert.equal(w.document.getElementById('checkout-success').hidden,true);
        form.elements.email.value='demo@example.invalid';
        w.Storage.prototype.removeItem=()=>{throw new Error('Storage unavailable');};
        submit();
        assert.equal(w.document.getElementById('checkout-success').hidden,true);
        assert.equal(form.hidden,false);
        assert.equal(form.elements.name.value,'Demo Recipient');
        assert.equal(w.yohakuCommerce.cart.length,1);
        assert.match(w.document.getElementById('checkout-status').textContent,/無法完成/);
    } finally {close();}
});
test('demo completion cannot remove a cloud cart',async()=>{
    let writes=0;
    const product={id:'fragrance-01',name:'Fragrance',price:3880,image:'images/select-product-img-1.webp'};
    const {w,emit,close}=await setup('checkout.html',true,{
        from:table=>({select(){return this;},eq(){return this;},order:async()=>({data:table==='cart_items'?[{quantity:1,products:product}]:[]})}),
        rpc:()=>{writes++;throw new Error('No cloud write expected');}
    });
    try {
        await emit(userA);
        const form=fillDemoCheckout(w);
        assert.equal(w.yohakuCommerce.cart.length,1);
        assert.equal(w.document.getElementById('checkout-submit').disabled,true);
        form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
        assert.equal(w.yohakuCommerce.completeDemoCheckout(userA.id),null);
        assert.equal(w.document.getElementById('checkout-success').hidden,true);
        assert.equal(w.yohakuCommerce.cart.length,1);
        assert.equal(writes,0);
    } finally {close();}
});
test('tampered demo prices and HTML cannot become displayed price or executable markup',async()=>{
    const {w,emit,close}=await setup();
    w.sessionStorage.setItem(`yohaku:demo:${userA.id}:cart`,JSON.stringify([{id:'fragrance-01',quantity:2,price:1,name:'<img onerror=alert(1)>'},{id:'unknown',quantity:1},{id:'fragrance-02',quantity:-1}]));
    await emit(userA);
    assert.equal(w.yohakuCommerce.cart.length,1);
    assert.equal(w.document.getElementById('cart-total').textContent,'¥ 7,760');
    assert.equal(w.document.querySelectorAll('[onerror]').length,0);
    close();
});
test('late remote response from A cannot populate B or signed-out DOM',async()=>{
    const requests=[];
    const client={from:()=>({select(){return this;},eq(){return this;},order(){return new Promise(resolve=>requests.push(resolve));}})};
    const {w,emit,close}=await setup('member.html',true,client);
    await emit(userA); assert.equal(requests.length,2);
    await emit(userB); assert.equal(requests.length,4);
    requests[2]({data:[]});requests[3]({data:[]});
    const stale={data:[{quantity:1,products:{id:'fragrance-01',name:'A private cart',price:3880,image:'images/select-product-img-1.webp'}}]};
    requests[0](stale);requests[1](stale);
    await new Promise(r=>setTimeout(r,5));
    assert.equal(w.yohakuCommerce.cart.length,0);
    assert.ok(!w.document.body.textContent.includes('A private cart'));
    await emit(null,'SIGNED_OUT');
    assert.equal(w.document.getElementById('member-email').textContent,'尚未登入');
    close();
});
test('pagehide removes private DOM and legacy localStorage data',async()=>{
    const {w,emit,close}=await setup();
    w.localStorage.setItem(`yohaku:cart:${userA.id}`,'private legacy data');
    await emit(userA);
    await w.yohakuCommerce.mutate('favorites','fragrance-01','add');
    w.dispatchEvent(new w.PageTransitionEvent('pagehide',{persisted:true}));
    assert.equal(w.document.querySelector('#member-email').textContent,'尚未登入');
    assert.equal(w.document.querySelector('#favorite-list').children.length,0);
    assert.equal(w.localStorage.getItem(`yohaku:cart:${userA.id}`),null);
    close();
});
test('PKCE initialization and a fixed callback avoid arbitrary URL redirects',async()=>{
    let args;
    const w=new JSDOM('',{url:'https://shop.example/member.html?evil=1',runScripts:'outside-only'}).window;
    w.supabase={createClient:(...values)=>{args=values;return {};}};
    w.eval(await source('js/supabaseClient.js'));
    assert.equal(args[2].auth.flowType,'pkce');
    assert.equal(args[2].auth.detectSessionInUrl,true);
    assert.ok((await source('js/auth.js')).includes('redirectTo: memberURL.href'));
    w.close();
});
