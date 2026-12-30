import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {harness,model,storage} from './product-host.mjs'
import {importState} from '../src/product/library.js'
const rule=(id,props={})=>({id,uid:'test-'+id,n:'规则'+id,t:'正文'+id,g:3,on:true,w:0,p:1,...props})
async function start(t,...opts){
 const h=await harness(...opts)
 t.after(()=>h.close())
 return h
}
test('0.4 clean boot and restart never fetch the old storage domain',async t=>{
 const h=await start(t)
 assert.deepEqual(h.lib.getState(),model.fresh())
 const data=await h.lib.dispatch('load')
 assert.deepEqual(data.modes.map(x=>x.id),['ptc','chat','standard'])
 assert.deepEqual(data.modes.map(x=>x.eligible),[true,false,true])
 assert.equal(data.defaultId,'ptc')
 assert.equal(h.sections.size,0)
 assert.deepEqual(data.notes,[])
 const again=await start(t,h.store,h.logs)
 assert.deepEqual(again.lib.getState(),model.fresh())
 assert.equal(again.sections.size,0)
 assert.equal(again.lib.status().hasBackup,false)
})
test('v1 input is migrated once with a recoverable copy, raw storage backup can be imported separately',async t=>{
 const before=JSON.parse(readFileSync(new URL('./fixtures/example-v1.json',import.meta.url),'utf8'))
 const raw={unit:{name:'dsh_prompt_rules'},tables:{state:{current:before}}}
 const state=importState(raw)
 assert.equal(state.rules.length,1)
 const sample=before.custom.rules[0]
 assert.equal(state.rules[0].t,'适用任务：'+sample.appliesTo+'\n'+sample.text)
 const store=storage(before),h=await start(t,store)
 assert.equal(h.lib.getState().schemaVersion,2)
 assert.equal(h.lib.getState().revision,before.revision+1)
 assert.deepEqual((await h.lib.dispatch('backup')).state.rules,state.rules)
 const opened=await start(t,store)
 assert.deepEqual(opened.lib.getState(),h.lib.getState())
 assert.equal(store.domain.table('state').get('beforeRestore').schemaVersion,1)
})
test('group switch, inheritance, explicit global, unknown workspace and exact dedup',()=>{
 const s=model.fresh()
 s.groups.unshift({id:1,n:'甲',w:['w1'],on:true})
 const r=[rule(1),rule(2,{p:0}),rule(3,{g:1,w:-1}),rule(4,{g:1,p:0,t:'正文2'}),rule(5,{w:['gone']}),rule(6,{on:false})]
 const list=ws=>model.compose(s.groups,r,ws).added.map(x=>x.id)
 assert.deepEqual(list('w1'),[4,3,1])
 assert.deepEqual(list(null),[4,1])
 s.groups[0].on=false
 assert.deepEqual(list('w1'),[2,1]);assert.equal(r[2].on,true)
 assert.equal(model.compose(s.groups,r,'w1','chat').content,'')
 assert.equal(model.compose(s.groups,r,'w1','ptc',false).content,'')
})
test('one live section switches at render time and no section after reset',async t=>{
 const h=await start(t),state=h.lib.getState()
 state.rules.push(rule(1,{w:['w2']}),rule(2))
 await h.lib.dispatch('save',{state,revision:0})
 await h.adapter.recheckAll()
 const current=()=>[...h.sections].map(x=>x.text()).join('')
 assert.equal(h.sections.size,1)
 assert.equal(current(),model.compose(state.groups,state.rules,'w1').content)
 h.ctx.workspaceRegistry.current='w2'
 assert.equal(current(),model.compose(state.groups,state.rules,'w2').content)
 assert.equal(h.lib.status().last.added.length,2)
 h.binding.id='chat'
 assert.equal(current(),'')
 await h.adapter.recheckAll()
 assert.equal(h.sections.size,0)
 h.binding.id='ptc'
 await h.lib.dispatch('save',{state:model.fresh(),revision:1})
 await h.adapter.recheckAll();assert.equal(h.sections.size,0)
})
test('a new draft is durable and cannot register a prompt',async t=>{
 const h=await start(t),s=h.lib.getState()
 s.rules.push(rule(1,{fresh:true,n:'',t:''}))
 s.drafts=[[1,{base:'{}',edits:{n:'测试',t:'草稿',w:0,p:1}}]]
 await h.lib.dispatch('save',{state:s,revision:0})
 await h.adapter.recheckAll()
 assert.equal(h.sections.size,0)
 assert.deepEqual((await h.store.read()).drafts,s.drafts)
})
test('stale and concurrent edits fail closed without replacing active state',async t=>{
 const {lib}=await start(t),s=lib.getState()
 s.rules.push(rule(1))
 await lib.dispatch('save',{state:s,revision:0,client:'a',lock:1})
 s.rules[0].n='替换'
 const conflict={code:'PROMPT_RULES_REVISION_CONFLICT'}
 await assert.rejects(lib.dispatch('save',{state:s,revision:1,client:'b'}),conflict)
 await assert.rejects(lib.dispatch('save',{state:s,revision:0,client:'a'}),conflict)
 assert.notEqual(lib.getState().rules[0].n,s.rules[0].n)
 await lib.dispatch('lease',{client:'a',lock:null})
 await lib.dispatch('save',{state:s,revision:1,client:'b',restore:true})
 assert.equal((await lib.dispatch('backup')).state.rules[0].n,'规则1')
})
test('history accepts 30 ordinary versions plus pinned copies and rejects the 31st',()=>{
 const s=model.fresh()
 s.histID=33
 s.history=Array.from({length:32},(_,id)=>({id,label:'修改',at:1,time:'10',day:'1',pin:id<2,rs:[rule(1)]}))
 model.validate(s)
 s.history[1].pin=false
 assert.throws(()=>model.validate(s))
})
test('bad imports never commit or change the current revision',async t=>{
 const h=await start(t)
 for(const invalid of [{schemaVersion:99},{rules:[rule(1),rule(1)]},{rules:[rule(1,{w:[]})]},{groups:[]},{rules:[rule(1,{g:4})]},{rules:[rule(1,{w:-1})]},{rules:[rule(1,{p:4})]}]){
  await assert.rejects(h.lib.dispatch('save',{state:{...model.fresh(),...invalid},revision:0}),{code:'PROMPT_RULES_VALIDATION'})
 }
 assert.deepEqual(await h.store.read(),model.fresh())
})
test('restore rolls log changes back on write failure, logs have no rule bodies',async t=>{
 const h=await start(t),s=model.fresh()
 s.rules.push(rule(1))
 h.store.fail=true
 await assert.rejects(h.lib.dispatch('save',{state:s,revision:0,restore:true,notes:[{t:'test',msg:'private',at:'1',count:1}]}))
 await h.lib.queue
 assert.deepEqual(h.lib.getState(),model.fresh())
 assert.doesNotMatch(JSON.stringify(h.lib.records),/正文|private/)
 assert.equal(h.lib.records[0].t,'恢复失败')
 await h.lib.dispatch('clearLog');assert.deepEqual(h.lib.records,[])
})
test('0.4 shipped client contains the shared composition implementation and no design demos',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8').replaceAll('\r','')
 const client=read('client.js')
 for(const file of ['ui.js','model.js'])assert.ok(client.includes(read('src/product/'+file).replace('export function ','function ')))
 assert.doesNotMatch(client,/旧版笔记|示例文件|openai\.setWidgetState|testScene|Token 预算|极简模式/)
 assert.equal(JSON.parse(read('package.json')).version,model.fresh().pluginVersion)
})
