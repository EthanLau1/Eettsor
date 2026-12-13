import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {exit} from '../app/exit.js'
import {race} from '../app/race.js'
import {verify} from './verify-export.mjs'
import {identity,reconcile} from '../app/obligations.js'
import {reconcileWindow} from '../app/reconciliation.js'
import {api} from '../app/api.js'
import {localStore} from '../app/local.js'

test('V14 · 顺序无关 / both orders disputed in either order',()=>{
  const orders=[{key:'x'},{key:'y'}]
  for(const y of [null,0,700]){
    const lookup=key=>key==='y'&&y===null?null:{key,rid:key,finalized:true,charge:key==='x'?1200:y}
    const a=reconcileWindow(orders,lookup,1200)
    assert.deepEqual(reconcileWindow(orders.toReversed(),lookup,1200).reverse(),a)
    if(y===700)assert(a.every(o=>o.status==='conflict'&&o.hold===2000))
  }
})
test('V14 · 自动接管、独立授额、冻结恢复 / handover, allowance, freeze and recovery',()=>{
  let s=exit(exit(null,'init'),'auto')
  assert.deepEqual([s.handler,s.charged,s.hold,s.allowanceB],['B',1200,2000,0])
  s=['buy','grant','buy','conflict','buy'].reduce(exit,s)
  assert.equal(s.allowanceB,400)
  assert.match(s.events.at(-1),/冻结/)
  s=['zero','buy'].reduce(exit,s)
  assert.deepEqual([s.allowanceB,s.charged,s.hold],[300,1400,0])
  const report={...s,simulation:true,sender:'proof',reviewer:'proof',race:race('proof','proof')}
  verify(report)
  report.purchases[0].charge++
  assert.throws(()=>verify(report))
})
test('V14 · 修订与退款 / duplicate, stale, contested and refund',()=>{
  const o={order:'one',units:8,status:'pending'}
  let credit=0
  const run=(revision,charge)=>reconcile(o,{key:identity(o),rid:'a',revision,charge,finalized:true},1,(_,v)=>credit+=v)
  assert.equal(run(2,5),'settled')
  assert.equal(run(2,5),'DUPLICATE')
  assert.equal(run(1,1),'STALE')
  assert.equal(run(2,6),'conflict')
  assert.equal(credit,0)
  assert.equal(run(3,0),'released')
  assert.equal(credit,8)
})
test('V14 · SQLite 重启、超时和历史 / restart, expiry and full audit trail',async t=>{
  const dbPath=join(mkdtempSync(join(tmpdir(),'ge14-')),'test.db')
  let db=localStore(dbPath)
  t.after(()=>db.close())
  const send=(path,headers={},body)=>api(new Request('https://test/api/'+path,{headers:{...headers,'content-type':'application/json'},method:body?'POST':'GET',body:JSON.stringify(body)}),db)
  const cookie=(await send('workspace')).headers.get('set-cookie').split(';')[0]
  const {secret}=await (await send('workspace',{cookie},{action:'create',units:200,name:'unit',automatic:true,lifetime:30})).json()
  for(let i=0;i<101;i++){
    const result=await (await send('gateway',{'X-Agent-Key':secret},{order:'o'+i,units:1})).json()
    assert.equal(result.decision,'ALLOW')
  }
  const before=await (await send('workspace',{cookie})).json()
  db.close()
  db=localStore(dbPath)
  assert.deepEqual(await (await send('workspace',{cookie})).json(),before)
  db.tick(Date.now()+31000)
  const after=await (await send('workspace',{cookie})).json()
  assert.equal(after.events.at(-1).event,'CREATE')
  assert.equal(after.orders.length,101)
  assert(after.orders.every(o=>o.status==='settled'&&o.handler==='owner'&&o.history.length===1))
  assert.equal(after.agents[0].left,99)
  assert(!JSON.stringify(after).includes(secret))
})
