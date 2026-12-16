import test from 'node:test'
import assert from 'node:assert/strict'
import {replay} from '../app/replay.js'
import {reconcileSet,identity,followUp} from '../app/obligations.js'
import {readFileSync} from 'node:fs'
test('V16 · 浏览器负载 / live replay has exact failure mix',()=>{
  const r=replay(100)
  assert.deepEqual([r.closed,r.failures,r.dropped,r.exits,r.missing,r.disputed],[9930,0,1000,30,50,20])
  assert.deepEqual(r,replay(100))
  assert.throws(()=>replay(0))
})
test('V16 · 独立修订集 / held-out revisions, conflicts and reordered evidence',()=>{
  for(let i=1;i<=1000;i++){
    const order={order:'o'+i,units:100,origin:'A',handler:'owner',status:'pending'}
    const r={key:identity(order),charge:i%101,revision:3,rid:'r'+i,finalized:true}
    const bills=[r,{...r,revision:1,charge:88},r]
    if(i%5===0)bills.push({...r,charge:(r.charge+1)%101})
    if(i%7===0)bills.length=0
    for(const items of [bills,bills.toReversed()]){
      const o={...order}
      let released=0
      const result=reconcileSet(o,items,1,(_,v)=>released+=v)
      assert.equal(result,i%7===0?'WAIT':i%5===0?'conflict':r.charge?'settled':'released')
      assert.equal(released,i%7===0||i%5===0?0:100-r.charge)
    }
  }
})
test('V16 · 服务中断和延迟 / retry outages without another purchase',()=>{
  const o={order:'1',units:10,status:'pending',readyAt:1,nextCheck:1,handler:'owner'}
  const s={orders:[o],agents:[],events:[]}
  let refunds=0
  const adjust=(_,v)=>refunds+=v
  followUp(s,2,adjust,()=>{throw Error('offline')})
  assert.equal(o.status,'pending')
  assert.equal(followUp(s,5,adjust),false)
  followUp(s,3000,adjust)
  assert.equal(o.status,'settled')
  assert.equal(refunds,0)
  assert.equal(followUp(s,5000,adjust),false)
})
test('V16 · 同输入复核 / identical inputs for SDK, projection, SQL and core',()=>{
  for(const {comparison:a,result:d} of JSON.parse(readFileSync('evidence/scale.json'))){
    assert.equal(a.sha256,d.inputHash)
    assert.equal(a.A.verified,d.orders)
    assert.equal(a.B.prepared,d.orders)
    assert.equal(a.B.nativeTool,null)
    assert.equal(a.B.offlineFieldProjection.conflict,d.disputed)
    assert.equal(a.C.checked,d.orders)
    assert.equal(a.C.errors,0)
    assert.equal(d.closed+d.missing+d.disputed,d.orders)
    assert.equal(d.restored,d.orders)
    assert.equal(d.randomExits,d.agents*0.3)
    assert.equal(d.dropped,d.orders*0.1)
    assert(d.automaticPercent>=99)
    for(const k of ['wrongClosure','doublePost','unowned','overBudget','illegalSignatures','duplicateCharges','missingOrders','orderDependence'])assert.equal(d[k],0,k)
  }
})

import {DatabaseSync} from 'node:sqlite'
import {localStore} from '../app/local.js'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
test('V16 · 到期脱敏归档并续查 / expired workspaces retain and finish delayed bills',()=>{
  const path=join(mkdtempSync(join(tmpdir(),'ge16-')),'history.sqlite')
  const store=localStore(path)
  const now=Date.now()
  const state={agents:[{id:'x',name:'x',secret:'dummy',left:0,until:now+1}],events:[],orders:[
    {order:'1',origin:'x',handler:'x',units:5,status:'pending',readyAt:now+9999,nextCheck:now+1}]}
  store.create('owner:fixture',JSON.stringify(state),now+1)
  store.tick(now+20)
  const db=new DatabaseSync(path)
  const archived=()=>JSON.parse(db.prepare('SELECT data FROM history').get().data)
  assert.equal(archived().orders[0].handler,'owner')
  assert.equal(archived().agents[0].secret,undefined)
  store.tick(now+12000)
  assert.equal(archived().orders[0].status,'settled')
  db.close()
  store.close()
})

