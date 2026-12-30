// DSH runtime smoke test. Only the two in-memory table instances are writable.
import {registerHooks,createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {harness,model,storage} from './product-host.mjs'
const sdk=createRequire(process.argv[2])
const peers=new Map(['zod','@deepseek-ai/dsh-storage-domain'].map(name=>[name,pathToFileURL(sdk.resolve(name)).href]))
registerHooks({resolve(name,ctx,next){
 if(peers.has(name))return {shortCircuit:true,url:peers.get(name)}
 return next(name,ctx)
}})
const entry=process.argv[3]||new URL('../src/plugin-entry.js',import.meta.url)
const plugin=await import(typeof entry==='string'?pathToFileURL(entry):entry)
const env=await harness()
await env.close()
const domains=new Map(),names=[]
let service,route,dispose
const ctx={...env.ctx,
 storageDomain:{open(spec){
  const name=spec.name
  names.push(name)
  const db=storage()
  domains.set(name,db)
  return {...db.domain,close:async()=>{}}
 }},
 on(){},effect(cb){dispose=cb()},provide(name,x){service=x},
 inject(keys,cb){cb({effect:f=>f(),webServer:{register(x){route=x}}})},
 logger:{warn:console.warn}
}
await plugin.apply(ctx)
const {hostApi,adapter}=await service.ready
assert.deepEqual(names,['dsh_prompt_rules','dsh_prompt_rules_diag'])
assert.equal(route.auth,'required')
const {state,modes}=await hostApi.dispatch('load')
assert.deepEqual(state,model.fresh())
assert.deepEqual(modes.map(x=>x.id),['ptc','chat','standard'])
assert.equal(env.sections.size,0)
state.rules.push({id:1,uid:'sample',n:'说明',t:'纯文本 {{raw}}',p:0,on:true,w:['w1'],g:3})
await hostApi.dispatch('save',{state,revision:0})
await adapter.recheckAll()
assert.equal(env.sections.size,1)
assert.equal([...env.sections][0].text(),'【高优先级】说明\n纯文本 {{raw}}')
assert.equal([...env.sections][0].interpolate,false)
env.ctx.workspaceRegistry.current='w2'
assert.equal([...env.sections][0].text(),'')
await dispose()
assert.equal(env.sections.size,0)
console.log('DSH SDK entry, web route, storage, live agent, workspace and teardown passed')
