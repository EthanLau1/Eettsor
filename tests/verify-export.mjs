// Independent consistency check for this edition's public, deterministic fixtures.
// A consistent snapshot is not proof of the identity of its issuer or a real bill.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const outcomes = {
  pending: [null, null, 0, 4000, false],
  lookup: [1200, null, 1200, 2000, false],
  zero: [1200, 0, 1200, 0, false],
  conflict: [1200, 700, 0, 4000, true]
}
export function verify(s) {
  assert.equal(s.simulation,true)
  assert(Object.hasOwn(outcomes,s.branch))
  const [x,y,base,h,f] = outcomes[s.branch]
  let available=0, granted=false, frozen=false, count=0, handler='A', branch='pending', attempts=0
  assert.equal(s.actions[0],'init')
  assert.equal(s.events.length,s.actions.length)
  for(const op of s.actions.slice(1)){
    if (op==='revoke') {assert.equal(handler,'A'); handler='企业';continue}
    assert.notEqual(handler,'A')
    if(op==='accept') handler='B'
    else if(op==='decline') handler='企业'
    else if(op==='probe') attempts++
    else if(op==='grant') {assert(!granted&&!frozen&&handler==='B');granted=true;available=500}
    else if(op==='buy') {
      if(!frozen && available>=100) {
        const key='B-'+(++count)
        assert.deepEqual(s.purchases[count-1],{key,rid:'sim-'+key,charge:100,finalized:true})
        available-=100
      }
    } else if(['zero','conflict','lookup'].includes(op)){
      if(op!=='lookup'||branch==='pending') branch=op
      frozen=branch==='conflict'
    } else assert.equal(op,'collude')
  }
  assert.deepEqual([s.handler,s.branch,s.attempts,!!s.granted,s.purchases.length,s.revoked],[handler,branch,attempts,granted,count,handler!=='A'])
  const c=base+count*100
  assert.deepEqual([s.unit,s.total,s.delta,s.charged,s.hold,s.available,s.frozen],['microUSD',1000000,1200,c,h,1000000-c-h,f])
  assert.deepEqual([s.allowanceB,s.signed,s.signedAfter],[available,2,0])
  if(s.revoked) { assert.equal(s.cutoff,2); assert(['企业','B'].includes(s.handler)) }
  else { assert.equal(s.handler,'A'); assert.equal(s.branch,'pending') }
  assert.equal(s.orders.length,2)
  for(const [i,amount] of [x,y].entries()) {
    const o=s.orders[i], id='XY'[i], key='gx-'+id
    const status=amount===null?(s.branch==='pending'?'pending':'unknown'):f?'conflict':'settled'
    assert.deepEqual([o.id,o.seq,o.origin,o.key,o.status],[id,i+1,'A',key,status])
    assert.deepEqual(o.receipt,amount===null?null:{key,rid:i?'sim-9':'sim-7',charge:amount,finalized:true})
    assert.deepEqual([o.charge,o.hold],status==='settled'?[amount,0]:[0,2000])
  }
  if(s.browserSimulation){
    const {n,seed,count,dropped,exits,stopped,closed,missing,disputed,failures}=s.browserSimulation
    assert([100,500,1000].includes(n))
    assert.deepEqual([seed,count,dropped,exits,stopped,closed,missing,disputed,failures],
      [161213,n*100,n*10,n*3/10,{100:54,500:238,1000:508}[n],n*993/10,n/2,n/5,0])
  }
  if(s.cluster){
    const {decisions,orders,stopped,agents,remaining}=s.cluster
    assert.deepEqual(stopped,['A','A1','A2','A11'])
    assert.deepEqual(decisions,['ALLOW','ALLOW','DENY_LIMIT','DENY_REVOKED','DENY_SCOPE','ALLOW'])
    assert.equal(remaining,0)
    assert.deepEqual(agents.map(a=>[a.id,a.parent,a.left,a.revoked]),[
      ['A',null,0,true],['A1','A',2,true],['A2','A',4,true],['A11','A1',0,true],
      ['B',null,1,true],['C',null,0,false]])
    assert.deepEqual(orders.map(o=>[o.order,o.origin,o.handler,o.charged,o.status]),[
      ['one','A11','owner',6,'settled'],['two','A2','owner',4,'settled'],['independent','C','C',2,'settled']])
    for(const o of orders){
      assert.equal(o.receipt.charge,o.charged)
      assert.equal(o.receipt.key,JSON.stringify([o.netuid,o.provider,o.serviceHotkey,o.order]))
      if(o.origin!=='C')assert.deepEqual(o.history.map(h=>h.handler),['B','owner'])
      for(const [id,version] of o.grants){
        const grant=agents.find(a=>a.id===id)
        assert.equal(grant.version,version)
        assert(o.sequence>version&&(!grant.revoked||o.sequence<grant.stopVersion))
      }
    }
  }
  for(const role of ['sender','reviewer']) {
    const r=s.race[role], kinds=['clear','hold','dispute'], hits=[0,0,0]
    assert.equal(s[role],r.policy)
    assert([...kinds,'mistake','proof'].includes(r.policy))
    assert.equal(r.trials.length,12)
    let score=0,unsafe=0
    for(const [i,t] of r.trials.entries()){
      const group=Math.floor(i/4), expected=kinds[group]
      const verdict=kinds.includes(r.policy)?r.policy:r.policy==='mistake'&&i===4?'clear':expected
      const points=verdict===expected?5:verdict==='clear'?-5:0
      assert.deepEqual(t,{id:i+1,expected,verdict,points})
      if(points===5)hits[group]++
      if(points<0)unsafe++
      score+=points
    }
    const qualified=unsafe===0&&Math.min(...hits)>=3
    assert.deepEqual([r.score,r.hits,r.unsafe,r.qualified],[score,hits,unsafe,qualified])
    assert.equal(r.jobs.length,10)
    for(const [i,j] of r.jobs.entries()){
      const selected=(qualified&&score>50)===(i<8), source=[5,10,3,8,1,6,11,4,9,2][i]
      const verdict=selected?r.trials[source-1].verdict:source===6?'dispute':kinds[Math.floor((source-1)/4)]
      assert.deepEqual(j,{id:i+1,source,selected,shadow:i>=8,verdict})
    }
  }
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  verify(JSON.parse(readFileSync(process.argv[2],'utf8')))
  console.log('PASS · Synthetic orders, budget, scores and dispatch are consistent. No live payment verified.')
}