import {verify} from './verify-export.mjs'
import {exit} from '../app/exit.js'
import {race} from '../app/race.js'
test('V16 · 复核三档导出及错误计数 / reject manipulated browser results',()=>{
  for(const n of [100,500,1000]){
    const report={...exit(null,'init'),simulation:true,sender:'proof',reviewer:'proof',race:race('proof','proof'),browserSimulation:replay(n)}
    verify(report)
    report.browserSimulation.closed++
    assert.throws(()=>verify(report))
  }
})

import {services} from '../app/services.js'
import {book,authorize,delegate} from '../app/authority.js'
import {reconcileWindow} from '../app/reconciliation.js'

test('跨服务键仍是原始四元组 / canonical order keys retain every field and escape',()=>{
  for(const service of [...services, {provider:'Legacy'}, {...services[0],provider:'Other'},
      {...services[1],serviceHotkey:services[2].serviceHotkey}]) {
    for(const order of ['same','a"b','a\\b','逾期\n回执',null,undefined,42]){
      const o={...service,order}
      assert.equal(identity(o),JSON.stringify([o.netuid,o.provider,o.serviceHotkey,order]))
    }
  }
  const o={...services[0],order:'same',units:7,status:'pending'}
  const r={key:identity({...o,...services[1]}),rid:'r',revision:1,charge:0,finalized:true}
  assert.equal(reconcileSet(o,[r],10,(_,delta)=>assert.equal(delta,0)),'conflict')
  assert.equal(o.nextCheck,2010)
})

test('日志倒序、保留历史、重查不重扣 / batch checks keep reverse audit order and old events',()=>{
  const size=4096, prior={at:1,event:'CREATE'}, agent={id:'a',name:'Atlas'}
  const s={agents:[agent],events:[prior],orders:Array.from({length:size},(_,i)=>({
    ...services[i%3],order:'x'+i,units:7,handler:i%2?'owner':agent.id,status:'pending',readyAt:2
  }))}
  let posts=0
  assert.equal(followUp(s,3,(_,delta)=>{assert.equal(delta,0);posts++}),true)
  assert.equal(posts,size)
  assert.equal(s.events.length,size+1)
  for(const [i,o] of s.orders.entries()){
    assert.deepEqual(s.events[size-i-1],{at:3,agent:i%2?'企业':'Atlas',event:'settled',order:o.order,...services[i%3]})
    assert.equal(o.receipt.key,identity(o))
    assert.equal(o.evidence.length,1)
    assert(!('nextCheck' in o))
  }
  assert.strictEqual(s.events.at(-1),prior)
  assert.equal(followUp(s,4,()=>assert.fail()),false)
})

test('跨单回执冲突和错误金额仍保留预留 / window and single receipt checks agree',()=>{
  const orders=[{key:'a',limit:7},{key:'b',limit:7}]
  const window=reconcileWindow(orders,key=>({key,rid:'shared',charge:2,finalized:true}),4)
  assert(window.every(r=>r.status==='conflict' && r.hold===7 && !r.charge))
  for(const charge of [-1,8,2.1,'0',null,Number.MAX_SAFE_INTEGER+1]){
    const o={...services[0],order:'a',units:7,status:'pending'}
    const r={key:identity(o),rid:'r',charge,revision:1,finalized:true}
    assert.equal(reconcileSet(o,[r],10,(_,delta)=>assert.equal(delta,0)),'conflict')
    assert.equal(reconcileWindow([{key:r.key,limit:7}],()=>r)[0].status,'conflict')
  }
})

test('重启后首次查单与新增预留共用索引 / restored and new orders share the lazy index',()=>{
  const s={budget:12,agents:[],orders:[],expires:200}
  const b=book(s)
  delegate(b,{id:'A',name:'Atlas',limit:12,until:100},1)
  assert.equal(authorize(b,'A',services[0],'same',4,2),'ALLOW')
  const restored=book(structuredClone(s))
  assert.equal(authorize(restored,'A',services[0],'same',4,3),'REPLAY')
  assert.equal(authorize(restored,'A',services[1],'same',4,3),'ALLOW')
  assert.equal(authorize(restored,'A',services[1],'same',4,4),'REPLAY')
  assert.equal(restored.s.remaining,4)
  assert.equal(restored.orders.size,2)
})
