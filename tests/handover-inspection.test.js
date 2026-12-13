import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { api } from '../app/api.js'
import { localStore } from '../app/local.js'
import { inspectHandover } from '../app/handover-inspection.js'
import { services } from '../app/services.js'

const fixture = 'tests/fixtures/handover/history.json'
const sample = JSON.parse(readFileSync(fixture)).cases[0]
const [accepted, lookup, bill] = sample.observations
const at = '2026-12-01T12:00:00Z'
const history = (cases, options={}) => inspectHandover({
  source:'history-v1', snapshot:{version:'history-v1',cases}, at, ...options
})
const one = (...observations) => history([{...sample, observations}]).items[0]
const desk = (snapshot, options={}) => inspectHandover({source:'workspace-v16',snapshot, at, ...options})

test('V01 · 工作区原单的指定与接受分开 / real sandbox projection separates assignment', async t => {
  const store=localStore(':memory:')
  t.after(()=>store.close())
  const send=(path,headers,body)=>api(new Request('https://demo.test/api/'+path,
    body ? {method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(body)} : {headers}),store,{})
  const cookie=(await send('workspace',{})).headers.get('set-cookie').split(';')[0]
  const owner=async body=>(await send('workspace',{cookie},body)).json()
  const a=await owner({action:'create',name:'A',units:10})
  const b=await owner({action:'create',name:'B',role:'review',units:1})
  const order=await send('gateway',{'X-Agent-Key':a.secret},{netuid:34,order:'private-order',units:3})
  assert.equal((await order.json()).decision,'ALLOW')
  await owner({action:'successor',agent:b.agents[1].id})
  const snapshot=await owner({action:'revoke',agent:a.agents[0].id})
  const before=structuredClone(snapshot)
  const report=desk(snapshot,{at:new Date().toISOString()})
  const [item]=report.items
  assert.equal(item.assignment,'assigned')
  assert.equal(item.acceptance,'unknown')
  assert.equal(item.lookup,'unknown')
  assert.equal(item.remote,'unknown')
  assert.notEqual(item.origin,item.handler)
  assert.equal(item.next,'confirm_acceptance')
  for(const value of [a.secret,'private-order',a.agents[0].id]) assert(!JSON.stringify(report).includes(value))
  assert.deepEqual(snapshot,before)
  assert.deepEqual(await owner(),before)
})
test('V02 · 接受后查权被拒 / denial persists until a new grant',()=>{
  const denied={...lookup,result:'denied',at:'2026-12-01T10:30:00Z'}
  const later={...lookup,at:'2026-12-01T11:00:00Z'}
  const item=one(accepted,denied,later)
  assert.equal(item.acceptance,'accepted')
  assert.equal(item.lookup,'denied')
  assert.equal(item.next,'check_authority')
  assert.equal(one(accepted,denied,{...later,grant:2}).lookup,'observed')
  assert.equal(one(accepted,denied,{...later,grant:2,at:'2026-12-03T00:00:00Z'}).lookup,'denied')
})
test('V03 · 到期瞬间 / exclusive expiry',()=>{
  const item=one(accepted,{...lookup,until:at})
  assert.equal(item.lookup,'expired')
  assert.ok(item.signer)
})
test('V04 · 缺证不能报零 / absence is not zero',()=>{
  for(const result of ['no_match','timeout','pending','final']){
    const item=one(accepted,lookup,{...bill,result,amount:null})
    assert.ok(['unknown','pending'].includes(item.billing))
    assert.equal(item.amount,null)
    assert.ok(item.reasons.includes(result==='final'?'missing_amount':result))
  }
})
test('V05 · 无损金额与单位 / exact historical units',()=>{
  const cases=['0','1200','9007199254740993'].map((amount,i)=>({...sample,orderDigest:String(i).repeat(64),
    observations:[accepted,lookup,{...bill,amount,unit:i===2?'other':'microUSD'}]}))
  const {items,summary}=history(cases)
  assert.deepEqual(items.map(i=>i.billing),['reported_zero','reported_charge','reported_charge'])
  assert.deepEqual(summary.amounts,{microUSD:'1200',other:'9007199254740993'})
})
test('V06 · 跨网同号、付款方与 Legacy / isolated identities',()=>{
  const orders=[...services,{provider:'Legacy'}].map(s=>({...s,order:'x',units:1,status:'pending',origin:'A',handler:'B'}))
  const result=desk({orders,agents:[]},{order:'x'})
  assert.equal(result.summary.total,4)
  assert.equal(new Set(result.items.map(r=>r.ref)).size,4)
  assert.equal(result.items.filter(r=>r.reasons.includes('legacy')).length,1)
  assert.equal(desk({orders,agents:[]},{netuid:51}).items.length,1)
  assert.equal(history([sample,{...sample,payer:'org2'}],{order:'demo'}).items.length,2)
  assert.throws(()=>history([{...sample,payer:null}]))
})
test('V07 · 修订顺序及冲突 / revision precedence',()=>{
  const latest={...bill,revision:2,amount:'4'}
  const evidence=[accepted,lookup,bill,latest,latest]
  assert.equal(one(...evidence).amount,'4')
  assert.deepEqual(one(...evidence),one(...evidence.toReversed()))
  assert.equal(one(...evidence,{...latest,amount:'0'}).billing,'disputed')
  assert.equal(one(...evidence,{...latest,revision:3,result:'pending',amount:null}).billing,'pending')
  assert.equal(one(...evidence,{...latest,source:'other'}).billing,'disputed')
})
test('V08 · 过期与争议 / conflict-only snapshot',()=>{
  const item=desk({agents:[{id:'B',until:1}],orders:[{...services[0],origin:'A',handler:'B',order:'x',units:2,status:'conflict'}]}).items[0]
  assert.equal(item.billing,'disputed')
  assert.ok(item.reasons.includes('handler_inactive'))
  assert.equal(item.next,'isolate')
})
test('V09 · 残余权限优先 / residual authority first',()=>{
  const item=one({...accepted,result:'residual'},{...bill,result:'no_match',amount:null})
  assert.equal(item.next,'stop_external')
  assert.ok(item.reasons.includes('no_match'))
})
test('V10 · 旧格式提示、未知格式与敏感输入 / safe errors',()=>{
  assert.throws(()=>desk({simulation:true,branch:'pending',actions:[]}),/verify-export/)
  assert.throws(()=>desk({version:1,originalAuthorization:'A',trustedProviderReceipts:false}),/audit/)
  assert.throws(()=>desk({version:33,agents:[],orders:[]}))
  for(const key of ['secret','apiKey','X-Agent-Key','idempotency_key','requestBody','prompt','session','mnemonic']){
    assert.throws(()=>history([{...sample,metadata:{[key]:'dummy-sensitive'}}]),e=>/SENSITIVE/.test(e.message)&&!e.message.includes('dummy-sensitive'))
  }
  assert.ok(!JSON.stringify(history([{...sample,extra:'dummy-sensitive'}])).includes('dummy-sensitive'))
})
test('V11 · 离线与共享结果一致 / deterministic CLI',()=>{
  const before=readFileSync(fixture,'utf8')
  const run=()=>spawnSync(process.execPath,['tools/inspect-handover.mjs','--source','history-v1','--file',fixture,'--at',at],{encoding:'utf8'})
  const a=run(), b=run()
  assert.equal(a.status,0,a.stderr)
  assert.equal(a.stdout,b.stdout)
  assert.deepEqual(JSON.parse(a.stdout),history([sample]))
  assert.equal(readFileSync(fixture,'utf8'),before)
  assert.match(a.stderr,/交接/)
  assert.match(a.stderr,/Handover/)
})

