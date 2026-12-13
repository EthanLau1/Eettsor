import test from 'node:test'
import assert from 'node:assert/strict'
import { api } from '../app/api.js'
import { localStore } from '../app/local.js'
import { services } from '../app/services.js'

async function desk(t) {
  const db = localStore(':memory:')
  t.after(() => db.close())
  const send = (path, headers, data) => api(new Request('https://demo.test/api/'+path,
    data ? {method:'POST', headers:{...headers,'content-type':'application/json'}, body:JSON.stringify(data)}
         : {headers}), db)
  const cookie = (await send('workspace')).headers.get('set-cookie').split(';')[0]
  const owner = async data => (await send('workspace',{cookie},data)).json()
  const a = await owner({action:'create',name:'A',units:6})
  const b = await owner({action:'create',name:'B',units:1})
  const call = async (args, secret=a.secret) => (await send('gateway',{'X-Agent-Key':secret},
    {order:'same',units:2,...args})).json()
  return {owner,call,a:a.agents[0].id,b:b.agents[1].id,other:b.secret,db,key:'owner:'+cookie.split('=')[1]}
}

test('same order at three publishers stays separate from hold through close', async t => {
  const {owner,call,a,b,other} = await desk(t)
  const at = (state,n) => state.orders.find(o => o.netuid === n)
  for (const s of services) {
    const r = await call({netuid:s.netuid})
    assert.equal(r.decision,'ALLOW')
    assert.equal(r.serviceHotkey,s.serviceHotkey)
    assert.equal((await call(s)).decision,'REPLAY')
    assert.equal((await call({...s,units:1})).decision,'DENY_DUPLICATE')
    assert.equal((await call(s,other)).decision,'DENY_DUPLICATE')
  }
  assert.equal((await call({netuid:51,order:'over'})).decision,'DENY_LIMIT')
  assert.equal((await call({})).error,'SERVICE_REQUIRED')
  const revoked = await owner({action:'revoke',agent:a})
  assert.equal(revoked.orders.length,3)
  assert.ok(revoked.orders.every(o=>o.handler==='owner'))
  const task = {order:'same',agent:b,action:'transfer'}
  assert.equal((await owner(task)).error,'SERVICE_REQUIRED')
  const ids = new Map()
  for (const s of services) {
    assert.equal((await call({...s,order:'fresh'})).decision,'DENY_REVOKED')
    const moved = await owner({...task,...s})
    assert.equal(at(moved,s.netuid).handler,b)
    assert.equal(moved.orders.filter(o=>o.handler===b).length,ids.size+1)
    const data = await owner({...task,...s,action:'receipt',charged:s.netuid===51?0:2})
    const receipt = at(data,s.netuid).receipt
    assert.equal(receipt.serviceHotkey,s.serviceHotkey)
    ids.set(s.netuid,receipt.id)
  }
  assert.equal(new Set(ids.values()).size,3)
  for (const [netuid,receipt] of ids) {
    const close = {...task,action:netuid===51?'released':'settled',netuid,receipt}
    for (const wrong of ids.values()) if (wrong!==receipt)
      assert.equal((await owner({...close,receipt:wrong})).error,'RECEIPT_REQUIRED')
    assert.equal(at(await owner(close),netuid).status,close.action)
    assert.equal((await owner(close)).error,'NOT_PENDING')
  }
  const final = await owner()
  assert.deepEqual(final.agents.map(x=>x.left),[2,1])
  assert.ok(final.events.filter(e=>e.order).every(e=>e.serviceHotkey))
})

test('reject mismatched publishers and ambiguous old sessions without changing holds', async t => {
  const {owner,call,db,key,a} = await desk(t)
  for (const args of [{netuid:90},{netuid:'34'},{netuid:null},{netuid:34,provider:'Lium'},
    {netuid:64,serviceHotkey:services[0].serviceHotkey},{provider:'Chutes'}])
    assert.equal((await call(args)).error,'INVALID_SERVICE')
  assert.equal((await call({subnet:51})).error,'FIELDS')
  assert.equal((await owner()).orders.length,0)
  const row = db.load(key)
  const state = JSON.parse(row.data)
  state.orders.push({order:'same',units:2,origin:a,handler:a,status:'pending'})
  state.agents[0].left -= 2
  db.cas(key,row.v,JSON.stringify(state))
  assert.equal((await call({netuid:34})).error,'SERVICE_REQUIRED')
  assert.equal((await call({})).decision,'REPLAY')
  assert.equal((await owner()).orders[0].provider,'Legacy')
  assert.equal((await owner({agent:a,order:'same',action:'receipt',netuid:64,charged:2})).error,'SERVICE_REQUIRED')
  assert.equal((await owner()).agents[0].left,4)
})

test('concurrent holds never lose an update and a retry stays inside its subnet', async t => {
  const {owner,call} = await desk(t)
  const initial = await Promise.all(services.map(s=>call(s)))
  for (const [i,result] of initial.entries()) {
    if (result.error==='RETRY') assert.equal((await call(services[i])).decision,'ALLOW')
    else assert.equal(result.decision,'ALLOW')
  }
  for (const service of services) assert.equal((await call(service)).decision,'REPLAY')
  const state = await owner()
  assert.equal(state.agents[0].left,0)
  assert.equal(new Set(state.orders.map(o=>o.serviceHotkey)).size,3)
})
