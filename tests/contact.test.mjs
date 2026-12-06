import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
const sandbox={};vm.createContext(sandbox);vm.runInContext(await readFile(new URL('../apps-script/Code.gs',import.meta.url),'utf8'),sandbox);
function event(overrides={}) {
 const parameter={name:'User',phone:'0912345678',email:'user@example.test',message:'Hello',requestId:'11111111-1111-4111-8111-111111111111',parentOrigin:'https://shop.example',website:'',consent:'yes',startedAt:'1000',...overrides};
 return {postData:{length:500,type:'application/x-www-form-urlencoded'},parameter,parameters:Object.fromEntries(Object.entries(parameter).map(([k,v])=>[k,[v]]))};
}
test('Apps Script rejects malformed, oversized, duplicate, unsolicited and bot submissions',()=>{
 assert.equal(sandbox.validateContact(event(),['https://shop.example'],4000).name,'User');
 for(const bad of [{name:''},{name:'a'.repeat(81)},{email:'invalid'},{phone:'abc'},{message:''},{message:'x'.repeat(3001)},{website:'bot'},{consent:'no'},{parentOrigin:'https://evil.example'},{startedAt:'NaN'},{requestId:'</script>'}]) assert.throws(()=>sandbox.validateContact(event(bad),['https://shop.example'],4000));
 const duplicate=event();duplicate.parameters.name.push('Second');assert.throws(()=>sandbox.validateContact(duplicate,['https://shop.example'],4000));
 const large=event();large.postData.length=99999;assert.throws(()=>sandbox.validateContact(large,['https://shop.example'],4000));
 assert.equal(sandbox.sheetText('=IMPORTXML("https://evil.example")'),'\'=IMPORTXML("https://evil.example")');
});

async function contactPage() {
 const source=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
 const dom=new JSDOM(await source('contact.html'),{url:'https://sunsun900101.github.io/web-select-shop/contact.html',runScripts:'outside-only'});
 const w=dom.window;
 let expire;
 w.setTimeout=fn=>{expire=fn;return 1;};w.clearTimeout=()=>{};
 w.eval(await source('js/config.js'));
 w.eval(await source('js/contact-form.js'));
 const form=w.document.querySelector('#contact-form');
 for(const [key,value] of Object.entries({name:'Website test',phone:'0900000000',email:'contact-test@example.invalid',message:'Integration test'}))form.elements[key].value=value;
 form.elements.consent.checked=true;
 const submit=()=>form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
 const button=form.querySelector('[type=submit]');
 const message=w.document.querySelector('#form-message');
 const frame=w.document.querySelector('#contact-response-frame');
 const reply=(data,origin='https://script.googleusercontent.com',sender=frame.contentWindow)=>w.dispatchEvent(new w.MessageEvent('message',{data,origin,source:sender}));
 return {w,form,button,message,submit,reply,expire:()=>expire(),close:()=>w.close()};
}

test('contact sends a native POST and only accepts the matching Google iframe success',async()=>{
 const p=await contactPage();
 try {
  assert.equal(p.button.disabled,false);
  assert.equal(p.form.method,'post');
  assert.equal(p.form.target,'contact-response-frame');
  assert.equal(p.form.action,'https://script.google.com/macros/s/AKfycbzRdtZrhxRK8QIUGRFNkzqzodp9sNQGnJxoCVyCDPAk6xhxA3fknijxsaGRLGX-sXup/exec');
  p.form.elements.consent.checked=false;assert.equal(p.submit(),false);
  p.form.elements.consent.checked=true;assert.equal(p.submit(),true);
  const id=p.form.elements.requestId.value;
  assert.match(id,/^[0-9a-f-]{36}$/);
  assert.equal(p.form.elements.parentOrigin.value,'https://sunsun900101.github.io');
  assert.equal(p.button.disabled,true);
  assert.equal(p.submit(),false,'second submission must not send another POST');
  const data={source:'contact',requestId:id,success:true};
  p.reply(data,'https://evil.example');
  p.reply(data,'https://script.googleusercontent.com',p.w);
  p.reply({...data,requestId:'unrelated'});
  p.reply({...data,success:'true'});
  assert.equal(p.button.disabled,true);
  assert.equal(p.form.elements.name.value,'Website test');
  p.reply(data);
  assert.equal(p.button.disabled,false);
  assert.match(p.message.textContent,/已收到/);
  assert.equal(p.form.elements.name.value,'');
 } finally {p.close();}
});

test('contact timeout preserves the message and reuses its ID without claiming success',async()=>{
 const p=await contactPage();
 try {
  assert.equal(p.submit(),true);
  const id=p.form.elements.requestId.value;
  p.expire();
  assert.equal(p.button.disabled,false);
  assert.match(p.message.textContent,/資料可能已儲存/);
  assert.equal(p.form.elements.message.value,'Integration test');
  assert.equal(p.submit(),true);
  assert.equal(p.form.elements.requestId.value,id);
  p.reply({source:'contact',requestId:id,success:false});
  assert.equal(p.button.disabled,false);
  assert.equal(p.form.elements.message.value,'Integration test');
  p.form.elements.message.value='Changed message';
  assert.equal(p.submit(),true);
  assert.notEqual(p.form.elements.requestId.value,id);
 } finally {p.close();}
});