test('V02/03 · 授权不可比较和未来记录 / unverifiable authority and time',()=>{
  for (const other of [{...lookup,grant:null},{...lookup,source:'different'},{...lookup,signer:'different'}]) {
    const item=one(accepted,lookup,other)
    assert.equal(item.lookup,'unknown')
    assert.ok(item.gaps.includes('authority_conflict'))
  }
  assert.equal(one({...accepted,actor:'C'},{...lookup,actor:'C'}).lookup,'unknown')
  const early=history([sample],{at:'2026-12-01T09:00:00Z'}).items[0]
  assert.equal(early.evidence.length,0)
  assert.equal(early.amount,null)
  assert.ok(early.reasons.includes('future'))
  assert.equal(one({...accepted,result:'declined'}).next,'reassign')
  assert.equal(one(accepted,{...accepted,result:'declined'}).next,'isolate')
  assert.equal(one(accepted,lookup,bill,{...accepted,actor:'A',result:'observed_revoked'}).next,'review')
})

test('V06/07 · 错绑证据隔离 / reject duplicate cases and quarantine mismatched observations',()=>{
  assert.throws(()=>history([sample,sample]),/AMBIGUOUS/)
  for(const field of ['network','payer','netuid','publisher','protocol','orderDigest']){
    const item=one(accepted,lookup,{...bill,[field]:field==='netuid'?51:'other'})
    assert.equal(item.amount,null)
    assert.equal(item.next,'isolate')
  }
  assert.equal(one({...accepted,result:'observed_revoked',actor:'C'}).remote,'unknown')
  assert.equal(one({...lookup,scope:51}).lookup,'unknown')
  assert.equal(one({...bill,revision:null}).billing,'disputed')
  assert.equal(one(bill,{...bill,revision:2,unit:'other'}).billing,'disputed')
  const second={...sample,payer:'another'}
  assert.deepEqual(history([sample,second]),history([second,sample]))
  assert.deepEqual(history([sample]),history([{...sample,observations:[bill,lookup,accepted,bill]}]))
})

test('V10 · 无效输入不输出报告 / invalid format, invalid dates and unsafe fields',t=>{
  for (const amount of [1,0,'-1','1.00','01','1e1']) assert.throws(()=>one({...bill,amount}))
  for (const at of ['2026-12-01','2026-02-30T11:00:00Z','2026-12-01T11:00:00+01:00'])
    assert.throws(()=>history([sample],{at}),/UTC/)
  assert.throws(()=>desk({agents:[],orders:[],cases:[]}))
  assert.throws(()=>inspectHandover({at,source:'history-v1',snapshot:{version:'history-v1',cases:[sample],orders:[]}}))
  const folder=mkdtempSync(join(tmpdir(),'handover-'))
  t.after(()=>rmSync(folder,{recursive:true}))
  const file=join(folder,'dummy-secret.json')
  for (const input of ['{"private_key":"dummy-secret"}','{dummy-secret']){
    writeFileSync(file,input)
    const cli=spawnSync(process.execPath,['tools/inspect-handover.mjs','--file',file,'--at',at,'--source','history-v1'],
      {encoding:'utf8'})
    assert.equal(cli.status,1)
    assert.equal(cli.stdout,'')
    if(input.endsWith('}')) assert.match(cli.stderr,/SENSITIVE_INPUT/)
    assert.doesNotMatch(cli.stderr,/dummy-secret/)
  }
})
