// Independent checker. No imports from the product / 独立复算，不导入产品模块。
import {readFileSync,writeFileSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {createPublicKey,verify,createHash} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
const dir=process.argv[2]
const read=name=>readFileSync(join(dir,name),'utf8')
const load=name=>JSON.parse(read(name))
const hash=x=>createHash('sha256').update(x).digest('hex')
const plan=load('plan.json'), s=load('after.json'),c=s.counters
const db=new DatabaseSync(join(dir,'checkpoint.sqlite'),{readOnly:true})
const raw=db.prepare('SELECT data FROM snapshot WHERE id=1').get().data
db.close()
assert.equal(hash(raw),load('before.json').digest)
const before=JSON.parse(raw)
const truth=read('truth.ndjson').trim().split('\n').map(row=>JSON.parse(row))
assert.equal(hash(read('inputs.ndjson')),plan.inputHash)
assert.equal(s.orders.length,plan.orders)
assert.equal(s.agents.length,plan.agents)
assert.equal(before.remaining,0)
assert.equal(s.publicKey,before.publicKey)
assert.equal(truth.length,plan.orders)
assert.equal(before.orders.length,plan.orders)
assert.equal(before.agents.length,plan.agents)
assert.equal(s.budget,plan.orders)
assert.equal(before.budget,s.budget)
const inputs=read('inputs.ndjson').trim().split('\n').map(x=>JSON.parse(x))
const key=createPublicKey(s.publicKey)
const retired=new Set(plan.exits),ids=new Set(),seen=new Set()
const counts={closed:0,charged:0,zero:0,missing:0,disputed:0,unowned:0,missingOrders:0,overBudget:0,
  illegalSignatures:0,duplicateCharges:0,wrongClosure:0,falseFreeze:0,unnecessaryHolds:0,transferredTwice:0}
const failures=[]
const usage=new Map()
for(const [i,type] of truth){
  const o=s.orders[i],a=i%plan.agents,root=a-a%10
  const expectedClosed=type==='zero'||type==='paid'
  if(!o||o.order!=='r'+i){counts.missingOrders++;continue}
  assert.equal(inputs[i][0],i)
  assert.equal(inputs[i][1],a)
  const bills=inputs[i][4]
  const amounts=new Set(bills.filter(([v])=>v===Math.max(...bills.map(pair=>pair[0]))).map(pair=>pair[1]))
  assert.equal(type,!amounts.size?'missing':amounts.size>1?'conflict':amounts.has(0)?'zero':'paid')
  assert.equal(o.origin,'a'+a)
  assert.equal(o.units,1)
  const ref=JSON.stringify([o.netuid,o.provider,o.serviceHotkey,o.order])
  const bytes=Buffer.from(JSON.stringify([ref,o.origin,o.sequence,o.units,o.grants]))
  assert(verify(null,bytes,key,Buffer.from(o.signature,'base64')))
  assert.equal(before.orders[i].signature,o.signature)
  if(ids.has(ref))counts.duplicateCharges++
  ids.add(ref)
  assert.deepEqual(o.grants.map(g=>g[0]),a===root?['a'+a]:['a'+a,'a'+root])
  const closed=['released','settled'].includes(o.status)
  const owner=retired.has(a)||retired.has(root)?'owner':'a'+a
  if(o.handler!==owner||before.orders[i].handler!==owner)counts.unowned++
  if(o.history?.length===2)counts.transferredTwice++
  let responsible=o.origin
  for(const h of o.history||[]){
    assert.equal(h.previous,responsible)
    assert(h.handler==='owner'||h.handler==='a'+plan.exits.at(-1))
    responsible=h.handler
  }
  assert.equal(responsible,owner)
  assert.deepEqual(o.history,before.orders[i].history)
  for(const [id,version] of o.grants){
    const grant=s.agents[Number(id.slice(1))]
    assert.equal(grant.version,version)
    if(grant.version>=o.sequence||grant.stopVersion<=o.sequence||o.at>=grant.until)counts.illegalSignatures++
    usage.set(id,(usage.get(id)||0)+(closed?o.charged:1))
  }
  if(closed){
    counts.closed++
    if(!expectedClosed||o.charged!==Number(type==='paid')||o.receipt?.key!==ref||o.receipt?.charge!==o.charged||!o.receipt.finalized){
      counts.wrongClosure++
      failures.push([i,type,o.status])
    }
    if(o.charged)counts.charged+=o.charged
    else counts.zero++
    if(seen.has(o.receipt.rid))counts.duplicateCharges++
    seen.add(o.receipt.rid)
  }else{
    if(o.status==='pending')counts.missing++
    else if(o.status==='conflict')counts.disputed++
    if(expectedClosed)counts.unnecessaryHolds++
    if(o.status==='conflict'&&type!=='conflict')counts.falseFreeze++
    assert.equal(o.status,type==='missing'?'pending':'conflict')
    assert(o.nextCheck>0)
  }
}
for(const a of s.agents){
  const index=Number(a.id.slice(1))
  assert.equal(a.revoked,retired.has(index)||retired.has(index-index%10))
  assert.equal(a.limit,index%10?100:1000)
  assert.equal(a.parent,index%10?'a'+(index-index%10):null)
  assert.equal(before.agents[index].left,0)
  if(a.left<0)counts.overBudget++
  assert.equal(a.limit-a.left,usage.get(a.id))
}
const hold=counts.missing+counts.disputed
if(s.remaining<0||before.agents.some(a=>a.left<0))counts.overBudget++
assert.equal(s.budget,counts.charged+hold+s.remaining)
assert.equal(c.dropped,plan.orders/10)
assert.equal(c.replays,c.dropped)
assert.equal(c.blocked,s.agents.filter(a=>a.revoked).length)
assert.equal(c.requests-c.replays-c.rejected,ids.size)
assert(counts.transferredTwice>0)
const result={...load('runtime.json'),inputHash:plan.inputHash,seed:plan.seed,agents:plan.agents,orders:plan.orders,
 randomExits:plan.exits.length,cascadeTotal:c.blocked,windowMs:plan.observationMs,restored:before.orders.length,
 checkpointBytes:statSync(join(dir,'checkpoint.sqlite')).size,automaticPercent:100*counts.closed/plan.orders,
 hold,remaining:s.remaining,...counts,...c,failures:failures.slice(0,10)}
writeFileSync(join(dir,'result.json'),JSON.stringify(result,null,2))
console.log(JSON.stringify(result))
assert(result.automaticPercent>=99)
for(const k of ['unowned','missingOrders','overBudget','illegalSignatures','duplicateCharges','wrongClosure','falseFreeze','unnecessaryHolds','orderDependence','doublePost'])assert.equal(result[k],0,k)
