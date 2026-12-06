import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {stripTypeScriptTypes} from 'node:module';
import {readFile} from 'node:fs/promises';
const source=stripTypeScriptTypes((await readFile(new URL('../supabase/functions/quote/index.ts',import.meta.url),'utf8')).replace(/^import[^\n]+\n/,''));
function handler({authenticated=true}={}){
 let run,called;
 const scope={Request,Response,Headers,Deno:{env:{get:key=>({ALLOWED_ORIGINS:'https://shop.example',SUPABASE_URL:'https://project.supabase.co',SUPABASE_ANON_KEY:'public-key'}[key])},serve:fn=>{run=fn;}},createClient:()=>({auth:{getUser:async()=>authenticated?{data:{user:{id:'verified-user'}}}:{data:{user:null},error:{message:'invalid'}}},rpc:async(name,args)=>{called={name,args};return {data:{total:3880,payment_enabled:false}};}})};
 vm.runInNewContext(source,scope);
 return {run,called:()=>called};
}
test('Edge quote authenticates, scopes to verified identity, ignores forged totals and rejects oversized requests',async()=>{
 const edge=handler();
 assert.equal((await edge.run(new Request('https://edge.test',{method:'POST'}))).status,401);
 assert.equal((await edge.run(new Request('https://edge.test',{method:'POST',headers:{origin:'https://evil.example',authorization:'Bearer token'}}))).status,403);
 const response=await edge.run(new Request('https://edge.test',{method:'POST',headers:{origin:'https://shop.example',authorization:'Bearer token'},body:JSON.stringify({total:1,user_id:'victim'})}));
 assert.equal(response.status,200);assert.equal((await response.json()).total,3880);
 assert.equal(edge.called().args.expected_user,'verified-user');
 assert.equal(response.headers.get('Cache-Control'),'no-store');
 assert.equal(response.headers.get('Access-Control-Allow-Origin'),'https://shop.example');
 assert.equal((await handler({authenticated:false}).run(new Request('https://edge.test',{method:'POST',headers:{authorization:'Bearer forged'}}))).status,401);
 assert.equal((await edge.run(new Request('https://edge.test',{method:'POST',headers:{authorization:'Bearer token'},body:'a'.repeat(129)}))).status,413);
});
