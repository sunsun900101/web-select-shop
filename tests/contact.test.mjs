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
  assert.equal(p.form.querySelectorAll('.is-valid, .is-invalid, [aria-invalid]').length,0,'success resets all validation indicators');
 } finally {p.close();}
});

test('phone and email show Bootstrap feedback on blur and update while correcting input',async()=>{
 const p=await contactPage();
 try {
  const phone=p.form.elements.phone,email=p.form.elements.email;
  phone.value='0812345678';
  phone.dispatchEvent(new p.w.Event('input'));
  assert.equal(phone.classList.contains('is-invalid'),false,'untouched fields stay neutral');
  const cases=[
   [phone,['','0812345678','091234567','09123456789','0912-345678','0912 345678','０９１２３４５６７８'],['0912345678','0900000000']],
   [email,['','nameexample.com','@example.com','name@','name@example','name@example.c','name@example..com','name＠example.com'],['name@example.com','name@example.com.tw','name@example.org','name+shop@example.tw']]
  ];
  for(const [field,invalid,valid] of cases) {
   for(const value of invalid) {
    field.value=value;
    field.dispatchEvent(new p.w.Event('blur'));
    assert.equal(field.classList.contains('is-invalid'),true,`${field.name}: ${value}`);
    assert.equal(field.classList.contains('is-valid'),false);
    assert.equal(field.getAttribute('aria-invalid'),'true');
    assert.equal(field.getAttribute('aria-describedby'),`${field.id}-feedback`);
   }
   for(const value of valid) {
    field.value=value;
    field.dispatchEvent(new p.w.Event('input'));
    assert.equal(field.classList.contains('is-valid'),true,`${field.name}: ${value}`);
    assert.equal(field.classList.contains('is-invalid'),false);
    assert.equal(field.getAttribute('aria-invalid'),'false');
    assert.equal(field.getAttribute('aria-describedby'),`${field.id}-valid-feedback`);
   }
  }
  phone.value=' 0912345678 ';
  phone.dispatchEvent(new p.w.Event('blur'));
  assert.equal(phone.value,'0912345678');
  assert.equal(phone.classList.contains('is-valid'),true);
 } finally {p.close();}
});

test('submit checks every field, focuses the first error and blocks invalid data before POST',async()=>{
 const p=await contactPage();
 try {
  assert.equal(p.form.noValidate,true,'custom feedback must run instead of browser submit bubbles');
  p.form.elements.name.value='   ';
  p.form.elements.phone.value='09123456789';
  p.form.elements.email.value='user@example';
  p.form.elements.message.value='   ';
  p.form.elements.consent.checked=false;
  assert.equal(p.submit(),false);
  assert.equal(p.form.querySelectorAll('.is-invalid').length,5);
  assert.equal(p.w.document.activeElement,p.form.elements.name);
  assert.equal(p.form.elements.requestId.value,'','invalid form must not start a request');
  assert.equal(p.button.disabled,false);
  assert.match(p.message.textContent,/請修正/);
  for(const [key,value] of Object.entries({name:'User',phone:'0912345678',email:'user@example.com',message:'Hello'})) {
   p.form.elements[key].value=value;
   p.form.elements[key].dispatchEvent(new p.w.Event('input'));
  }
  p.form.elements.consent.checked=true;
  p.form.elements.consent.dispatchEvent(new p.w.Event('change'));
  assert.equal(p.form.querySelectorAll('.is-valid').length,5);
  assert.equal(p.message.textContent,'');
  assert.equal(p.submit(),true);
  assert.equal(p.button.disabled,true);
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
