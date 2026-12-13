import test from 'node:test'
import assert from 'node:assert/strict'
import {api} from '../app/api.js'
import {localStore} from '../app/local.js'
import {cluster} from '../app/cluster.js'

async function harness(t){
  const db=localStore(':memory:')
  t.after(()=>db.close())
  const call=(path,headers={},body)=>api(new Request('https://test/api/'+path,{headers:{...headers,'content-type':'application/json'},method:body?'POST':'GET',body:JSON.stringify(body)}),db)
  const cookie=(await call('workspace')).headers.get('set-cookie').split(';')[0]
  const owner=async body=>(await call('workspace',{cookie},body)).json()
  const child=async (key,name,units,options={})=>(await call('delegate',{'X-Agent-Key':key},{name,units,...options})).json()
  const buy=async (key,order,units=1,netuid=34)=>(await call('gateway',{'X-Agent-Key':key},{order,units,netuid})).json()
  const root=(name,units,options={})=>owner({action:'create',name,units,...options})
  return {owner,root,buy,child,db,cookie}
}

test('V15 · 子级受限、共享预算、并发预留 / scoped hierarchy and last credit',async t=>{
  const {owner,root,buy,child}=await harness(t)
  await owner({action:'budget',units:11})
  const a=await root('A',10,{scope:34})
  const x=await child(a.secret,'X',10)
  const y=await child(x.secret,'Y',10)
  const c=await root('C',10)
  assert.equal((await child(x.secret,'bad',11)).error,'INVALID_GRANT')
  assert.equal((await child(a.secret,'other',2,{scope:51})).error,'INVALID_GRANT')
  assert.equal((await buy(y.secret,'other',1,51)).decision,'DENY_SCOPE')
  assert.equal((await buy(a.secret,'first',9)).decision,'ALLOW')
  const attempts=[x,y].map((u,i)=>()=>buy(u.secret,'last'+i))
  const results=await Promise.all(attempts.map(fn=>fn()))
  for(const i of [0,1])if(results[i].error==='RETRY')results[i]=await attempts[i]()
  assert.deepEqual(results.map(r=>r.decision).sort(),['ALLOW','DENY_LIMIT'])
  assert.equal((await buy(c.secret,'independent')).decision,'ALLOW')
  assert.equal((await buy(c.secret,'over')).decision,'DENY_LIMIT')
  assert.equal((await owner()).remaining,0)
  const stopped=await owner({action:'revoke',agent:a.agents[0].id})
  assert.deepEqual(stopped.agents.map(v=>v.revoked),[true,true,true,false])
  assert.equal((await buy(y.secret,'late')).decision,'DENY_REVOKED')
  const order=stopped.orders.find(o=>o.order.startsWith('last'))
  const body={order:order.order,netuid:34,agent:'owner'}
  const id=(await owner({...body,action:'receipt',charged:0})).orders.find(o=>o.order===order.order).receipt.id
  const closed=await owner({...body,action:'released',receipt:id})
  assert.equal(closed.remaining,1)
  assert.equal(closed.agents[0].left,1)
  assert.equal((await buy(c.secret,'reuse')).decision,'ALLOW')
})
test('V15 · 12 身份、100 笔、二次退出 / replacement and second handover',async t=>{
  const {owner,root,buy,child}=await harness(t)
  const group=await owner({action:'batch',name:'group',units:100,count:12})
  for(let i=0;i<100;i++) assert.equal((await buy(group.issued[i%12].secret,'x'+i)).decision,'ALLOW')
  const stopped=await owner({action:'retire',ids:group.agents.map(a=>a.id)})
  assert(stopped.orders.every(o=>o.handler==='owner'))
  const b=await root('group-1',1,{role:'review'})
  const id=b.agents.at(-1).id
  assert.equal((await buy(b.secret,'invalid')).decision,'DENY_SCOPE')
  assert.equal((await child(b.secret,'no',1)).error,'INVALID_GRANT')
  for(let i=0;i<100;i++) await owner({action:'transfer',order:'x'+i,netuid:34,agent:id})
  const held=await owner()
  assert.equal(held.orders.length,100)
  assert(held.orders.every(o=>o.handler===id))
  const again=await owner({action:'pause',agent:id})
  assert(again.orders.every(o=>o.handler==='owner'&&o.history.length===3))
  assert.equal(again.agents.length,13)
  assert(!JSON.stringify(again).includes(b.secret))
})
test('V15 · 撤权竞争、自动继任 / race against revocation and successor failure',async t=>{
  const {owner,root,buy,child}=await harness(t)
  const a=await root('A',20)
  const x=await child(a.secret,'X',10)
  const b=await root('B',1,{role:'review'})
  await owner({action:'successor',agent:b.agents.at(-1).id})
  await buy(x.secret,'open')
  const stop=()=>owner({action:'revoke',agent:a.agents[0].id})
  const [r]=await Promise.all([stop(),buy(x.secret,'racing')])
  if(r.error==='RETRY')await stop()
  const state=await owner()
  assert(state.agents[1].revoked)
  assert(state.orders.every(o=>o.handler===b.agents.at(-1).id&&o.sequence<state.agents[0].stopVersion))
  assert.equal((await buy(x.secret,'late')).decision,'DENY_REVOKED')
  const after=await owner({action:'revoke',agent:b.agents.at(-1).id})
  assert(after.orders.every(o=>o.handler==='owner'))
})
test('V15 · 演练重放 / independent branch and two transfers',()=>{
  const s=cluster()
  assert.deepEqual(s.decisions,['ALLOW','ALLOW','DENY_LIMIT','DENY_REVOKED','DENY_SCOPE','ALLOW'])
  assert.equal(s.remaining,0)
  assert.equal(s.stopped.length,4)
  assert(s.orders.every(o=>o.status==='settled'))
  assert.deepEqual(s.orders[0].history.map(h=>h.handler),['B','owner'])
})

import {verify} from './verify-export.mjs'
import {exit} from '../app/exit.js'
import {race} from '../app/race.js'
test('V15 · 集群篡改 / reject changed ownership in cluster exports',()=>{
 const report={...exit(null,'init'),simulation:true,cluster:cluster(),sender:'proof',reviewer:'proof',race:race('proof','proof')}
 verify(report)
 report.cluster.orders[1].handler='A'
 assert.throws(()=>verify(report))
})
