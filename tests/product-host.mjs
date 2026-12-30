import {Library} from '../src/product/library.js'
import {PromptRulesAdapter} from '../src/adaptation/adapter.js'
import {PERSONA_MODULE} from '../src/adaptation/eligibility.js'
import {createModel} from '../src/product/model.js'
export const model=createModel()
export function storage(initial=null){
  const data=new Map()
  if(initial)data.set('current',structuredClone(initial))
  const table={get:key=>data.get(key),put:(key,x)=>data.set(key,structuredClone(x))}
  return {
    domain:{table:()=>table},
    async read(){return structuredClone(data.get('current'))},
    async write(s,{expectedRevision}){
      if(this.fail)throw Error('write failed')
      if((data.get('current')?.revision??null)!==expectedRevision)throw Error('revision')
      table.put('current',s)
    },async close(){}
  }
}
export async function harness(store=storage(),logs=storage()){
  const sections=new Set(),agent={id:'live',session:{id:'session'},ctx:{systemPrompt:{section(x){sections.add(x);return ()=>sections.delete(x)}}}}
  const binding={id:'ptc',modules:[{moduleName:PERSONA_MODULE}]}
  const ids=['ptc','chat','standard','minimal','other']
  const ctx={
    agents:{list:()=>[agent]},
    agentPresets:{
      defaultId:'ptc', list:()=>ids.map(id=>({id})),
      compositionInventory:()=>ids.map(id=>({id,rows:[{enabled:true,moduleName:PERSONA_MODULE}]})),
      composedPreset:()=>binding.id,inspectCompositions:()=>[binding],
      acquireScope:async key=>({key,dispose(){}})
    },
    systemPrompt:{assemble:async({scope})=>({sections:[{name:'deployment:persona-prefix',text:'Native',order:5,complete:scope==='chat'}]})},
    workspaceRegistry:{
      current:'w1',list:()=>[{id:'w1',title:'工作区甲'},{id:'w2',title:'工作区乙'}],
      get(id){return this.list().find(x=>x.id===id)},
      resolveBySession(s){return s==='session'?this.get(this.current):null}
    }
  }
  const lib=new Library(store,logs,ctx)
  const adapter=lib.adapter=new PromptRulesAdapter({...ctx,repository:lib,rulesEngine:lib})
  await adapter.start()
  return {lib,adapter,ctx,binding,sections,store,logs,async close(){await adapter.close();await lib.close()}}
}
